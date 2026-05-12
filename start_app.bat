@echo off
cd /d "%~dp0"
start "Moje Finance server" /min .venv\Scripts\python.exe -m flask --app app run --host 127.0.0.1 --port 5000
timeout /t 3 /nobreak > nul
start "" http://127.0.0.1:5000
exit
