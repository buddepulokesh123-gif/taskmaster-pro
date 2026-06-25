@echo off
REM Quick start script for TaskMaster Pro (Windows)
cd /d "%~dp0"

REM Add cached Maven wrapper path to PATH environment variable
set "PATH=%USERPROFILE%\.m2\wrapper\dists\apache-maven-3.9.5-bin\32db9c34\apache-maven-3.9.5\bin;%PATH%"

echo Building TaskMaster Pro...
call mvn clean package -DskipTests
IF %ERRORLEVEL% NEQ 0 GOTO :error

echo.
echo Starting TaskMaster Pro on http://localhost:8080 ...
java -jar target\taskmaster-pro.jar
GOTO :end

:error
echo Build failed. See errors above.
pause
exit /b 1

:end
