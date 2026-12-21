"""Compares the algorithms with accuracy, precision, recall, F1, confusion matrix and 5-fold CV.
Run:  python -m cognitive.evaluate   (writes results/evaluation.json)
"""
import json
import time
from pathlib import Path

import numpy as np

from .classifiers import KNN, NaiveBayes
from .engine import ensemble, load_dataset, stratified_split

OUT = Path(__file__).resolve().parent.parent.parent / "results" / "evaluation.json"

# Unseen, hand-written tickets that are not in the dataset (some are hard on purpose).
UNSEEN = [
    ("my laptop fan is screaming and it is burning hot", "Hardware"), ("cannot join the lecture because internet is down", "Network"),
    ("excel crashes whenever i open a big file", "Software"), ("reset link never arrives in my mailbox", "Account"),
    ("quiz page shows blank during the exam", "University Platform"), ("charger cable is frayed and the laptop will not charge", "Hardware"),
    ("wifi signal is weak in the cafeteria", "Network"), ("matlab license expired", "Software"),
    ("locked out after typing wrong password three times", "Account"), ("moodle does not show my grades", "University Platform"),
    ("monitor shows vertical lines", "Hardware"), ("zoom keeps freezing on my computer", "Software"),
]


def metrics(y, p, classes):
    cm = np.zeros((len(classes), len(classes)), int)
    for t, q in zip(y, p):
        cm[classes.index(t), classes.index(q)] += 1
    prec = [cm[i, i] / cm[:, i].sum() if cm[:, i].sum() else 0 for i in range(len(classes))]
    rec = [cm[i, i] / cm[i].sum() if cm[i].sum() else 0 for i in range(len(classes))]
    f1 = [2 * a * b / (a + b) if a + b else 0 for a, b in zip(prec, rec)]
    return {"accuracy": round(float(np.trace(cm) / cm.sum()), 4), "macro_precision": round(float(np.mean(prec)), 4),
            "macro_recall": round(float(np.mean(rec)), 4), "macro_f1": round(float(np.mean(f1)), 4),
            "per_class_f1": [round(float(x), 3) for x in f1], "confusion": cm.tolist()}


def models(docs, labels):
    nb, kc, ke = NaiveBayes().fit(docs, labels), KNN(5, "cosine").fit(docs, labels), KNN(5, "euclidean").fit(docs, labels)
    return {"Naive Bayes": nb.predict, "kNN (cosine)": kc.predict, "kNN (euclidean)": ke.predict,
            "Ensemble NB+kNN": lambda t: (lambda p: max(p, key=p.get))(ensemble(nb.predict_proba(t), kc.predict_proba(t)))}


def run():
    docs, labels = load_dataset()
    classes = sorted(set(labels))
    tr, te = stratified_split(labels)
    fit = models([docs[i] for i in tr], [labels[i] for i in tr])
    out = {"classes": classes, "n_train": len(tr), "n_test": len(te), "models": {}}
    for name, pred in fit.items():
        t0 = time.perf_counter()
        yp = [pred(docs[i]) for i in te]
        r = metrics([labels[i] for i in te], yp, classes)
        r["ms_per_ticket"] = round((time.perf_counter() - t0) * 1000 / len(te), 3)
        yu = [pred(t) for t, _ in UNSEEN]
        r["unseen_accuracy"] = round(sum(a == b for a, (_, b) in zip(yu, UNSEEN)) / len(UNSEEN), 4)
        out["models"][name] = r
    # 5-fold cross validation
    folds = {n: [] for n in fit}
    order = list(range(len(docs)))
    import random
    random.Random(1).shuffle(order)
    for k in range(5):
        test = set(order[k::5])
        tr_i = [i for i in order if i not in test]
        f = models([docs[i] for i in tr_i], [labels[i] for i in tr_i])
        for n, pred in f.items():
            folds[n].append(np.mean([pred(docs[i]) == labels[i] for i in test]))
    for n in folds:
        out["models"][n]["cv_mean"] = round(float(np.mean(folds[n])), 4)
        out["models"][n]["cv_std"] = round(float(np.std(folds[n])), 4)
    return out


if __name__ == "__main__":
    res = run()
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(res, indent=1))
    for n, r in res["models"].items():
        print(f'{n:18} acc={r["accuracy"]:.3f} f1={r["macro_f1"]:.3f} cv={r["cv_mean"]:.3f}±{r["cv_std"]:.3f} unseen={r["unseen_accuracy"]:.2f} {r["ms_per_ticket"]}ms')
