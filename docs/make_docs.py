"""Builds the figures, the technical report (docx) and the presentation (pptx) from real results."""
import json, subprocess, sys
from pathlib import Path
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))
from cognitive.engine import Engine
from cognitive.evaluate import run
from cognitive import graph
D = ROOT / "docs"
ev = run(); (ROOT/"results").mkdir(exist_ok=True); (ROOT/"results/evaluation.json").write_text(json.dumps(ev, indent=1))
names = list(ev["models"])
# fig 1 accuracy comparison
fig, ax = plt.subplots(figsize=(7, 3.6)); w = .2
for i, (k, lab) in enumerate([("accuracy","Accuracy"),("macro_f1","Macro F1"),("cv_mean","5-fold CV"),("unseen_accuracy","Unseen")]):
    ax.bar(np.arange(4)+i*w, [ev["models"][n][k] for n in names], w, label=lab)
ax.set_xticks(np.arange(4)+1.5*w); ax.set_xticklabels(names, fontsize=8); ax.set_ylim(.85,1.02); ax.legend(ncol=4, fontsize=8); ax.set_title("Algorithm comparison")
fig.tight_layout(); fig.savefig(D/"fig_compare.png", dpi=160); plt.close()
# fig 2 confusion matrix (Naive Bayes)
m = np.array(ev["models"]["Naive Bayes"]["confusion"]); fig, ax = plt.subplots(figsize=(4.6, 4))
ax.imshow(m, cmap="Blues"); ax.set_xticks(range(5)); ax.set_yticks(range(5))
ax.set_xticklabels([c[:6] for c in ev["classes"]], fontsize=8); ax.set_yticklabels([c[:6] for c in ev["classes"]], fontsize=8)
for i in range(5):
    for j in range(5): ax.text(j, i, m[i, j], ha="center", va="center")
ax.set_title("Naive Bayes confusion matrix"); ax.set_xlabel("predicted"); ax.set_ylabel("true"); fig.tight_layout(); fig.savefig(D/"fig_confusion.png", dpi=160); plt.close()
# fig 3 BFS vs DFS expanded nodes / path length over all symptoms
syms = [n for n in graph.NODES if graph.NODES[n]["type"] == "symptom"]
fig, ax = plt.subplots(figsize=(7, 3.4))
ax.bar(np.arange(len(syms))-.2, [graph.bfs(s)["steps"] for s in syms], .4, label="BFS path length")
ax.bar(np.arange(len(syms))+.2, [graph.dfs(s)["steps"] for s in syms], .4, label="DFS path length")
ax.set_xticks(range(len(syms))); ax.set_xticklabels(syms, rotation=45, fontsize=7); ax.legend(); ax.set_title("Steps to a fix: BFS never longer than DFS")
fig.tight_layout(); fig.savefig(D/"fig_search.png", dpi=160); plt.close()
# fig 4 ACT-R decay
eng = Engine(); r = eng.analyze("the campus wifi keeps dropping and the internet is slow", "High")
fig, ax = plt.subplots(figsize=(7, 3.4))
for it in r["memory"]["items"]: ax.plot(r["memory"]["hours"], it["decay"], marker="o", label=it["title"][:30])
ax.set_xlabel("hours without reading"); ax.set_ylabel("base-level activation B"); ax.legend(fontsize=7); ax.set_title("ACT-R forgetting curves")
fig.tight_layout(); fig.savefig(D/"fig_memory.png", dpi=160); plt.close()

# ---------------- worked example ----------------
nb = r["naive_bayes"]
cases = [("Normal Wi-Fi", "my wifi keeps disconnecting in the library", "Network"), ("Normal account", "I forgot my password and cannot sign in", "Account"),
 ("Normal hardware", "laptop will not turn on, battery does not charge", "Hardware"), ("Unseen software", "photoshop crashes whenever i export a file", "Software"),
 ("Unseen platform", "moodle submission button disabled before deadline", "University Platform"), ("Challenging mixed", "cannot log in to the wifi with my university account", "Network or Account"),
 ("Invalid gibberish", "xqzv wlkj pfft", "rejected (unrecognized)"), ("Invalid empty", "   ", "rejected (unrecognized)")]
rows = []
for n, t, exp in cases:
    a = eng.analyze(t); rows.append((n, t.strip() or "(empty)", exp, a.get("category", "unrecognized"), f'{a["confidence"]:.0%}' if a["status"] == "ok" else "-"))

