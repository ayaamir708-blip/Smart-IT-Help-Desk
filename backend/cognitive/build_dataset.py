"""Builds data/tickets_dataset.csv: hand-written phrase pools combined with a fixed seed.

The pools are written by us (not scraped), so the dataset is synthetic but realistic.
Some phrases are deliberately shared between categories (login, upload, install) so
the problem is not trivially separable.
"""
import csv
import random
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "tickets_dataset.csv"

POOLS = {
    "Network": {
        "subj": ["the wifi", "my internet", "the campus network", "the wireless connection", "the hostel wifi",
                 "the library wifi", "my connection", "the router", "the lan cable connection", "eduroam"],
        "prob": ["keeps disconnecting", "is very slow", "is not working at all", "drops every few minutes",
                 "shows no internet access", "cannot connect", "has high ping and lag", "shows limited connectivity",
                 "does not show any available networks", "fails to get an ip address", "keeps buffering videos",
                 "is down since morning"],
        "ctx": ["in the lab", "in my dorm", "since yesterday", "during the online exam", "on my phone and laptop",
                "in the lecture hall", "after the update", "when many students are online", ""],
        "free": ["dns server not responding error", "ethernet cable plugged but no network", "router lights are blinking red",
                 "cannot reach any website but wifi is connected", "vpn will not connect from home",
                 "download speed is extremely low", "network adapter missing from settings"],
    },
    "Hardware": {
        "subj": ["my laptop", "the keyboard", "the screen", "the printer", "my mouse", "the battery",
                 "the charger", "the projector", "the monitor", "my computer", "the usb port", "the webcam"],
        "prob": ["will not turn on", "is overheating and the fan is loud", "has a cracked display",
                 "does not charge", "makes a strange clicking noise", "freezes and shuts down randomly",
                 "is not detected by the computer", "has dead keys", "flickers and shows lines", "smells like burning",
                 "has no sound from the speakers", "stopped responding to touch"],
        "ctx": ["in the lab", "after i dropped it", "since this morning", "when i plug it in", "in the classroom",
                "after a power cut", "since last week", ""],
        "free": ["blue screen and the pc restarts by itself", "hard disk is making grinding sounds",
                 "the laptop battery drains in twenty minutes", "printer shows paper jam but there is none",
                 "external hard drive not recognized", "black screen but the power light is on"],
    },
    "Software": {
        "subj": ["microsoft office", "the application", "matlab", "my browser", "the antivirus", "visual studio",
                 "the pdf reader", "the operating system", "python", "the video editor", "zoom", "the installer"],
        "prob": ["crashes when i open it", "will not install", "shows an error message on startup",
                 "is not responding", "needs a license key", "freezes while saving", "fails to update",
                 "shows a missing dll error", "runs extremely slowly", "keeps closing by itself",
                 "says the trial has expired", "is not compatible with my version of windows"],
        "ctx": ["after the latest update", "on my laptop", "since yesterday", "when i try to export", "every time",
                "after reinstalling", ""],
        "free": ["need help to install a program for my course", "error code 0x80070005 during installation",
                 "windows update stuck at thirty percent", "software license expired and asks for activation",
                 "the program freezes whenever i open a large file", "cannot uninstall an old version"],
    },
    "Account": {
        "subj": ["my password", "my university account", "my email", "my student login", "my account",
                 "the two factor code", "my username", "my microsoft account", "the single sign on"],
        "prob": ["does not work anymore", "was locked after many attempts", "needs to be reset", "has expired",
                 "is not accepted", "was hacked and changed", "cannot be recovered", "shows invalid credentials",
                 "does not receive the verification code", "says the account is disabled", "was forgotten",
                 "is suspended"],
        "ctx": ["since this morning", "after the semester started", "when i try to sign in", "on every device",
                "after changing my phone", "today", ""],
        "free": ["i forgot my password and cannot sign in", "login says wrong username or password",
                 "need a password reset link", "my email inbox is full and blocked",
                 "i did not get the otp message on my phone", "account permissions are missing for my group"],
    },
    "University Platform": {
        "subj": ["the student portal", "the moodle course page", "the assignment submission page",
                 "the online exam system", "the grades page", "the course registration", "the lms",
                 "the e-learning platform", "the timetable page", "the attendance system"],
        "prob": ["will not load", "shows an error when i submit", "does not accept my uploaded file",
                 "is missing my course", "shows the wrong grade", "timed out during the quiz",
                 "does not let me register for the course", "is down before the deadline",
                 "shows a blank page", "does not show the new lecture", "lost my submitted answers",
                 "displays the wrong schedule"],
        "ctx": ["before the deadline", "during the midterm", "since yesterday", "after enrollment", "today",
                "for the whole class", ""],
        "free": ["cannot upload my assignment pdf to the portal", "the quiz closed while i was answering",
                 "course is not visible on moodle", "submission button is disabled",
                 "my grade has not been published yet", "cannot enroll in the elective course"],
    },
}

# Phrases that mix categories on purpose (label = the category that has to fix the root cause).
HARD = [
    ("cannot log in to the wifi with my university account", "Network"),
    ("wifi asks for my password again and again", "Network"),
    ("portal login works but the page is extremely slow", "University Platform"),
    ("software license server unreachable from the campus network", "Network"),
    ("laptop keeps asking to update windows and then crashes", "Software"),
    ("cannot sign in to the portal says account locked", "Account"),
    ("my laptop screen is black and the wifi icon disappeared", "Hardware"),
    ("upload fails with network error on the assignment page", "University Platform"),
    ("application asks me to sign in again every minute", "Account"),
    ("printer driver installation fails", "Software"),
    ("usb wifi adapter is not detected", "Hardware"),
    ("moodle says my password expired", "Account"),
]


def build(seed: int = 7, per_class: int = 60):
    rng = random.Random(seed)
    rows, seen = [], set()
    for label, p in POOLS.items():
        n = 0
        while n < per_class:
            if rng.random() < 0.25:
                text = rng.choice(p["free"])
                if rng.random() < 0.5:
                    text += " " + rng.choice(p["ctx"])
            else:
                text = f'{rng.choice(p["subj"])} {rng.choice(p["prob"])} {rng.choice(p["ctx"])}'
            text = " ".join(text.split())
            if text in seen:
                continue
            seen.add(text)
            rows.append((text, label))
            n += 1
    for text, label in HARD:
        rows.append((text, label))
    rng.shuffle(rows)
    return rows


if __name__ == "__main__":
    rows = build()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["text", "label"])
        w.writerows(rows)
    print(len(rows), "rows ->", OUT)
