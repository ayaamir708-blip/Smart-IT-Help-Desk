import json
import os
import shutil
import secrets
import time
from contextlib import contextmanager
from functools import wraps
import sqlite3
import subprocess
from pathlib import Path
from datetime import datetime

from flask import Flask, request, jsonify, send_from_directory, session
from werkzeug.security import generate_password_hash, check_password_hash


# =========================
# 1. Project paths
# =========================

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
REASONER_DIR = BASE_DIR / "reasoner"
ONTOLOGY_PATH = BASE_DIR / "ontology" / "Smart_IT_Help_Desk.owl"

# Maven is found from the MAVEN_CMD environment variable, then from PATH.
MAVEN_CMD = os.environ.get("MAVEN_CMD") or shutil.which("mvn.cmd") or shutil.which("mvn")

DATABASE_PATH = BASE_DIR / "backend" / "tickets.db"


app = Flask(
    __name__,
    static_folder=str(FRONTEND_DIR),
    static_url_path=""
)

# Sessions are signed with a secret kept next to the database, so logins survive a restart.
SECRET_FILE = BASE_DIR / "backend" / ".secret_key"
if not SECRET_FILE.exists():
    SECRET_FILE.write_text(secrets.token_hex(32))
app.secret_key = SECRET_FILE.read_text().strip()
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

# The first administrator. Change the password after the first sign-in or set ADMIN_PASSWORD.
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@university.edu")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD")  # empty: a random one is created and printed once


# =========================
# 2. Issue type mapping
# =========================

ISSUE_TYPES = {
    "Wi-Fi or internet": "NetworkIssue",
    "Laptop or hardware": "HardwareIssue",
    "Software or installation": "SoftwareIssue",
    "Account or password": "AccountIssue",
    "University platform or portal": "UniversityPlatformIssue"
}


# The fix instructions are not written here. They live in the ontology: every Solution
# individual has an rdfs:label, a solutionStep and a stepOrder, and every Issue individual
# is linked to its solutions by resolvedBy. HermiT infers the ticket's solutions through
# the property chain hasIssueType o resolvedBy -> suggestsSolution (see run_reasoner).

DISPLAY_CATEGORY = {
    "NetworkIssue": "Network",
    "HardwareIssue": "Hardware",
    "SoftwareIssue": "Software",
    "AccountIssue": "Account",
    "UniversityPlatformIssue": "University Platform"
}


_catalog = {"key": None, "issues": None}
_catalog_lock = __import__("threading").Lock()


def ontology_catalog():
    """Every issue in the ontology with its solutions, as HermiT reads them (cached per file version)."""
    compiled = REASONER_DIR / "target" / "classes" / "ReasonerBridge.class"
    key = (ONTOLOGY_PATH.stat().st_mtime, compiled.stat().st_mtime if compiled.exists() else 0)
    with _catalog_lock:
        if _catalog["key"] != key:
            issues = run_java("--catalog", "Catalog").get("issues", [])
            labels = {v: k for k, v in ISSUE_TYPES.items()}
            for issue in issues:
                issue["issueType"] = labels.get(issue["issueClass"], "")
                issue["category"] = DISPLAY_CATEGORY.get(issue["issueClass"], "")
            _catalog.update(key=key, issues=issues)
        return _catalog["issues"]


def solution_from(reasoning):
    """Summary and steps of a ticket, exactly as the reasoner returned them from the ontology."""
    steps = [{"id": s["id"], "label": s["label"], "step": s["step"]} for s in reasoning.get("solutions", [])]
    return reasoning.get("solutionTypeLabel") or None, steps


# =========================
# 3. Database
# =========================