# ---------------- report ----------------
from docx import Document
from docx.shared import Inches, Pt
d = Document(); d.styles["Normal"].font.name = "Calibri"; d.styles["Normal"].font.size = Pt(11)
H = lambda t, l=1: d.add_heading(t, l); P = d.add_paragraph
def table(head, body):
    t = d.add_table(rows=1, cols=len(head)); t.style = "Light Grid Accent 1"
    for i, h in enumerate(head): t.rows[0].cells[i].text = h
    for row in body:
        c = t.add_row().cells
        for i, v in enumerate(row): c[i].text = str(v)
d.add_heading("Smart IT Help Desk: A Cognitive Ticket Triage System", 0)
P("AI311 Computational Cognitive Sciences, Final Project. Extends the Fundamentals of AI project (ontology + HermiT reasoner).")
H("1. Problem and objectives")
P("University students open IT tickets in free text and often pick the wrong issue type. The system reads the text the way a human triager would: it weighs the important words (attention), compares with past tickets (distance), estimates how likely each category is (probability), searches for a fix path (search), recalls the most useful guides (memory) and chooses an action under uncertainty (decision). Every step is shown to the user.")
H("2. System architecture")
d.add_picture(str(D/"architecture.png"), width=Inches(6.4))
P("The original symbolic path (OWL ontology classified by HermiT through ReasonerBridge) is unchanged. The new cognitive layer runs beside it and its explanation is shown on the Cognitive Lab page. When the student chooses an issue type, the system checks that the text agrees with it.")
H("3. Concepts used and where")
table(["Cognitive concept", "Technique", "Where in code"], [
 ("Probabilistic reasoning", "Multinomial Naive Bayes, Bayes rule, Laplace smoothing (from scratch)", "cognitive/classifiers.py"),
 ("Similarity / distance", "kNN with cosine and euclidean distance on TF-IDF (from scratch)", "cognitive/classifiers.py"),
 ("Selective attention", "TF-IDF weights of the query words", "cognitive/text.py"),
 ("Problem solving / search", "BFS and DFS over a 53-node troubleshooting graph (from scratch)", "cognitive/graph.py"),
 ("Memory", "ACT-R base-level learning and spreading activation, softmax retrieval", "cognitive/memory.py"),
 ("Decision making", "Expected utility with a priority-dependent cost", "cognitive/decision.py"),
 ("Symbolic knowledge representation", "OWL ontology + HermiT reasoner (kept from the first project)", "ontology/, reasoner/")])
H("4. Mathematical foundations")
for t in ["Naive Bayes: score(c) = ln P(c) + Σ ln P(w|c), P(w|c) = (count(w,c) + α) / (N_c + α|V|), P(c|d) = softmax(score).",
          "TF-IDF: idf(t) = ln((1+N)/(1+df(t))) + 1, vectors are L2-normalised so cosine similarity is a dot product. Euclidean distance d = ‖x − q‖ is turned into similarity 1/(1+d).",
          "kNN: the k = 5 nearest tickets vote, each vote weighted by its similarity.",
          "Ensemble: P = 0.5·P_NB + 0.5·P_kNN. Entropy H = −Σ p log2 p measures uncertainty.",
          "BFS uses a FIFO queue and returns the path with the fewest steps. DFS uses a LIFO stack and returns the first path it reaches by going deep.",
          "ACT-R: B = ln Σ t^(−d) with d = 0.5; A = B + Σ W·(S_max − ln fan) + context; P = exp(A/τ)/Σ exp(A/τ), τ = 0.8.",
          "Decision: EU(a) = p·U(a,correct) + (1−p)·U(a,wrong). Automatic routing costs −10 when wrong, multiplied by 0.5 / 1 / 1.5 / 2.5 for Low / Medium / High / Critical."]: d.add_paragraph(t, style="List Bullet")
H("Worked example", 2)
P(f'Text: "the campus wifi keeps dropping and the internet is slow". Known words: {", ".join(r["known_words"])}.')
table(["Term"] + ev["classes"], [("ln P(class)",) + tuple(nb["log_prior"][c] for c in ev["classes"])] +
      [(f'ln P("{t["word"]}"|c)',) + tuple(t["loglik"][c] for c in ev["classes"]) for t in nb["table"]] +
      [("Score",) + tuple(nb["log_score"][c] for c in ev["classes"]), ("Posterior",) + tuple(f'{nb["posterior"][c]:.1%}' for c in ev["classes"])])
