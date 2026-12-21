import java.io.File;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import org.semanticweb.owlapi.apibinding.OWLManager;
import org.semanticweb.owlapi.model.*;
import org.semanticweb.owlapi.reasoner.*;
import org.semanticweb.owlapi.vocab.OWLRDFVocabulary;
import org.semanticweb.HermiT.ReasonerFactory;

/**
 * Runs HermiT on the Smart IT Help Desk ontology and prints one JSON line.
 *
 *   ReasonerBridge <owl> <IssueClass> <TicketId> [IssueIndividual]
 *     Adds the new ticket to the ontology in memory and returns what HermiT infers for it:
 *     the ticket category, the department and the solutions. With an issue individual
 *     (for example WiFiFailure) the solutions come from the property chain
 *     hasIssueType o resolvedBy -> suggestsSolution. Without one, they are the
 *     members of the solution class the ticket category suggests.
 *
 *   ReasonerBridge <owl> --catalog
 *     Lists every issue in the ontology with its label, description and solutions,
 *     each solution with its label, step text and order.
 */
public class ReasonerBridge {

    private static final String NS = "http://www.semanticweb.org/smart-it-help-desk#";

    private static final String[] ISSUE_CLASSES = {
            "NetworkIssue", "HardwareIssue", "SoftwareIssue", "AccountIssue", "UniversityPlatformIssue"
    };

    private static final String[] SOLUTION_CLASSES = {
            "NetworkSolution", "HardwareSolution", "SoftwareSolution", "AccountSolution", "PlatformSolution"
    };

    private static OWLOntology ontology;
    private static OWLDataFactory factory;
    private static OWLReasoner reasoner;

    public static void main(String[] args) {

        OWLOntologyManager manager = OWLManager.createOWLOntologyManager();

        try {
            // 1. Read input arguments
            String ontologyPath = args.length > 0 ? args[0] : "../ontology/Smart_IT_Help_Desk.owl";
            String issueClassName = args.length > 1 ? args[1] : "NetworkIssue";
            String ticketId = args.length > 2 ? args[2] : "NewTicket001";
            String issueName = args.length > 3 ? args[3] : "";

            boolean catalog = "--catalog".equals(issueClassName);

            // 2. Validate the input
            if (!catalog && !contains(ISSUE_CLASSES, issueClassName)) {
                throw new IllegalArgumentException("Invalid issue category: " + issueClassName);
            }
            if (!ticketId.matches("[A-Za-z0-9_]+") || !issueName.matches("[A-Za-z0-9_]*")) {
                throw new IllegalArgumentException("Invalid ticket or issue name.");
            }

            // 3. Load the ontology
            File ontologyFile = new File(ontologyPath);
            if (!ontologyFile.exists()) {
                throw new Exception("Ontology file not found.");
            }
            ontology = manager.loadOntologyFromOntologyDocument(ontologyFile);
            factory = manager.getOWLDataFactory();

            if (catalog) {
                reasoner = new ReasonerFactory().createReasoner(ontology);
                if (!reasoner.isConsistent()) {
                    throw new Exception("Ontology is inconsistent.");
                }
                System.out.println(catalogJson());
                return;
            }

            // 4. Create the new ticket and its issue
            OWLNamedIndividual ticket = individual(ticketId);
            OWLClass issueClass = cls(issueClassName);
            OWLObjectProperty hasIssueType = property("hasIssueType");

            manager.addAxiom(ontology, factory.getOWLClassAssertionAxiom(cls("SupportTicket"), ticket));

            OWLNamedIndividual issue;
            if (!issueName.isEmpty()) {
                // A known issue from the ontology, such as WiFiFailure
                issue = individual(issueName);
                if (!ontology.containsIndividualInSignature(issue.getIRI())) {
                    throw new IllegalArgumentException("Unknown issue: " + issueName);
                }
            } else {
                // Only the category is known: a new issue of that class
                issue = individual(ticketId + "_Issue");
                manager.addAxiom(ontology, factory.getOWLClassAssertionAxiom(issueClass, issue));
            }
            manager.addAxiom(ontology, factory.getOWLObjectPropertyAssertionAxiom(hasIssueType, ticket, issue));

            // 5. Run HermiT
            reasoner = new ReasonerFactory().createReasoner(ontology);
            if (!reasoner.isConsistent()) {
                throw new Exception("Ontology is inconsistent.");
            }
            if (!issueName.isEmpty() && !reasoner.getTypes(issue, false).containsEntity(issueClass)) {
                throw new IllegalArgumentException(issueName + " is not a " + issueClassName);
            }

            // 6. Inferred ticket category
            String inferredCategory = "";
            for (OWLClass type : reasoner.getTypes(ticket, false).getFlattened()) {
                String name = type.getIRI().getShortForm();
                if (name.endsWith("Ticket") && !name.equals("SupportTicket")) {
                    inferredCategory = name;
                    break;
                }
            }

            // 7. Inferred department
            String department = "";
            for (OWLNamedIndividual value : reasoner.getObjectPropertyValues(ticket, property("assignedTo")).getFlattened()) {
                department = value.getIRI().getShortForm();
                break;
            }

            // 8. Inferred solution class: the ticket suggests some member of it
            OWLObjectProperty suggestsSolution = property("suggestsSolution");
            String solutionType = "";
            for (String name : SOLUTION_CLASSES) {
                OWLClassExpression some = factory.getOWLObjectSomeValuesFrom(suggestsSolution, cls(name));
                if (reasoner.isEntailed(factory.getOWLClassAssertionAxiom(some, ticket))) {
                    solutionType = name;
                    break;
                }
            }

            // 9. Inferred solutions: hasIssueType o resolvedBy -> suggestsSolution
            Set<OWLNamedIndividual> solutions = reasoner.getObjectPropertyValues(ticket, suggestsSolution).getFlattened();
            String solutionSource = "suggestsSolution";
            if (solutions.isEmpty() && !solutionType.isEmpty()) {
                solutions = reasoner.getInstances(cls(solutionType), false).getFlattened();
                solutionSource = solutionType;
            }

            // 10. Return JSON
            System.out.println("{"
                    + "\"success\":true,"
                    + "\"ticketId\":" + q(ticketId) + ","
                    + "\"issue\":" + q(issueName) + ","
                    + "\"category\":" + q(inferredCategory) + ","
                    + "\"department\":" + q(department) + ","
                    + "\"solutionType\":" + q(solutionType) + ","
                    + "\"solutionTypeLabel\":" + q(label(cls(solutionType))) + ","
                    + "\"solutionSource\":" + q(solutionSource) + ","
                    + "\"solutions\":" + solutionsJson(solutions)
                    + "}");

        } catch (Exception e) {
            String message = e.getMessage() == null ? "Unknown error" : e.getMessage();
            System.out.println("{\"success\":false,\"error\":" + q(message) + "}");

        } finally {
            if (reasoner != null) {
                reasoner.dispose();
            }
        }
    }

