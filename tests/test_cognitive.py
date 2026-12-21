"""Ten-plus test cases: normal, challenging, invalid, unseen. Run: pytest -q"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
import pytest

from cognitive import graph
from cognitive.classifiers import KNN, NaiveBayes
from cognitive.decision import decide
from cognitive.engine import Engine
from cognitive.memory import Memory
from cognitive.text import tokenize


@pytest.fixture(scope="module")
def eng():
    return Engine()


def test_01_normal_network(eng):
    r = eng.analyze("my wifi keeps disconnecting in the library")
    assert r["category"] == "Network"


def test_02_normal_account(eng):
    assert eng.analyze("I forgot my password and cannot sign in")["category"] == "Account"


def test_03_normal_hardware(eng):
    assert eng.analyze("laptop will not turn on, battery does not charge")["category"] == "Hardware"


def test_04_unseen_software(eng):
    assert eng.analyze("photoshop crashes whenever i export a file")["category"] == "Software"


def test_05_unseen_platform(eng):
    assert eng.analyze("moodle submission button disabled before deadline")["category"] == "University Platform"


def test_06_challenging_mixed_text_gives_valid_distribution(eng):
    r = eng.analyze("cannot log in to the wifi with my university account")
    assert abs(sum(r["probabilities"]["ensemble"].values()) - 1) < 1e-3
    assert r["category"] in ("Network", "Account")


def test_07_invalid_gibberish_is_rejected(eng):
    assert eng.analyze("xqzv wlkj pfft")["status"] == "unrecognized"


def test_08_invalid_empty_text(eng):
    assert eng.analyze("   ")["status"] == "unrecognized"


def test_09_naive_bayes_math_matches_by_hand():
    nb = NaiveBayes(alpha=1).fit(["wifi outage", "wifi slow", "password lost"], ["N", "N", "A"])
    # P(N)=2/3 ; V={wifi,outage,slow,password,lost}=5 ; total_N=4 ; P(wifi|N)=(2+1)/(4+5)
    hand_n = math.log(2 / 3) + math.log(3 / 9)
    hand_a = math.log(1 / 3) + math.log((0 + 1) / (2 + 5))   # total_A=2, wifi never seen in A
    e = nb.explain("wifi")
    assert e["log_score"]["N"] == pytest.approx(hand_n, abs=1e-3)
    assert e["log_score"]["A"] == pytest.approx(hand_a, abs=1e-3)


def test_10_knn_cosine_finds_identical_ticket(eng):
    top = eng.knn.neighbours(eng.docs[0])[0]
    assert top["similarity"] == pytest.approx(1.0, abs=1e-6)


def test_11_bfs_is_never_longer_than_dfs():
    for n in graph.NODES:
        if graph.NODES[n]["type"] == "symptom":
            assert graph.bfs(n)["steps"] <= graph.dfs(n)["steps"]


def test_12_bfs_and_dfs_end_in_a_fix():
    for n in graph.NODES:
        if graph.NODES[n]["type"] == "symptom":
            for algo in (graph.bfs, graph.dfs):
                assert graph.NODES[algo(n)["goal"]]["type"] == "fix"


def test_13_memory_recent_use_raises_activation():
    m = Memory()
    before = m.base_level(0)
    m.live[0] = [__import__("time").time()]
    assert m.base_level(0) > before


def test_14_decision_changes_with_confidence_and_priority():
    assert decide(0.95, "Low")["best"] == "auto_route"
    assert decide(0.45, "Critical")["best"] != "auto_route"


def test_15_tokenizer_handles_case_and_punctuation():
    assert tokenize("Wi-Fi!!! NOT working...") == tokenize("wifi not working")
