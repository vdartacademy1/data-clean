@echo off
echo Starting AI Data Analyzer Backend...
cd /d "%~dp0"

if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)

call venv\Scripts\activate

echo Installing dependencies...
pip install -r requirements.txt --quiet

echo Starting server...
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
