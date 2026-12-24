#!/bin/zsh
PORT=8781
PID=$(lsof -tiTCP:$PORT -sTCP:LISTEN)
if [[ -n "$PID" ]]; then kill $PID; echo "Stopped Krampusnacht server on port $PORT."; else echo "No Krampusnacht server found on port $PORT."; fi
read -k 1 "?Press any key to close this window..."
