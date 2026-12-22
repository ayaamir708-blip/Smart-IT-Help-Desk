<p align="center">
  <img src="docs/screenshots/hero.jpg" alt="Smart IT Help Desk dashboard with the 3D assistant robot, and the Cognitive Lab" width="100%">
</p>

<h1 align="center">Smart IT Help Desk</h1>

<p align="center">
  <b>A university IT help desk that understands the problem before a human has to.</b><br>
  An OWL ontology reasoned over by HermiT routes every ticket, and a from-scratch cognitive layer<br>
  reads the student's own words, explains its probabilities and picks the next best action.
</p>

<p align="center">
  <a href="https://github.com/nouranelfeky33-a11y/Smart-IT-Help-Desk/actions/workflows/tests.yml"><img src="https://github.com/nouranelfeky33-a11y/Smart-IT-Help-Desk/actions/workflows/tests.yml/badge.svg" alt="Tests"></a>
  <img src="https://img.shields.io/badge/Python-3.9+-3776AB?logo=python&logoColor=white" alt="Python 3.9+">
  <img src="https://img.shields.io/badge/Flask-000000?logo=flask&logoColor=white" alt="Flask">
  <img src="https://img.shields.io/badge/Java-OWL_API_+_HermiT-ED8B00?logo=openjdk&logoColor=white" alt="Java with OWL API and HermiT">
  <img src="https://img.shields.io/badge/NumPy-013243?logo=numpy&logoColor=white" alt="NumPy">
  <img src="https://img.shields.io/badge/Three.js-000000?logo=threedotjs&logoColor=white" alt="Three.js">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#results">Results</a> ·
  <a href="#project-structure">Structure</a>
</p>

---

## The problem

Students open IT tickets in free text and often pick the wrong issue type, so tickets bounce between teams. Smart IT Help Desk combines two kinds of AI to fix that:

- **Symbolic reasoning:** an ontology built in Protégé encodes the help desk's rules ("a ticket with a NetworkIssue is a NetworkTicket, handled by the NetworkTeam"). HermiT infers the category, team and solution for every ticket, so no routing rule is hard-coded.
- **Cognitive triage:** Naive Bayes and kNN written from scratch with NumPy read the description itself, weigh the important words, search a troubleshooting graph, recall the most useful guides and decide under uncertainty, showing every calculation.

## Features

| | |
| --- | --- |
| **Tickets** | Create, follow and close tickets from submission to solution, with search, filters and CSV export. |
| **Ontology routing** | Each new ticket is added to the OWL ontology as a fact; HermiT infers category, support team and solution steps. |
| **Cognitive Lab** | Type any problem and see the probabilities, word evidence, search path, memory recall and decision behind the answer. |
| **Explainable AI** | Bars for P(category \| text), per-word log-likelihood evidence, entropy as uncertainty, and the utility of each action. |
| **Roles** | Students see only their own tickets; support staff see all, change statuses and reply. |
| **Knowledge base** | Troubleshooting guides by category with search and filters. |
| **3D assistant** | A rigged robot (Three.js, Draco-compressed GLB) that listens, thinks, celebrates and reacts to every request. |
| **Voice and sound** | Speak the problem in English or Arabic; synthesized interface sounds with a mute switch. |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/02-dashboard.jpg" alt="Dashboard with the assistant robot, recent tickets and system status"><p align="center"><sub><b>Dashboard</b>: assistant, recent tickets and live status</sub></p></td>
    <td width="50%"><img src="docs/screenshots/03-create-ticket.jpg" alt="Create ticket form"><p align="center"><sub><b>New ticket</b>: the ontology picks the team</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/04-tickets.jpg" alt="Ticket log with status counters and filters"><p align="center"><sub><b>Ticket log</b>: status counters, filters and export</sub></p></td>
    <td><img src="docs/screenshots/05-knowledge-base.jpg" alt="Knowledge base with troubleshooting guides"><p align="center"><sub><b>Knowledge base</b>: fix it yourself</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/06-cognitive-lab.jpg" alt="Cognitive Lab predicting Network with 99.6 percent confidence"><p align="center"><sub><b>Cognitive Lab</b>: prediction, confidence, entropy, decision</sub></p></td>
    <td><img src="docs/screenshots/07-cognitive-explained.jpg" alt="Per-model probabilities and word evidence"><p align="center"><sub><b>Explained</b>: per-model probabilities and word evidence</sub></p></td>
  </tr>
