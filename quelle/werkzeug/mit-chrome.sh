#!/bin/bash
# Lässt höchstens 2 Chrome-Läufe gleichzeitig zu (2 CPU-Kerne). Aufruf: mit-chrome.sh <befehl...>
SLOT=$(( $$ % 2 ))
exec flock -w 900 /tmp/krisenstab-chrome-$SLOT.lock "$@"
