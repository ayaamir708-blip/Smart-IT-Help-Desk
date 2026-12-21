"""Decision making under uncertainty: pick the action with the highest expected utility.

EU(a) = p · U(a, correct) + (1 - p) · U(a, wrong)   with p = confidence of the classifier.
A wrong automatic routing hurts more when the ticket is urgent (priority factor).
"""

FACTOR = {"Low": 0.5, "Medium": 1.0, "High": 1.5, "Critical": 2.5}
ACTIONS = {
    "auto_route": ("Route automatically to the team", 10.0, -10.0),   # (label, U correct, U wrong)
    "self_help": ("Show a self-help guide first", 6.0, -1.0),
    "escalate": ("Send to a human agent for triage", 4.0, 4.0),       # same either way: a person decides
}


def decide(p, priority="Medium"):
    f = FACTOR.get(priority, 1.0)
    rows = []
    for key, (label, u_ok, u_bad) in ACTIONS.items():
        bad = u_bad * f if key == "auto_route" else u_bad
        rows.append({"action": key, "label": label, "eu": round(p * u_ok + (1 - p) * bad, 3),
                     "calc": f"{p:.2f}×{u_ok:g} + {1 - p:.2f}×{bad:g}"})
    best = max(rows, key=lambda r: r["eu"])
    return {"best": best["action"], "label": best["label"], "options": rows, "p": round(p, 4),
            "priority": priority, "factor": f}
