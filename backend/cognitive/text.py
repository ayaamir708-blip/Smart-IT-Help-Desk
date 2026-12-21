"""Tokenizer and TF-IDF (selective attention) written with NumPy only."""
import math
import re
from collections import Counter

import numpy as np

STOP = set("""a an the is are was were am be been to of in on at for and or but with without my me i we you it its this that
these those there here from by as so if then than very too just have has had do does did not no can could would should will
please help need needs want get got when while after before since still again also about into out over under any all
some every each one two three more most much many other same only own such what which who whom how why where""".split())
KEEP = {"not", "no", "cannot"}  # negations carry meaning for tickets ("not working")


def stem(w: str) -> str:
    for suf in ("ing", "ed", "es", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            return w[: -len(suf)]
    return w


def tokenize(text: str):
    words = re.findall(r"[a-z0-9']+", text.lower().replace("wi-fi", "wifi").replace("log in", "login"))
    return [stem(w) for w in words if (w not in STOP or w in KEEP) and len(w) > 1]


class Tfidf:
    """idf_t = ln((1+N)/(1+df_t)) + 1 ; vector = tf * idf, L2-normalised."""

    def fit(self, docs):
        toks = [tokenize(d) for d in docs]
        df = Counter(t for ts in toks for t in set(ts))
        self.vocab = {t: i for i, t in enumerate(sorted(df))}
        n = len(docs)
        self.idf = np.array([math.log((1 + n) / (1 + df[t])) + 1 for t in self.vocab])
        return self

    def vector(self, text_or_tokens):
        toks = tokenize(text_or_tokens) if isinstance(text_or_tokens, str) else text_or_tokens
        v = np.zeros(len(self.vocab))
        for t, c in Counter(toks).items():
            if t in self.vocab:
                v[self.vocab[t]] = c
        v = v * self.idf
        n = np.linalg.norm(v)
        return v / n if n else v

    def matrix(self, docs):
        return np.vstack([self.vector(d) for d in docs])

    def attention(self, text):
        """Normalised tf-idf weight of every known word in the query (sums to 1)."""
        toks = [t for t in tokenize(text) if t in self.vocab]
        w = {t: self.idf[self.vocab[t]] * c for t, c in Counter(toks).items()}
        s = sum(w.values())
        return {t: v / s for t, v in sorted(w.items(), key=lambda kv: -kv[1])} if s else {}