</table>

<p align="center"><img src="docs/screenshots/01-sign-in.jpg" alt="Sign-in screen" width="70%"><br><sub><b>Sign in</b>. Screenshots were taken on a local copy with demo tickets.</sub></p>

## Quick start

### Requirements

| Tool | Version | Check |
| --- | --- | --- |
| [Python](https://www.python.org/downloads/) | 3.9 or newer | `python --version` |
| [Java JDK](https://adoptium.net/) | 8 or newer | `java -version` |
| [Maven](https://maven.apache.org/download.cgi) | 3.6 or newer | `mvn -v` |

Java and Maven run the HermiT reasoner. The first ticket needs an internet connection so Maven can download OWL API and HermiT once.

### 1. Get the code

```bash
git clone https://github.com/nouranelfeky33-a11y/Smart-IT-Help-Desk.git
cd Smart-IT-Help-Desk
```

Or click **Code → Download ZIP** on this page and extract it.

### 2. Run it

**Windows:** double-click **`run.bat`**. &nbsp; **macOS / Linux:** `./run.sh`

Both create a virtual environment, install the Python packages and start the server. Then open <http://127.0.0.1:5000>.

<details>
<summary><b>Run it by hand</b></summary>

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cd backend
python app.py
```

If `mvn -v` does not work in your terminal, point the app to Maven:

```bash
set MAVEN_CMD=C:\path\to\apache-maven\bin\mvn.cmd        # Windows cmd
$env:MAVEN_CMD = "C:\path\to\apache-maven\bin\mvn.cmd"   # PowerShell
export MAVEN_CMD=/path/to/apache-maven/bin/mvn           # macOS, Linux
```

</details>

### 3. Sign in

- **Students:** click **Create one** on the sign-in screen.
- **Support staff:** on the first run the terminal prints the admin email and a random password, **once**. Write it down, or choose your own by setting `ADMIN_PASSWORD` (and optionally `ADMIN_EMAIL`) before the first run.

The first ticket takes longer because Maven compiles the reasoner; later tickets take a few seconds.

### Settings

| Variable | Purpose | Default |
| --- | --- | --- |
| `MAVEN_CMD` | full path of Maven | found on `PATH` |
| `ADMIN_EMAIL` | first admin email | `admin@university.edu` |
| `ADMIN_PASSWORD` | first admin password | random, printed once |
| `FLASK_DEBUG` | `1` turns on Flask debug mode | `0` |

## How it works

```mermaid
flowchart LR
  U[Student / Admin<br/>Browser SPA] -->|REST + session| F[Flask API]
  F --> DB[(SQLite<br/>tickets, users)]
  F -->|selected issue type| R[ReasonerBridge<br/>OWL + HermiT]
  F -->|ticket text| C
  subgraph C[Cognitive layer - Python / NumPy]
    T[Tokenizer + TF-IDF<br/>attention] --> NB[Naive Bayes<br/>from scratch]
    T --> KNN[kNN cosine / euclidean<br/>from scratch]
    NB --> E[Ensemble + confidence]
    KNN --> E
    E --> G[BFS / DFS over<br/>troubleshooting graph]
    E --> M[ACT-R memory<br/>article recall]
    E --> D[Expected-utility<br/>decision]
  end
  DS[(tickets_dataset.csv<br/>312 tickets)] --> C
  C -->|probabilities, math, paths, activations| X[Explanation JSON]
  X --> U
  R -->|category, team, solution| F
```

### 1. Symbolic layer: ontology + HermiT

- `ontology/Smart_IT_Help_Desk.owl` holds the classes, properties and rules. Open it in Protégé to edit them.
- `reasoner/` is a small Java program (OWL API + HermiT). For every new ticket Flask starts it through Maven; it adds the ticket as an individual, runs HermiT and prints the inferred category, team and solution steps as JSON.
- Flask stores the result in SQLite. If the reasoner is unavailable the ticket is still saved, and **Classify with the reasoner** can be pressed later.

### 2. Cognitive layer (AI311)

| Step | Technique | File |
| --- | --- | --- |
| Attention | tokenizer + tf-idf weights the important words | `text.py` |
| Probability | Multinomial Naive Bayes with Laplace smoothing | `classifiers.py` |
| Distance | kNN with cosine and euclidean distance | `classifiers.py` |
| Confidence | ensemble of both models, entropy as uncertainty | `engine.py` |
| Search | BFS and DFS over a troubleshooting graph | `graph.py` |
| Memory | ACT-R base-level activation to recall guides | `memory.py` |
| Decision | expected utility: auto-route, ask, or escalate | `decision.py` |

All algorithms are written from scratch on top of NumPy, with no scikit-learn.

## Results

Evaluated on 312 synthetic tickets across 5 categories (252 train / 60 test, stratified), plus 5-fold cross-validation and 12 unseen hand-written tickets. Reproduce with `python -m cognitive.evaluate` from `backend/`.

| Model | Accuracy | Macro F1 | 5-fold CV | Unseen tickets | ms / ticket |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Naive Bayes** | **98.3 %** | **0.983** | 98.1 % ± 1.2 | 100 % | 0.02 |
| kNN (cosine) | 96.7 % | 0.967 | 97.4 % ± 1.6 | 100 % | 0.04 |
| kNN (euclidean) | 95.0 % | 0.951 | 97.1 % ± 1.6 | 100 % | 0.11 |
| Ensemble NB + kNN | 96.7 % | 0.967 | 97.8 % | 100 % | 0.07 |

The full technical report and the presentation are in [`docs/`](docs/).

## Tests

```bash
python -m pytest -q tests     # 15 tests for the cognitive layer
```

They run on every push in [GitHub Actions](https://github.com/nouranelfeky33-a11y/Smart-IT-Help-Desk/actions/workflows/tests.yml).

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/register`, `/api/login`, `/api/logout` | accounts |
| `GET` | `/api/me` | current user |
| `GET` `POST` | `/api/tickets` | list / create (create runs the reasoner) |
| `PATCH` `DELETE` | `/api/tickets/<id>` | update status / delete |
| `POST` | `/api/tickets/<id>/comments` | reply |
| `POST` | `/api/tickets/<id>/classify` | run the reasoner again |
| `GET` | `/api/articles`, `/api/ontology/issues` | knowledge base, issue list from the ontology |
| `POST` | `/api/cognitive/analyze` | full explained analysis of a text |
| `GET` | `/api/cognitive/evaluation` | evaluation metrics |

## Project structure

```text
Smart-IT-Help-Desk/
├── backend/
│   ├── app.py              Flask API, SQLite, calls the reasoner
│   ├── cognitive/          NB, kNN, tf-idf, BFS/DFS, ACT-R memory, decision
│   └── data/               312-ticket dataset
├── frontend/               SPA: index.html, script.js, robot3d.js, styles, 3D assets
├── ontology/               Smart_IT_Help_Desk.owl (Protégé)
├── reasoner/               Java + Maven project (OWL API + HermiT)
├── docs/                   architecture, figures, technical report, presentation
├── results/evaluation.json metrics
├── tests/                  pytest suite
└── run.bat · run.sh        one-command start
```

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Ticket saved without a category | Java or Maven is missing, or there was no internet on the first run. Fix it, open the ticket and press **Classify with the reasoner**. |
| `mvn` is not recognised | Install Maven or set `MAVEN_CMD` to its full path. |
| Port 5000 is busy | Stop the other program using it, then start again. |
| Lost the admin password | Delete `backend/tickets.db` to start fresh, or set `ADMIN_PASSWORD` before the first run. |

## License

[MIT](LICENSE)
