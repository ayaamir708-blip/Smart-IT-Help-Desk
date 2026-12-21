"""Two classifiers written from scratch with NumPy.

1. Multinomial Naive Bayes (probability, Bayes rule, Laplace smoothing)
2. k-Nearest Neighbours (distance: cosine or euclidean on TF-IDF vectors)
"""
import math
from collections import Counter, defaultdict

import numpy as np

from .text import Tfidf, tokenize


def softmax_from_logs(logs):
    m = max(logs)
    e = [math.exp(x - m) for x in logs]
    s = sum(e)
    return [x / s for x in e]


class NaiveBayes:
    """P(c|d) ∝ P(c) · Π P(w|c),  P(w|c) = (count(w,c)+α) / (total_c + α·|V|)."""

    def __init__(self, alpha=1.0):
        self.alpha = alpha

    def fit(self, docs, labels):
        self.classes = sorted(set(labels))
        n = len(docs)
        cnt = Counter(labels)
        self.log_prior = {c: math.log(cnt[c] / n) for c in self.classes}
        self.word_count = {c: Counter() for c in self.classes}
        for d, c in zip(docs, labels):
            self.word_count[c].update(tokenize(d))
        self.vocab = sorted({w for c in self.classes for w in self.word_count[c]})
        self.total = {c: sum(self.word_count[c].values()) for c in self.classes}
        return self

    def log_likelihood(self, w, c):
        return math.log((self.word_count[c][w] + self.alpha) / (self.total[c] + self.alpha * len(self.vocab)))

    def known(self, text):
        vs = set(self.vocab)
        return [t for t in tokenize(text) if t in vs]

    def predict_proba(self, text):
        toks = self.known(text)
        logs = [self.log_prior[c] + sum(self.log_likelihood(w, c) for w in toks) for c in self.classes]
        return dict(zip(self.classes, softmax_from_logs(logs)))

    def predict(self, text):
        p = self.predict_proba(text)
        return max(p, key=p.get)

    def explain(self, text):
        """Every intermediate number: priors, per-word log-likelihoods, class scores, posterior."""
        toks = self.known(text)
        scores, table = {}, []
        for c in self.classes:
            scores[c] = self.log_prior[c] + sum(self.log_likelihood(w, c) for w in toks)
        post = dict(zip(self.classes, softmax_from_logs([scores[c] for c in self.classes])))
        ranked = sorted(post, key=post.get, reverse=True)
        top, second = ranked[0], ranked[1]
        for w in dict.fromkeys(toks):
            row = {c: round(self.log_likelihood(w, c), 3) for c in self.classes}
            table.append({"word": w, "loglik": row, "evidence": round(row[top] - row[second], 3)})
        table.sort(key=lambda r: -abs(r["evidence"]))
        return {
            "words": toks, "oov": [t for t in tokenize(text) if t not in set(self.vocab)],
            "log_prior": {c: round(v, 3) for c, v in self.log_prior.items()},
            "log_score": {c: round(v, 3) for c, v in scores.items()},
            "posterior": {c: round(v, 4) for c, v in post.items()},
            "top": top, "runner_up": second, "table": table,
            "formula": "score(c) = ln P(c) + Σ ln P(w|c);  P(c|d) = softmax(score)",
        }


class KNN:
    """Majority vote of the k closest training tickets (similarity-weighted)."""

    def __init__(self, k=5, metric="cosine"):
        self.k, self.metric = k, metric

    def fit(self, docs, labels):
        self.docs, self.labels = list(docs), list(labels)
        self.tf = Tfidf().fit(docs)
        self.X = self.tf.matrix(docs)
        return self

    def _sim(self, q):
        if self.metric == "cosine":
            return self.X @ q                                  # vectors are unit length: dot = cosine
        d = np.sqrt(((self.X - q) ** 2).sum(axis=1))          # euclidean distance
        return 1.0 / (1.0 + d)                                 # turn distance into similarity

    def neighbours(self, text):
        q = self.tf.vector(text)
        sim = self._sim(q)
        idx = np.argsort(-sim)[: self.k]
        return [{"text": self.docs[i], "label": self.labels[i], "similarity": round(float(sim[i]), 4),
                 "distance": round(float(1 - sim[i]) if self.metric == "cosine" else float(1 / sim[i] - 1), 4)} for i in idx]

    def predict_proba(self, text):
        votes = defaultdict(float)
        for n in self.neighbours(text):
            votes[n["label"]] += n["similarity"]
        classes = sorted(set(self.labels))
        s = sum(votes.values())
        if not s:
            return {c: 1 / len(classes) for c in classes}
        return {c: votes[c] / s for c in classes}

    def predict(self, text):
        p = self.predict_proba(text)
        return max(p, key=p.get)
