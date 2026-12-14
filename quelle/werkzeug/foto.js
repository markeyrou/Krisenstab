// Bildschirmfoto einer lokalen HTML-Datei + Ausgabe aller Konsolenmeldungen/Fehler.
// Aufruf: node foto.js <datei.html> <ausgabe.png> [breite=1280] [hoehe=800] [js-ausdruck-vor-dem-foto]
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
(async () => {
  const [datei, aus, b = '1280', h = '800', skript] = process.argv.slice(2);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const seite = await browser.newPage({ viewport: { width: +b, height: +h } });
  const meldungen = [];
  seite.on('console', m => meldungen.push('[' + m.type() + '] ' + m.text()));
  seite.on('pageerror', e => meldungen.push('[FEHLER] ' + e.message));
  await seite.goto('file://' + path.resolve(datei));
  if (skript) { try { await seite.evaluate(skript); } catch (e) { meldungen.push('[SKRIPT-FEHLER] ' + e.message); } }
  await seite.waitForTimeout(400);
  await seite.screenshot({ path: aus, fullPage: false });
  const breiteDoc = await seite.evaluate(() => document.documentElement.scrollWidth);
  console.log('Foto: ' + aus + ' (' + b + 'x' + h + '), Dokumentbreite ' + breiteDoc + 'px');
  console.log(meldungen.length ? meldungen.join('\n') : 'Keine Konsolenmeldungen.');
  await browser.close();
})();