@contextmanager
def get_db():
    """A connection that commits on success, rolls back on error and is always closed."""
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_db():
    with get_db() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS tickets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                issue_type TEXT,
                details TEXT,
                priority TEXT NOT NULL,
                status TEXT DEFAULT 'Open',
                category TEXT,
                department TEXT,
                solution_summary TEXT,
                solution_steps TEXT,
                created_at TEXT NOT NULL
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'student'
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS comments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ticket_id INTEGER NOT NULL,
                text TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (ticket_id) REFERENCES tickets(id)
            )
        """)

        # Older databases: add the new columns without touching existing rows.
        def add_column(table, column, definition):
            existing = [row["name"] for row in db.execute(f"PRAGMA table_info({table})")]
            if column not in existing:
                db.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")

        add_column("tickets", "user_id", "INTEGER")
        add_column("comments", "author", "TEXT DEFAULT 'student'")

        if db.execute("SELECT id FROM users WHERE role = 'admin'").fetchone() is None:
            password = ADMIN_PASSWORD or secrets.token_urlsafe(9)
            db.execute(
                "INSERT OR IGNORE INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
                ("Support Admin", ADMIN_EMAIL, generate_password_hash(password))
            )
            if not ADMIN_PASSWORD:
                print(f"\n  Support admin created.  Email: {ADMIN_EMAIL}   Password: {password}\n"
                      "  Write it down, it is shown only once. Set ADMIN_PASSWORD to choose your own.\n", flush=True)


# =========================
# 4. Run Java HermiT Reasoner
# =========================

def run_reasoner(issue_type, ticket_id, issue_id=""):
    if issue_type not in ISSUE_TYPES:
        return None

    issue_class = ISSUE_TYPES[issue_type]
    return run_java(issue_class, ticket_id, issue_id)


def ensure_reasoner_built():

    if not MAVEN_CMD or not Path(MAVEN_CMD).exists():
        raise RuntimeError(
            "Maven was not found. Install Maven and add it to PATH, "
            "or set the MAVEN_CMD environment variable to the full path of mvn."
        )

    if not ONTOLOGY_PATH.exists():
        raise RuntimeError("Ontology file was not found at: " + str(ONTOLOGY_PATH))

    # A copy without reasoner/target has no compiled Java class yet: build it once.
    compiled_class = REASONER_DIR / "target" / "classes" / "ReasonerBridge.class"
    if not compiled_class.exists():
        build = subprocess.run(
            f'"{MAVEN_CMD}" -q compile',
            cwd=str(REASONER_DIR), shell=True, capture_output=True,
            text=True, encoding="utf-8", errors="replace", timeout=300
        )
        if build.returncode != 0:
            raise RuntimeError("Compiling the reasoner failed: " + summarize_maven_failure(build))


def run_java(issue_class, ticket_id, issue_id=""):
    """Runs ReasonerBridge (OWL API + HermiT) and returns its JSON result."""
    ensure_reasoner_built()
    extra = (" " + issue_id) if issue_id else ""

    # Maven is a Windows .cmd file, so run it through cmd.exe.
    # The project working directory makes the relative ontology path valid.
    command = (
        f'"{MAVEN_CMD}" exec:java '
        f'"-Dexec.mainClass=ReasonerBridge" '
        f'"-Dexec.args=../ontology/Smart_IT_Help_Desk.owl {issue_class} {ticket_id}{extra}"'
    )

    result = subprocess.run(
        command,
        cwd=str(REASONER_DIR),
        shell=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=120
    )

    # Java prints one JSON result. Maven may print other log lines too.
    for line in reversed(result.stdout.splitlines()):
        line = line.strip()

        if line.startswith("{") and line.endswith("}"):
            try:
                data = json.loads(line)
            except json.JSONDecodeError:
                continue

            if data.get("success"):
                return data

            raise RuntimeError(data.get("error", "Java Reasoner failed."))

    raise RuntimeError(
        summarize_maven_failure(result)
        or f"Java Reasoner failed with exit code {result.returncode}."
    )


def summarize_maven_failure(result):
    """The lines that explain a Maven failure (the start of the log is only 'Scanning for projects...')."""
    lines = [line.strip() for line in (result.stdout + "\n" + result.stderr).splitlines() if line.strip()]
    errors = [line for line in lines if "ERROR" in line or "Exception" in line or "Error:" in line]
    return " | ".join((errors[:4] or lines[-4:]))[:600]


# =========================
# 4b. Sign-in helpers
# =========================

def current_user():
    user_id = session.get("uid")
    if not user_id:
        return None
    with get_db() as db:
        return db.execute(
            "SELECT id, name, email, role FROM users WHERE id = ?", (user_id,)
        ).fetchone()


def user_json(user):
    return {"id": user["id"], "name": user["name"], "email": user["email"], "role": user["role"]}


def login_required(admin_only=False):
    def decorator(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            user = current_user()
            if user is None:
                return jsonify({"error": "Please sign in."}), 401
            if admin_only and user["role"] != "admin":
                return jsonify({"error": "Only support staff can do this."}), 403
            return view(user, *args, **kwargs)
        return wrapper
    return decorator


def load_ticket(user, ticket_id):
    """The ticket row, or an error response when it is missing or belongs to someone else."""
    with get_db() as db:
        row = db.execute("SELECT * FROM tickets WHERE id = ?", (ticket_id,)).fetchone()
    if row is None or (user["role"] != "admin" and row["user_id"] != user["id"]):
        return None, (jsonify({"error": "Ticket not found."}), 404)
    return row, None


# =========================
# 5. Convert ticket to JSON
# =========================

def ticket_to_dict(row):
    steps = json.loads(row["solution_steps"] or "[]")

    reasoning = None
    if row["category"]:
        reasoning = {
            "category": row["category"],
            "department": row["department"],
            "solution": {
                "summary": row["solution_summary"],
                "steps": steps
            }
        }

    with get_db() as db:
        comments = db.execute(
            "SELECT text, created_at, author FROM comments WHERE ticket_id = ? ORDER BY id",
            (row["id"],)
        ).fetchall()
        owner = db.execute(
            "SELECT name FROM users WHERE id = ?", (row["user_id"],)
        ).fetchone() if row["user_id"] else None

    history = [{"at": row["created_at"], "text": "Ticket submitted"}]
    history += [
        {"at": comment["created_at"],
         "text": ("Support: " if comment["author"] == "support" else "Student: ") + comment["text"]}
        for comment in comments
    ]

    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "issueType": row["issue_type"],
        "details": row["details"],
        "priority": row["priority"],
        "status": row["status"],
        "category": row["category"],
        "department": row["department"],
        "createdAt": row["created_at"],
        "reasoning": reasoning,
        "history": history,
        "owner": owner["name"] if owner else None
    }


# =========================
# 6. Frontend
# =========================

@app.route("/")
def home():
    return send_from_directory(FRONTEND_DIR, "index.html")


# =========================
# 6b. Sign in, sign up, sign out
# =========================

@app.route("/api/me", methods=["GET"])
def me():
    user = current_user()
    return jsonify({"user": user_json(user) if user else None})


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if len(name) < 2:
        return jsonify({"error": "Enter your full name."}), 400
    if "@" not in email or "." not in email:
        return jsonify({"error": "Enter a valid email address."}), 400
    if len(password) < 6:
        return jsonify({"error": "The password needs at least 6 characters."}), 400

    with get_db() as db:
        if db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
            return jsonify({"error": "This email already has an account. Sign in instead."}), 409
        cursor = db.execute(
            "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'student')",
            (name, email, generate_password_hash(password))
        )
        user_id = cursor.lastrowid

    session["uid"] = user_id
    return jsonify({"user": user_json(current_user())}), 201


FAILED_LOGINS = {}  # email -> times of recent failures
MAX_FAILED_LOGINS = 8
LOGIN_WINDOW_SECONDS = 300


def too_many_failures(email):
    now = time.time()
    recent = [t for t in FAILED_LOGINS.get(email, []) if now - t < LOGIN_WINDOW_SECONDS]
    FAILED_LOGINS[email] = recent
    return len(recent) >= MAX_FAILED_LOGINS


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if too_many_failures(email):
        return jsonify({"error": "Too many failed attempts. Try again in a few minutes."}), 429

    with get_db() as db:
        user = db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()

    if user is None or not check_password_hash(user["password_hash"], password):
        FAILED_LOGINS.setdefault(email, []).append(time.time())
        return jsonify({"error": "Wrong email or password."}), 401

    session["uid"] = user["id"]
    return jsonify({"user": user_json(user)})


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"ok": True})


# =========================
# 7. Get all tickets
# =========================

@app.route("/api/tickets", methods=["GET"])
@login_required()
def get_tickets(user):
    with get_db() as db:
        if user["role"] == "admin":
            rows = db.execute("SELECT * FROM tickets ORDER BY id DESC").fetchall()
        else:
            rows = db.execute(
                "SELECT * FROM tickets WHERE user_id = ? ORDER BY id DESC", (user["id"],)
            ).fetchall()

    return jsonify({
        "tickets": [ticket_to_dict(row) for row in rows]
    })


# =========================
# 8. Create a new ticket
# =========================

@app.route("/api/tickets", methods=["POST"])
@login_required()
def create_ticket(user):
    data = request.get_json(silent=True) or {}

    title = str(data.get("title", "")).strip()
    description = str(data.get("description", "")).strip()
    issue_type = str(data.get("issueType", "")).strip()
    details = str(data.get("details", "")).strip()
    priority = str(data.get("priority", "Medium")).strip()
    issue_id = str(data.get("issueId", "")).strip()

    if not title or not description:
        return jsonify({
            "error": "Title and description are required."
        }), 400

    if priority not in ["Low", "Medium", "High", "Critical"]:
        return jsonify({"error": "Invalid priority."}), 400

    category = None
    department = None
    reasoner_warning = None
    solution_summary = None
    solution_steps = []

    # A selected issue category is sent to the ontology reasoner.
    if issue_type in ISSUE_TYPES:
        ticket_id = "NewTicket" + datetime.now().strftime("%Y%m%d%H%M%S%f")

        try:
            # Only an issue the ontology lists for this category is passed on
            known = {i["id"] for i in ontology_catalog() if i["issueType"] == issue_type}
            reasoning = run_reasoner(issue_type, ticket_id, issue_id if issue_id in known else "")

            category = reasoning.get("category")
            department = reasoning.get("department")
            solution_summary, solution_steps = solution_from(reasoning)

        except Exception as error:
            # The ticket is still saved; it stays unclassified for a support agent.
            app.logger.exception("Reasoner execution failed")
            reasoner_warning = "Reasoner error: " + str(error)[:600]
            category = department = solution_summary = None
            solution_steps = []

    created_at = datetime.now().isoformat(timespec="seconds")

    with get_db() as db:
        cursor = db.execute("""
            INSERT INTO tickets (
                title, description, issue_type, details,
                priority, status, category, department,
                solution_summary, solution_steps, created_at, user_id
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            title,
            description,
            issue_type,
            details,
            priority,
            "Open",
            category,
            department,
            solution_summary,
            json.dumps(solution_steps),
            created_at,
            user["id"]
        ))

        new_id = cursor.lastrowid

        row = db.execute(
            "SELECT * FROM tickets WHERE id = ?",
            (new_id,)
        ).fetchone()

    ticket = ticket_to_dict(row)

    return jsonify({
        "ticket": ticket,
        "reasoning": ticket["reasoning"],
        "warning": reasoner_warning
    }), 201


