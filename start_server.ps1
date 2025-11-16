$Base = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $Base

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
  Write-Error "Python not found. Install Python and add it to PATH."
  exit 1
}

Write-Output "Installing Python dependencies (if missing)..."
python -m pip install --user flask flask-cors requests google-auth google-auth-httplib2 google-auth-oauthlib 2>$null

Write-Output "Starting server (serve_questions.py)..."
Start-Process -NoNewWindow -FilePath python -ArgumentList "serve_questions.py"