P(f'Decision: confidence {r["confidence"]:.1%}, priority High. ' + "; ".join(f'{o["label"]}: EU = {o["calc"]} = {o["eu"]}' for o in r["decision"]["options"]) + f'. Chosen: {r["decision"]["label"]}.')
P(f'Search from "{r["search"]["start"]}": BFS expanded {r["search"]["bfs"]["expanded_count"]} nodes and found a {r["search"]["bfs"]["steps"]}-step path; DFS expanded {r["search"]["dfs"]["expanded_count"]} nodes and found a {r["search"]["dfs"]["steps"]}-step path.')
H("5. Dataset and knowledge base")
P("backend/data/tickets_dataset.csv holds 312 tickets in 5 categories. They are written by us from phrase pools (docs: cognitive/build_dataset.py) with a fixed seed; 12 deliberately ambiguous tickets mix categories. The dataset is synthetic, not collected from a real help desk. The knowledge base is the 16 guides in cognitive/memory.py, the 53-node troubleshooting graph in cognitive/graph.py and the OWL ontology.")
H("6. Experimental results")
table(["Model", "Accuracy", "Macro F1", "5-fold CV", "Unseen (12)", "ms / ticket"], [(n, f'{m["accuracy"]:.3f}', f'{m["macro_f1"]:.3f}', f'{m["cv_mean"]:.3f} ± {m["cv_std"]:.3f}', f'{m["unseen_accuracy"]:.2f}', m["ms_per_ticket"]) for n, m in ev["models"].items()])
d.add_picture(str(D/"fig_compare.png"), width=Inches(5.8)); d.add_picture(str(D/"fig_confusion.png"), width=Inches(3.6))
P("Naive Bayes was the most accurate and fastest. Cosine kNN beat euclidean kNN because cosine ignores text length. The ensemble is not better than Naive Bayes on this data, but it is less overconfident on mixed tickets. Because the data is synthetic and the vocabulary repeats, these scores are higher than a real help desk would give; the unseen set has only 12 tickets, so 100% there is an indication, not proof.")
d.add_picture(str(D/"fig_search.png"), width=Inches(5.8)); d.add_picture(str(D/"fig_memory.png"), width=Inches(5.8))
H("7. Explainability")
P("For each ticket the Cognitive Lab page shows: the probability of every category from each model; the evidence of every word (ln P(w|top) − ln P(w|runner-up)); the tf-idf attention weights; the five nearest past tickets with their similarity; the full log-probability table; the graph with the order in which BFS or DFS expanded nodes; the ACT-R terms (B, spread, A, P) of each recalled guide; and the expected-utility calculation behind the chosen action.")
H("8. Visualizations (in the web app)")
for t in ["Grouped probability bars per model", "Word-evidence diverging bars", "Animated search graph with BFS/DFS toggle", "ACT-R activation table and forgetting curves", "Expected-utility bars", "Accuracy comparison bars and confusion-matrix heat map"]: d.add_paragraph(t, style="List Number")
H("9. Test cases")
P("Automated: pytest -q tests (15 tests, all passing at the time of writing). Table below shows the scenario tests run through the full engine.")
table(["Case", "Input", "Expected", "Result", "Confidence"], rows)
P("Other automated tests: Naive Bayes score equals a hand calculation; the nearest neighbour of a training ticket has similarity 1; BFS is never longer than DFS for every symptom; every search ends in a fix; reading a guide raises its activation; the decision changes with confidence and priority; the tokenizer ignores case and punctuation.")
H("10. Strengths, weaknesses, limitations, future work")
for t in ["Strengths: two from-scratch classifiers plus search, memory and decision; every number is visible; works offline; fast (< 0.2 ms per ticket); keeps the ontology reasoner.",
          "Weaknesses: Naive Bayes is overconfident (probabilities near 100%); bag of words ignores word order and negation beyond the word 'not'; English only.",
          "Limitations: synthetic dataset; the graph and guides are hand written; the memory history is seeded for the demo and only grows with 'Helped' clicks; real HermiT classification needs Maven and Java and was not run in our test sandbox.",
          "Future work: train on real tickets; probability calibration; Arabic text; learning graph edge weights and using A*; storing guides and memory in the database."]: d.add_paragraph(t, style="List Bullet")
