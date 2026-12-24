@echo off
@REM Licensed to the Apache Software Foundation (ASF) under one
@REM or more contributor license agreements.

SETLOCAL
if exist "%USERPROFILE%\.jdks\jdk-21.0.13.1+2\bin\java.exe" (
    set "JAVA_HOME=%USERPROFILE%\.jdks\jdk-21.0.13.1+2"
    set "PATH=%JAVA_HOME%\bin;%PATH%"
)
set "MAVEN_PROJECTBASEDIR=%~dp0"
set "WRAPPER_PROPERTIES=%MAVEN_PROJECTBASEDIR%.mvn\wrapper\maven-wrapper.properties"

for /f "tokens=1,2 delims==" %%A in ('findstr /b "distributionUrl=" "%WRAPPER_PROPERTIES%"') do set "DISTRIBUTION_URL=%%B"

set "WRAPPER_HOME=%USERPROFILE%\.m2\wrapper\dists\apache-maven-3.9.9-bin"
set "MAVEN_HOME=%WRAPPER_HOME%\apache-maven-3.9.9"
set "MAVEN_ZIP=%WRAPPER_HOME%\apache-maven-3.9.9-bin.zip"

if not exist "%MAVEN_HOME%\bin\mvn.cmd" (
    echo Downloading Apache Maven 3.9.9 via Maven Wrapper...
    if not exist "%WRAPPER_HOME%" mkdir "%WRAPPER_HOME%"
    curl.exe --ssl-no-revoke --retry 3 -fL -o "%MAVEN_ZIP%" "%DISTRIBUTION_URL%"
    if errorlevel 1 exit /b 1
    tar -xf "%MAVEN_ZIP%" -C "%WRAPPER_HOME%"
    if errorlevel 1 exit /b 1
    del "%MAVEN_ZIP%"
)

call "%MAVEN_HOME%\bin\mvn.cmd" %*
exit /b %ERRORLEVEL%