# =========================
# 8b. Classify an unclassified ticket again
# =========================

@app.route("/api/tickets/<int:ticket_id>/classify", methods=["POST"])
@login_required()
def classify_ticket(user, ticket_id):
    row, error = load_ticket(user, ticket_id)
    if error:
        return error

    if row["issue_type"] not in ISSUE_TYPES:
        return jsonify({"error": "This ticket has no issue type to classify."}), 400

    try:
        reasoning = run_reasoner(
            row["issue_type"],
            "Ticket" + str(ticket_id) + datetime.now().strftime("%H%M%S%f")
        )
    except Exception as error:
        app.logger.exception("Reasoner execution failed")
        return jsonify({"error": "Reasoner error: " + str(error)[:600]}), 500

    summary, steps = solution_from(reasoning)

    with get_db() as db:
        db.execute("""
            UPDATE tickets
            SET category = ?, department = ?, solution_summary = ?, solution_steps = ?
            WHERE id = ?
        """, (
            reasoning.get("category"),
            reasoning.get("department"),
            summary,
            json.dumps(steps),
            ticket_id
        ))
        row = db.execute("SELECT * FROM tickets WHERE id = ?", (ticket_id,)).fetchone()

    return jsonify({"ticket": ticket_to_dict(row)})


# =========================
# 9. Update ticket status
# =========================