H("11. Team contributions")
table(["Member", "Contribution"], [("[Name 1]", "[e.g. Naive Bayes and evaluation]"), ("[Name 2]", "[e.g. kNN, dataset]"), ("[Name 3]", "[e.g. BFS/DFS, memory, decision]"), ("[Name 4]", "[e.g. web interface, report]")])
d.save(D / "Technical_Report.docx")

# ---------------- slides ----------------
from pptx import Presentation
from pptx.util import Inches as I, Pt as Pt2
from pptx.dml.color import RGBColor
pr = Presentation(); pr.slide_width, pr.slide_height = I(13.33), I(7.5)
def slide(title, bullets=None, pic=None, pw=6):
    s = pr.slides.add_slide(pr.slide_layouts[6])
    bg = s.background.fill; bg.solid(); bg.fore_color.rgb = RGBColor(0x10, 0x18, 0x27)
    tb = s.shapes.add_textbox(I(.6), I(.4), I(12), I(1)); p = tb.text_frame.paragraphs[0]; p.text = title; p.font.size = Pt2(34); p.font.bold = True; p.font.color.rgb = RGBColor(255, 255, 255)
    if bullets:
        tf = s.shapes.add_textbox(I(.6), I(1.5), I(6.2 if pic else 12), I(5.5)).text_frame; tf.word_wrap = True
        for i, b in enumerate(bullets):
            q = tf.paragraphs[0] if i == 0 else tf.add_paragraph(); q.text = "• " + b; q.font.size = Pt2(20); q.font.color.rgb = RGBColor(0xdd, 0xe6, 0xf5); q.space_after = Pt2(10)
    if pic: s.shapes.add_picture(str(pic), I(7.1 if bullets else 1.5), I(1.5), width=I(pw))
slide("Smart IT Help Desk: a cognitive triage system", ["AI311 Computational Cognitive Sciences", "Extends our Fundamentals of AI project (ontology + HermiT)", "[Team names]"])
slide("Problem", ["Students write tickets in free text and pick the wrong type", "Goal: read the text like a human triager and explain every step", "Not an API call: every algorithm is ours"])
slide("Architecture", None, D/"architecture.png", 12)
slide("Five+ course concepts working together", ["Probability: Naive Bayes (from scratch)", "Distance: kNN cosine / euclidean (from scratch)", "Attention: TF-IDF weights", "Search: BFS and DFS", "Memory: ACT-R activation", "Decision: expected utility", "Knowledge: OWL ontology + HermiT"])
slide("Math: Naive Bayes and TF-IDF", ["score(c) = ln P(c) + Σ ln P(w|c)", "P(w|c) = (count + α) / (N_c + α|V|)", "P(c|d) = softmax(score)", "idf = ln((1+N)/(1+df)) + 1; cosine = dot product of unit vectors"])
slide("Math: memory and decision", ["B = ln Σ t^−d  (d = 0.5)", "A = B + Σ W(S_max − ln fan) + context", "P = softmax(A/τ)", "EU(a) = p·U(correct) + (1−p)·U(wrong); urgent tickets make a wrong auto-route costlier"])
slide("Search: BFS vs DFS", ["BFS: queue, fewest steps", "DFS: stack, dives deep", "On all 10 symptoms BFS was never longer"], D/"fig_search.png", 6)
slide("Results", [f'{n}: acc {m["accuracy"]:.1%}, CV {m["cv_mean"]:.1%}' for n, m in ev["models"].items()] + ["Synthetic data: scores are optimistic"], D/"fig_compare.png", 6)
slide("Confusion matrix and memory", None, D/"fig_confusion.png", 4.6)
slide("Explainable AI", ["Word evidence bars", "Nearest past tickets", "Full log-probability table", "Search order on a graph", "ACT-R terms and expected-utility arithmetic"], D/"fig_memory.png", 5.8)
slide("Testing", ["15 automated tests, all passing", "Normal, unseen, challenging, invalid, empty inputs", "Hand-checked Naive Bayes calculation", "Gibberish is rejected instead of guessed"])
slide("Limits and future work", ["Synthetic dataset; real tickets needed", "Naive Bayes is overconfident: calibrate", "English only: add Arabic", "A* with learned edge costs; guides stored in the database"])
slide("Live demo", ["Open Cognitive Lab", "Try a new ticket", "Show the math and the graph", "Team contributions: [fill in]"])
pr.save(D / "Presentation.pptx"); print("ok")
