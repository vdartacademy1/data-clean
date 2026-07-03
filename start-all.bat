@echo off
echo ============================================
echo   AI Data Analyzer - Starting All Services
echo ============================================

start "Backend" cmd /k "cd backend && start.bat"
timeout /t 5 /nobreak >nul
start "Frontend" cmd /k "cd frontend && start.bat"

echo.
echo Backend:  http://localhost:8000
echo API Docs: http://localhost:8000/docs
echo Frontend: http://localhost:5173
echo.
echo Press any key to exit this window (services keep running)
pause >nul