    /** Every issue individual, grouped by its issue class, with the solutions that resolve it. */
    private static String catalogJson() {
        StringBuilder out = new StringBuilder("{\"success\":true,\"issues\":[");
        boolean first = true;
        for (String className : ISSUE_CLASSES) {
            List<OWLNamedIndividual> issues = new ArrayList<>(reasoner.getInstances(cls(className), false).getFlattened());
            Collections.sort(issues);
            for (OWLNamedIndividual issue : issues) {
                Set<OWLNamedIndividual> solutions = reasoner.getObjectPropertyValues(issue, property("resolvedBy")).getFlattened();
                out.append(first ? "" : ",").append("{")
                        .append("\"id\":").append(q(issue.getIRI().getShortForm())).append(",")
                        .append("\"issueClass\":").append(q(className)).append(",")
                        .append("\"label\":").append(q(label(issue))).append(",")
                        .append("\"description\":").append(q(annotation(issue, OWLRDFVocabulary.RDFS_COMMENT.getIRI()))).append(",")
                        .append("\"solutions\":").append(solutionsJson(solutions))
                        .append("}");
                first = false;
            }
        }
        return out.append("]}").toString();
    }

    /** Solutions sorted by stepOrder, each with its ontology id, class, label and step text. */
    private static String solutionsJson(Set<OWLNamedIndividual> solutions) {
        List<OWLNamedIndividual> list = new ArrayList<>(solutions);
        list.sort((a, b) -> order(a) != order(b) ? Integer.compare(order(a), order(b)) : a.compareTo(b));
        StringBuilder out = new StringBuilder("[");
        for (int i = 0; i < list.size(); i++) {
            OWLNamedIndividual s = list.get(i);
            String type = "";
            for (OWLClass c : reasoner.getTypes(s, true).getFlattened()) {
                type = c.getIRI().getShortForm();
            }
            out.append(i == 0 ? "" : ",").append("{")
                    .append("\"id\":").append(q(s.getIRI().getShortForm())).append(",")
                    .append("\"type\":").append(q(type)).append(",")
                    .append("\"label\":").append(q(label(s))).append(",")
                    .append("\"step\":").append(q(data(s, "solutionStep"))).append(",")
                    .append("\"order\":").append(order(s))
                    .append("}");
        }
        return out.append("]").toString();
    }

    private static int order(OWLNamedIndividual s) {
        try {
            return Integer.parseInt(data(s, "stepOrder"));
        } catch (NumberFormatException e) {
            return 99;
        }
    }

    private static String data(OWLNamedIndividual s, String propertyName) {
        OWLDataProperty p = factory.getOWLDataProperty(IRI.create(NS + propertyName));
        Set<String> values = new TreeSet<>();
        ontology.dataPropertyAssertionAxioms(s).filter(a -> a.getProperty().equals(p))
                .forEach(a -> values.add(a.getObject().getLiteral()));
        return values.isEmpty() ? "" : values.iterator().next();
    }

    private static String label(OWLEntity e) {
        String l = annotation(e, OWLRDFVocabulary.RDFS_LABEL.getIRI());
        return l.isEmpty() ? e.getIRI().getShortForm() : l;
    }

    private static String annotation(OWLEntity e, IRI property) {
        Set<String> values = new TreeSet<>();
        ontology.annotationAssertionAxioms(e.getIRI()).filter(a -> a.getProperty().getIRI().equals(property))
                .forEach(a -> a.getValue().asLiteral().ifPresent(l -> values.add(l.getLiteral())));
        return values.isEmpty() ? "" : values.iterator().next();
    }

    private static OWLClass cls(String name) {
        return factory.getOWLClass(IRI.create(NS + name));
    }

    private static OWLNamedIndividual individual(String name) {
        return factory.getOWLNamedIndividual(IRI.create(NS + name));
    }

    private static OWLObjectProperty property(String name) {
        return factory.getOWLObjectProperty(IRI.create(NS + name));
    }

    private static boolean contains(String[] list, String value) {
        for (String s : list) {
            if (s.equals(value)) {
                return true;
            }
        }
        return false;
    }

    /** A JSON string literal. */
    private static String q(String s) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') {
                out.append('\\').append(c);
            } else if (c < 0x20) {
                out.append(String.format("\\u%04x", (int) c));
            } else {
                out.append(c);
            }
        }
        return out.append('"').toString();
    }
}