@app.route("/api/tickets/<int:ticket_id>", methods=["PATCH"])
@login_required()
def update_ticket(user, ticket_id):
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip()

    allowed_statuses = [
        "Open",
        "In Progress",
        "Resolved",
        "Closed"
    ]

    if status not in allowed_statuses:
        return jsonify({"error": "Invalid status."}), 400

    # Support staff can set any status. A student can only close their own ticket.
    if user["role"] != "admin" and status not in ("Resolved", "Closed"):
        return jsonify({"error": "Only support staff can set this status."}), 403

    with get_db() as db:
        existing = db.execute(
            "SELECT id, user_id FROM tickets WHERE id = ?",
            (ticket_id,)
        ).fetchone()

        if existing is None or (user["role"] != "admin" and existing["user_id"] != user["id"]):
            return jsonify({"error": "Ticket not found."}), 404

        db.execute(
            "UPDATE tickets SET status = ? WHERE id = ?",
            (status, ticket_id)
        )

        row = db.execute(
            "SELECT * FROM tickets WHERE id = ?",
            (ticket_id,)
        ).fetchone()

    return jsonify({"ticket": ticket_to_dict(row)})


# =========================
# 10. Add a ticket comment
# =========================

@app.route("/api/tickets/<int:ticket_id>/comments", methods=["POST"])
@login_required()
def add_comment(user, ticket_id):
    data = request.get_json(silent=True) or {}
    comment_text = str(data.get("text", "")).strip()

    if not comment_text:
        return jsonify({"error": "Comment cannot be empty."}), 400

    with get_db() as db:
        ticket = db.execute(
            "SELECT id, user_id FROM tickets WHERE id = ?",
            (ticket_id,)
        ).fetchone()

        if ticket is None or (user["role"] != "admin" and ticket["user_id"] != user["id"]):
            return jsonify({"error": "Ticket not found."}), 404

        db.execute("""
            INSERT INTO comments (ticket_id, text, created_at, author)
            VALUES (?, ?, ?, ?)
        """, (
            ticket_id,
            comment_text,
            datetime.now().isoformat(timespec="seconds"),
            "support" if user["role"] == "admin" else "student"
        ))

        row = db.execute(
            "SELECT * FROM tickets WHERE id = ?",
            (ticket_id,)
        ).fetchone()

    return jsonify({"ticket": ticket_to_dict(row)})


