@echo off
start "" http://localhost:8541
python "%~dp0serve.py"
pause
