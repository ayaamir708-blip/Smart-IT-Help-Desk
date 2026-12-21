"""Glue: trains once, then explains every decision (XAI) for one ticket text."""
import csv
import math
import random
from pathlib import Path

from . import graph
from .classifiers import KNN, NaiveBayes
from .decision import decide
from .memory import Memory
from .text import Tfidf, tokenize

DATA = Path(__file__).resolve().parent.parent / "data" / "tickets_dataset.csv"
ISSUE_TO_LABEL = {"Wi-Fi or internet": "Network", "Laptop or hardware": "Hardware", "Software or installation": "Software",
                  "Account or password": "Account", "University platform or portal": "University Platform"}


def load_dataset():
    with DATA.open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    return [r["text"] for r in rows], [r["label"] for r in rows]


def stratified_split(labels, test=0.2, seed=42):
    rng = random.Random(seed)
    train, test_idx = [], []
    for c in sorted(set(labels)):
        idx = [i for i, l in enumerate(labels) if l == c]
        rng.shuffle(idx)
        cut = int(len(idx) * test)
        test_idx += idx[:cut]
        train += idx[cut:]
    return train, test_idx


def ensemble(p_nb, p_knn):
    return {c: 0.5 * p_nb[c] + 0.5 * p_knn[c] for c in p_nb}


class Engine:
    def __init__(self, docs=None, labels=None):
        if docs is None:
            docs, labels = load_dataset()
        self.docs, self.labels = docs, labels
        self.nb = NaiveBayes().fit(docs, labels)
        self.knn = KNN(5, "cosine").fit(docs, labels)
        self.knn_e = KNN(5, "euclidean").fit(docs, labels)
        self.memory = Memory()

    def analyze(self, text, priority="Medium", issue_type=""):
        text = (text or "").strip()
        toks = tokenize(text)
        known = self.nb.known(text)
        if not known:
            return {"status": "unrecognized", "tokens": toks,
                    "message": "No word of this text is known to the model, so it will not guess. Describe the problem with more detail."}
        p_nb, p_knn = self.nb.predict_proba(text), self.knn.predict_proba(text)
        p_ens = ensemble(p_nb, p_knn)
        cat = max(p_ens, key=p_ens.get)
        conf = p_ens[cat]
        attn = self.knn.tf.attention(text)
        start = graph.start_node(cat, known)
        b, d = graph.bfs(start), graph.dfs(start)
        entropy = -sum(p * math.log2(p) for p in p_ens.values() if p > 0)
        selected = ISSUE_TO_LABEL.get(issue_type)
        return {
            "status": "ok", "tokens": toks, "known_words": known,
            "category": cat, "confidence": round(conf, 4), "entropy_bits": round(entropy, 3),
            "probabilities": {"naive_bayes": _r(p_nb), "knn_cosine": _r(p_knn), "knn_euclidean": _r(self.knn_e.predict_proba(text)),
                              "ensemble": _r(p_ens)},
            "naive_bayes": self.nb.explain(text),
            "neighbours": self.knn.neighbours(text),
            "attention": {k: round(v, 4) for k, v in list(attn.items())[:8]},
            "search": {"start": start, "bfs": b, "dfs": d, "graph": graph.subgraph(cat),
                       "better": "BFS" if b["steps"] < d["steps"] else ("equal" if b["steps"] == d["steps"] else "DFS")},
            "memory": self.memory.recall(attn, cat),
            "decision": decide(conf, priority),
            "agreement": None if not selected else {"selected": selected, "predicted": cat, "agree": selected == cat},
        }


def _r(p):
    return {k: round(v, 4) for k, v in p.items()}
