#!/usr/bin/env bash
# Quick start script for TaskMaster Pro (macOS / Linux)
set -e
cd "$(dirname "$0")"

echo "Building TaskMaster Pro..."
mvn clean package -DskipTests

echo ""
echo "Starting TaskMaster Pro on http://localhost:8080 ..."
java -jar target/taskmaster-pro.jar