# =========================
# 10b. Delete tickets
# =========================

def delete_tickets(db, ids):
    for ticket_id in ids:
        db.execute("DELETE FROM comments WHERE ticket_id = ?", (ticket_id,))
        db.execute("DELETE FROM tickets WHERE id = ?", (ticket_id,))


@app.route("/api/tickets/<int:ticket_id>", methods=["DELETE"])
@login_required()
def delete_ticket(user, ticket_id):
    row, error = load_ticket(user, ticket_id)
    if error:
        return error
    with get_db() as db:
        delete_tickets(db, [ticket_id])
    return jsonify({"deleted": 1})


@app.route("/api/tickets/clear", methods=["POST"])
@login_required()
def clear_tickets(user):
    """Delete every visible ticket that has one of the given statuses."""
    data = request.get_json(silent=True) or {}
    statuses = [s for s in data.get("statuses", []) if s in ("Open", "In Progress", "Resolved", "Closed")]
    if not statuses:
        return jsonify({"error": "Choose which tickets to delete."}), 400

    marks = ",".join("?" * len(statuses))
    with get_db() as db:
        if user["role"] == "admin":
            rows = db.execute(f"SELECT id FROM tickets WHERE status IN ({marks})", statuses).fetchall()
        else:
            rows = db.execute(
                f"SELECT id FROM tickets WHERE status IN ({marks}) AND user_id = ?", statuses + [user["id"]]
            ).fetchall()
        delete_tickets(db, [r["id"] for r in rows])
    return jsonify({"deleted": len(rows)})


