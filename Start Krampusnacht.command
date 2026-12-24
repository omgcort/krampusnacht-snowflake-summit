#!/bin/zsh
cd "$(dirname "$0")"
PORT=8781
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $PORT is already in use. Stop the existing Krampusnacht server first (Control-C in its Terminal window)."
  read -k 1 "?Press any key to close this window..."
  exit 1
fi
echo "Starting Krampusnacht 0.9.23 at http://127.0.0.1:$PORT/"
python3 -m http.server "$PORT" --bind 127.0.0.1 &
SERVER_PID=$!
sleep 1
open "http://127.0.0.1:$PORT/"
echo "Keep this Terminal window open while playing. Press Control-C to stop the local server."
wait "$SERVER_PID"
