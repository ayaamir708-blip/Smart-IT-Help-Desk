#!/usr/bin/env bash
# Starts Smart IT Help Desk on macOS or Linux. Needs Python 3, Java and Maven (see README.md).
set -e
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
. .venv/bin/activate
python -m pip install -q -r requirements.txt
cd backend
echo "Open http://127.0.0.1:5000"
python app.py