# =========================
# 11. Knowledge articles
# =========================

@app.route("/api/articles", methods=["GET"])
def get_articles():
    """One article for every issue in the ontology; its steps are the issue's solutions."""
    try:
        issues = ontology_catalog()
    except Exception:
        app.logger.exception("Reading the ontology failed")
        return jsonify({"articles": []})
    return jsonify({"articles": [{
        "category": i["category"],
        "title": i["label"],
        "summary": i["description"],
        "steps": [s["step"] for s in i["solutions"]],
        "owl": {"issue": i["id"], "solutions": [s["id"] for s in i["solutions"]]}
    } for i in issues]})


@app.route("/api/ontology/issues", methods=["GET"])
def get_ontology_issues():
    try:
        return jsonify({"issues": ontology_catalog()})
    except Exception as error:
        app.logger.exception("Reading the ontology failed")
        return jsonify({"issues": [], "error": str(error)[:300]}), 500



# =========================
# 11b. Cognitive layer (probability, distance, search, memory, decision)
# =========================

_engine = None
_evaluation = None


def get_engine():
    global _engine
    if _engine is None:
        from cognitive.engine import Engine
        _engine = Engine()
    return _engine


@app.route("/api/cognitive/analyze", methods=["POST"])
@login_required()
def cognitive_analyze(user):
    data = request.get_json(silent=True) or {}
    text = (str(data.get("title", "")) + " " + str(data.get("description", ""))).strip()
    if not text:
        return jsonify({"error": "Write a title or description first."}), 400
    priority = data.get("priority", "Medium")
    return jsonify(get_engine().analyze(text, priority if priority in ("Low", "Medium", "High", "Critical") else "Medium",
                                        str(data.get("issueType", ""))))


@app.route("/api/cognitive/evaluation", methods=["GET"])
@login_required()
def cognitive_evaluation(user):
    global _evaluation
    if _evaluation is None:
        from cognitive.evaluate import run
        _evaluation = run()
    return jsonify(_evaluation)


@app.route("/api/cognitive/feedback", methods=["POST"])
@login_required()
def cognitive_feedback(user):
    data = request.get_json(silent=True) or {}
    from cognitive.memory import ARTICLES
    try:
        index = int(data.get("article"))
        assert 0 <= index < len(ARTICLES)
    except (TypeError, ValueError, AssertionError):
        return jsonify({"error": "Unknown article."}), 400
    get_engine().memory.reinforce(index)
    return jsonify({"ok": True, "title": ARTICLES[index][0]})

# =========================
# 12. Start Flask
# =========================

init_db()


def _warm_catalog():
    try:
        ontology_catalog()
    except Exception:
        app.logger.exception("Reading the ontology failed")


__import__("threading").Thread(target=_warm_catalog, daemon=True).start()

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=os.environ.get("FLASK_DEBUG", "0") == "1"
    )
