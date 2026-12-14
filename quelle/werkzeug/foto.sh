#!/bin/bash
# Bildschirmfoto + Konsolenmeldungen. Aufruf: foto.sh <seite.html> <bild.png> [breite] [hoehe] ["js vor dem Foto"]
$(cd "$(dirname "$0")/.." && pwd)/werkzeug/mit-chrome.sh node $(cd "$(dirname "$0")/.." && pwd)/werkzeug/foto.js "$@" 2>&1 | grep -Ev 'agent-proxy|accounts.google|If a host|Allowed domains|Use the Read'
