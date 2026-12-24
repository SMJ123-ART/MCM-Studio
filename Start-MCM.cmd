@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$names = 'OPENAI_API_KEY','ANTHROPIC_API_KEY','GEMINI_API_KEY','DEEPSEEK_API_KEY'; foreach ($name in $names) { if (-not [Console]::IsInputRedirected -and -not [Environment]::GetEnvironmentVariable($name)) { $secret = Read-Host ($name + ' (Enter for demo)') -AsSecureString; if (!$secret.Length) { break }; [Environment]::SetEnvironmentVariable($name,[System.Net.NetworkCredential]::new('', $secret).Password,'Process') } }; py -X utf8 -m tribody --data-dir ./data serve --host 127.0.0.1 --port 8876"
if errorlevel 1 pause
