@echo off
rem Starts Smart IT Help Desk on Windows. Needs Python 3, Java and Maven (see README.md).
cd /d "%~dp0"
if not exist .venv (
  py -3 -m venv .venv 2>nul || python -m venv .venv
)
call .venv\Scripts\activate.bat
python -m pip install -q -r requirements.txt
cd backend
echo Open http://127.0.0.1:5000
python app.py
pause
