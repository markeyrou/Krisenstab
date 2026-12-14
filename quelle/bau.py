#!/usr/bin/env python3
"""Baut aus den Teil-Dateien die eine HTML-Datei spiel.html im Ordner quelle. Fehlende Teile werden übersprungen und gemeldet."""
import glob, os, re, sys

import os as _os
B = _os.path.dirname(_os.path.abspath(__file__))
T = f'{B}/teile'
DATEN = ['daten-regeln.js', 'daten-regionen.js', 'daten-szenarien.js', 'SZENARIO*', 'daten-ereignisse.js', 'daten-texte.js', 'daten-forschung.js', 'daten-geheimdienst.js', 'daten-westhilfe.js', 'daten-gegner.js', 'daten-chronik.js', 'daten-kampagne.js', 'ausbau.js', 'daten-geo.js', 'daten-geo-details.js', 'symbole.js']
LOGIK = ['kern.js', 'tutorial.js', 'gefecht.js', 'befehle.js', 'wirtschaft.js', 'diplomatie.js', 'ki.js', 'ereignisse.js', 'wertung.js', 'speicher.js', 'berater.js', 'forschung.js', 'geheimdienst.js', 'westhilfe.js', 'gegner.js', 'kampagne.js', 'pruefstand.js', 'ton.js']
UI_ZUERST = ['ui-kern.js', 'ui-karte.js', 'ui-einheiten.js']
CSS_ZUERST = ['stil-basis.css', 'ui-kern.css']


def lies(pfad):
    return open(pfad, encoding='utf-8').read().strip('\n')


def main():
    js, fehlt = [], []
    for n in DATEN + LOGIK:
        if n == 'SZENARIO*':
            js += sorted(glob.glob(f'{T}/szenario-*.js'))
        elif os.path.exists(f'{T}/{n}'):
            js.append(f'{T}/{n}')
        else:
            fehlt.append(n)
    ui = [f'{T}/{n}' for n in UI_ZUERST if os.path.exists(f'{T}/{n}')]
    ui += [f for f in sorted(glob.glob(f'{T}/ui-*.js')) if f not in ui]
    nur, ziel = None, f'{B}/spiel.html'
    if '--ui' in sys.argv:
        nur = set(x.strip() for x in sys.argv[sys.argv.index('--ui') + 1].split(',')) | {'ui-kern'}
        ui = [f for f in ui if os.path.basename(f)[:-3] in nur]
    if '--aus' in sys.argv:
        ziel = sys.argv[sys.argv.index('--aus') + 1]
    js += ui
    for n in ['start.js']:
        if os.path.exists(f'{T}/{n}'):
            js.append(f'{T}/{n}')
        else:
            fehlt.append(n)
    css = [f'{T}/{n}' for n in CSS_ZUERST if os.path.exists(f'{T}/{n}')]
    css += [f for f in sorted(glob.glob(f'{T}/ui-*.css')) if f not in css]
    if nur is not None:
        css = [f for f in css if os.path.basename(f) == 'stil-basis.css' or os.path.basename(f)[:-4] in nur]
    css_text = '\n\n'.join(f'/* ---------- {os.path.basename(f)} ---------- */\n{lies(f)}' for f in css)
    js_text = '\n\n'.join(f'// ==================== {os.path.basename(f)} ====================\n{lies(f)}' for f in js)
    koerper = lies(f'{T}/geruest.html')
    warn = []
    for verboten in ['Math.random', 'alert(', 'confirm(', 'prompt(', 'TODO', 'window.open', 'console.warn', 'console.error']:
        for f in js:
            if verboten in lies(f):
                warn.append(f'{verboten} in {os.path.basename(f)}')
    for f in js + css:
        for u in re.findall(r'https?://[^\s"\')]+', lies(f)):
            if 'www.w3.org' not in u:
                warn.append(f'URL {u} in {os.path.basename(f)}')
    if '</script' in js_text.lower():
        warn.append('</script im JS')
    html = f'''<!DOCTYPE html>
<html lang="de" data-schrift="mittel">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Krisenstab Europa</title>
<meta name="claude:search" content="Krisenstab Europa ist ein rundenbasiertes Strategiespiel im Browser mit echten Ländern. Man verteidigt die Ukraine auf einer Europakarte mit 33 Regionen, verschiebt Truppen, greift an, baut die Wirtschaft aus und bittet Partner um Hilfe. Dunkle Strategiekarte mit großen Knöpfen und großer Schrift. Auch: Kriegsspiel, Grand Strategy, Hearts-of-Iron-artig, Geopolitik-Simulation.">
<style>
{css_text}
</style>
</head>
<body>
{koerper}
<script>
'use strict';
{js_text}
</script>
</body>
</html>
'''
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    open(ziel, 'w', encoding='utf-8').write(html)
    print(f'{os.path.basename(ziel)}: {len(html.splitlines())} Zeilen, {len(html.encode("utf-8")) // 1024} KB, {len(js)} JS-Teile, {len(css)} CSS-Teile')
    if fehlt:
        print('Fehlt noch: ' + ', '.join(fehlt))
    if warn:
        print('WARNUNGEN: ' + ' | '.join(sorted(set(warn))))


if __name__ == '__main__':
    main()
