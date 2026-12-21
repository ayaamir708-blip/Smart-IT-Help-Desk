"""Human-like memory for knowledge-base articles (ACT-R declarative memory).

Base-level learning:  B_i = ln( Σ_j (t_now - t_j)^(-d) )      (recent / frequent use = easier to recall)
Spreading activation: A_i = B_i + Σ_k W_k · S_ki,  S_ki = S_max - ln(fan_k)
Retrieval probability: P_i = exp(A_i/τ) / Σ exp(A_j/τ)
W_k is the attention weight (normalised tf-idf) of query word k.
"""
import json
import math
import random
import time
from pathlib import Path

from .text import stem

D, S_MAX, TAU = 0.5, 2.0, 0.8
LOG = Path(__file__).resolve().parent.parent / "data" / "memory_log.json"

# title | category | keywords
ARTICLES = [
    ("Fix a Wi-Fi that keeps dropping", "Network", "wifi disconnect drop router signal"),
    ("Slow internet: quick checks", "Network", "slow internet speed lag ping router"),
    ("Connect to the campus VPN", "Network", "vpn connect home network"),
    ("Replace or recharge a dead laptop battery", "Hardware", "battery charge charger laptop power"),
    ("Laptop overheating and loud fan", "Hardware", "overheat fan hot noise laptop"),
    ("Screen flicker or black display", "Hardware", "screen display black flicker monitor"),
    ("Printer jam and driver reset", "Hardware", "printer paper jam driver"),
    ("Application keeps crashing", "Software", "crash freeze application error close"),
    ("Install software and fix error codes", "Software", "install setup error license"),
    ("Update Windows safely", "Software", "update windows stuck install"),
    ("Reset a forgotten password", "Account", "password forgot reset login"),
    ("Account locked after many attempts", "Account", "locked account attempt signin"),
    ("No verification code on my phone", "Account", "otp code verification phone"),
    ("Cannot upload an assignment", "University Platform", "upload assignment submit file pdf portal"),
    ("Moodle course is missing", "University Platform", "moodle course missing enroll portal"),
    ("Online quiz closed unexpectedly", "University Platform", "quiz exam timeout online portal"),
]


def _seed_history():
    """Past reads per article, in hours ago. Seeded so the demo is repeatable."""
    rng = random.Random(11)
    return {i: [rng.uniform(1, 300) for _ in range(rng.randint(1, 7))] for i in range(len(ARTICLES))}


class Memory:
    def __init__(self):
        self.history = _seed_history()           # hours-ago list per article (index)
        self.live = {}                           # absolute unix times of real reads
        if LOG.exists():
            try:
                self.live = {int(k): v for k, v in json.loads(LOG.read_text()).items()}
            except Exception:
                self.live = {}
        self.kw = [set(stem(w) for w in a[2].split()) for a in ARTICLES]
        self.fan = {}
        for s in self.kw:
            for w in s:
                self.fan[w] = self.fan.get(w, 0) + 1

    def _ages(self, i, now):
        ages = list(self.history[i]) + [(now - t) / 3600 for t in self.live.get(i, [])]
        return [max(a, 0.05) for a in ages]

    def base_level(self, i, now=None, shift=0.0):
        now = now or time.time()
        return math.log(sum((a + shift) ** -D for a in self._ages(i, now)))

    def recall(self, attention, category=None, top=5):
        now = time.time()
        rows = []
        for i, (title, cat, _) in enumerate(ARTICLES):
            b = self.base_level(i, now)
            hits = [(w, wt) for w, wt in attention.items() if w in self.kw[i]]
            spread = sum(wt * (S_MAX - math.log(self.fan[w])) for w, wt in hits)
            bonus = 0.6 if category == cat else 0.0       # context: the predicted category primes its articles
            rows.append({"id": i, "title": title, "category": cat, "base": round(b, 3), "spread": round(spread, 3),
                         "context": bonus, "activation": round(b + spread + bonus, 3), "matched": [w for w, _ in hits]})
        z = sum(math.exp(r["activation"] / TAU) for r in rows)
        for r in rows:
            r["probability"] = round(math.exp(r["activation"] / TAU) / z, 4)
        rows.sort(key=lambda r: -r["activation"])
        top_rows = rows[:top]
        for r in top_rows:
            r["decay"] = [round(self.base_level(r["id"], now, shift=h), 3) for h in (0, 6, 12, 24, 48, 72)]
        return {"items": top_rows, "hours": [0, 6, 12, 24, 48, 72], "d": D, "tau": TAU,
                "formula": "A = B + Σ W·(S_max − ln fan);  B = ln Σ t^−d;  P = softmax(A/τ)"}

    def reinforce(self, i):
        """The student said the article helped: a new access makes it easier to recall next time."""
        self.live.setdefault(i, []).append(time.time())
        try:
            LOG.write_text(json.dumps(self.live))
        except OSError:
            pass
