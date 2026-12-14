// ===== DATEN: REGIONEN (33 Spielregionen; Nachbarschaften aus Natural Earth berechnet) =====
// gelaende: ebene|wald|stadt|engpass · industrie 1–6 · bevoelkerung 1–5 (vereinfachte Spielwerte)
// Spielwerte nach realen Größenordnungen vor 2022 (Einwohner, Regionalprodukt, Landschaft): pruefung/regionsdaten/QUELLEN.md
const REGION_IDS = ['kyjiw', 'tschernihiw', 'sumy', 'charkiw', 'luhansk', 'donezk', 'saporischschja', 'cherson', 'krim', 'mykolajiw', 'odessa', 'dnipro', 'poltawa', 'tscherkassy', 'kirowohrad', 'winnyzja', 'schytomyr', 'riwne', 'wolhynien', 'lwiw', 'transkarpatien', 'iwano_frankiwsk', 'ternopil', 'chmelnyzkyj', 'tscherniwzi', 'brjansk', 'kursk', 'belgorod', 'woronesch', 'rostow', 'krasnodar', 'brest', 'homel'];
const REGIONEN = {
  kyjiw: { id: 'kyjiw', name: 'Kyjiw', land: 'ua', nachbarn: ['homel', 'poltawa', 'schytomyr', 'tscherkassy', 'tschernihiw', 'winnyzja'], gelaende: 'stadt', industrie: 6, bevoelkerung: 5, hauptort: 'Kyjiw' },
  tschernihiw: { id: 'tschernihiw', name: 'Tschernihiw', land: 'ua', nachbarn: ['brjansk', 'homel', 'kyjiw', 'poltawa', 'sumy'], gelaende: 'wald', industrie: 2, bevoelkerung: 2, hauptort: 'Tschernihiw' },
  sumy: { id: 'sumy', name: 'Sumy', land: 'ua', nachbarn: ['belgorod', 'brjansk', 'charkiw', 'kursk', 'poltawa', 'tschernihiw'], gelaende: 'wald', industrie: 2, bevoelkerung: 2, hauptort: 'Sumy' },
  charkiw: { id: 'charkiw', name: 'Charkiw', land: 'ua', nachbarn: ['belgorod', 'dnipro', 'donezk', 'luhansk', 'poltawa', 'sumy'], gelaende: 'stadt', industrie: 5, bevoelkerung: 4, hauptort: 'Charkiw' },
  luhansk: { id: 'luhansk', name: 'Luhansk', land: 'ua', nachbarn: ['belgorod', 'charkiw', 'donezk', 'rostow', 'woronesch'], gelaende: 'ebene', industrie: 3, bevoelkerung: 3, hauptort: 'Luhansk' },
  donezk: { id: 'donezk', name: 'Donezk', land: 'ua', nachbarn: ['charkiw', 'dnipro', 'luhansk', 'rostow', 'saporischschja'], gelaende: 'stadt', industrie: 5, bevoelkerung: 5, hauptort: 'Donezk' },
  saporischschja: { id: 'saporischschja', name: 'Saporischschja', land: 'ua', nachbarn: ['cherson', 'dnipro', 'donezk'], gelaende: 'ebene', industrie: 4, bevoelkerung: 3, hauptort: 'Saporischschja' },
  cherson: { id: 'cherson', name: 'Cherson', land: 'ua', nachbarn: ['dnipro', 'krim', 'mykolajiw', 'saporischschja'], gelaende: 'ebene', industrie: 2, bevoelkerung: 2, hauptort: 'Cherson' },
  krim: { id: 'krim', name: 'Krim', land: 'ua', nachbarn: ['cherson', 'krasnodar'], gelaende: 'engpass', industrie: 3, bevoelkerung: 4, hauptort: 'Simferopol' },
  mykolajiw: { id: 'mykolajiw', name: 'Mykolajiw', land: 'ua', nachbarn: ['cherson', 'dnipro', 'kirowohrad', 'odessa'], gelaende: 'ebene', industrie: 3, bevoelkerung: 2, hauptort: 'Mykolajiw' },
  odessa: { id: 'odessa', name: 'Odessa', land: 'ua', nachbarn: ['kirowohrad', 'mykolajiw', 'winnyzja'], gelaende: 'stadt', industrie: 4, bevoelkerung: 4, hauptort: 'Odessa' },
  dnipro: { id: 'dnipro', name: 'Dnipro', land: 'ua', nachbarn: ['charkiw', 'cherson', 'donezk', 'kirowohrad', 'mykolajiw', 'poltawa', 'saporischschja'], gelaende: 'stadt', industrie: 5, bevoelkerung: 5, hauptort: 'Dnipro' },
  poltawa: { id: 'poltawa', name: 'Poltawa', land: 'ua', nachbarn: ['charkiw', 'dnipro', 'kirowohrad', 'kyjiw', 'sumy', 'tscherkassy', 'tschernihiw'], gelaende: 'ebene', industrie: 4, bevoelkerung: 2, hauptort: 'Poltawa' },
  tscherkassy: { id: 'tscherkassy', name: 'Tscherkassy', land: 'ua', nachbarn: ['kirowohrad', 'kyjiw', 'poltawa', 'winnyzja'], gelaende: 'ebene', industrie: 3, bevoelkerung: 2, hauptort: 'Tscherkassy' },
  kirowohrad: { id: 'kirowohrad', name: 'Kirowohrad', land: 'ua', nachbarn: ['dnipro', 'mykolajiw', 'odessa', 'poltawa', 'tscherkassy', 'winnyzja'], gelaende: 'ebene', industrie: 2, bevoelkerung: 1, hauptort: 'Kropywnyzkyj' },
  winnyzja: { id: 'winnyzja', name: 'Winnyzja', land: 'ua', nachbarn: ['chmelnyzkyj', 'kirowohrad', 'kyjiw', 'odessa', 'schytomyr', 'tscherkassy', 'tscherniwzi'], gelaende: 'ebene', industrie: 3, bevoelkerung: 3, hauptort: 'Winnyzja' },
  schytomyr: { id: 'schytomyr', name: 'Schytomyr', land: 'ua', nachbarn: ['chmelnyzkyj', 'homel', 'kyjiw', 'riwne', 'winnyzja'], gelaende: 'wald', industrie: 2, bevoelkerung: 2, hauptort: 'Schytomyr' },
  riwne: { id: 'riwne', name: 'Riwne', land: 'ua', nachbarn: ['brest', 'chmelnyzkyj', 'homel', 'lwiw', 'schytomyr', 'ternopil', 'wolhynien'], gelaende: 'wald', industrie: 2, bevoelkerung: 2, hauptort: 'Riwne' },
  wolhynien: { id: 'wolhynien', name: 'Wolhynien', land: 'ua', nachbarn: ['brest', 'lwiw', 'riwne'], gelaende: 'wald', industrie: 2, bevoelkerung: 2, hauptort: 'Luzk' },
  lwiw: { id: 'lwiw', name: 'Lwiw', land: 'ua', nachbarn: ['iwano_frankiwsk', 'riwne', 'ternopil', 'transkarpatien', 'wolhynien'], gelaende: 'stadt', industrie: 4, bevoelkerung: 4, hauptort: 'Lwiw' },
  transkarpatien: { id: 'transkarpatien', name: 'Transkarpatien', land: 'ua', nachbarn: ['iwano_frankiwsk', 'lwiw'], gelaende: 'wald', industrie: 1, bevoelkerung: 2, hauptort: 'Uschhorod' },
  iwano_frankiwsk: { id: 'iwano_frankiwsk', name: 'Iwano-Frankiwsk', land: 'ua', nachbarn: ['lwiw', 'ternopil', 'transkarpatien', 'tscherniwzi'], gelaende: 'wald', industrie: 2, bevoelkerung: 2, hauptort: 'Iwano-Frankiwsk' },
  ternopil: { id: 'ternopil', name: 'Ternopil', land: 'ua', nachbarn: ['chmelnyzkyj', 'iwano_frankiwsk', 'lwiw', 'riwne', 'tscherniwzi'], gelaende: 'ebene', industrie: 1, bevoelkerung: 2, hauptort: 'Ternopil' },
  chmelnyzkyj: { id: 'chmelnyzkyj', name: 'Chmelnyzkyj', land: 'ua', nachbarn: ['riwne', 'schytomyr', 'ternopil', 'tscherniwzi', 'winnyzja'], gelaende: 'ebene', industrie: 2, bevoelkerung: 2, hauptort: 'Chmelnyzkyj' },
  tscherniwzi: { id: 'tscherniwzi', name: 'Tscherniwzi', land: 'ua', nachbarn: ['chmelnyzkyj', 'iwano_frankiwsk', 'ternopil', 'winnyzja'], gelaende: 'wald', industrie: 1, bevoelkerung: 1, hauptort: 'Tscherniwzi' },
  brjansk: { id: 'brjansk', name: 'Brjansk', land: 'ru', nachbarn: ['homel', 'kursk', 'sumy', 'tschernihiw'], gelaende: 'wald', industrie: 2, bevoelkerung: 2, hauptort: 'Brjansk' },
  kursk: { id: 'kursk', name: 'Kursk', land: 'ru', nachbarn: ['belgorod', 'brjansk', 'sumy', 'woronesch'], gelaende: 'ebene', industrie: 3, bevoelkerung: 2, hauptort: 'Kursk' },
  belgorod: { id: 'belgorod', name: 'Belgorod', land: 'ru', nachbarn: ['charkiw', 'kursk', 'luhansk', 'sumy', 'woronesch'], gelaende: 'ebene', industrie: 4, bevoelkerung: 3, hauptort: 'Belgorod' },
  woronesch: { id: 'woronesch', name: 'Woronesch', land: 'ru', nachbarn: ['belgorod', 'kursk', 'luhansk', 'rostow'], gelaende: 'ebene', industrie: 4, bevoelkerung: 4, hauptort: 'Woronesch' },
  rostow: { id: 'rostow', name: 'Rostow', land: 'ru', nachbarn: ['donezk', 'krasnodar', 'luhansk', 'woronesch'], gelaende: 'stadt', industrie: 5, bevoelkerung: 5, hauptort: 'Rostow am Don' },
  krasnodar: { id: 'krasnodar', name: 'Krasnodar', land: 'ru', nachbarn: ['rostow', 'krim'], gelaende: 'ebene', industrie: 5, bevoelkerung: 5, hauptort: 'Krasnodar' },
  brest: { id: 'brest', name: 'Brest', land: 'by', nachbarn: ['homel', 'riwne', 'wolhynien'], gelaende: 'wald', industrie: 2, bevoelkerung: 2, hauptort: 'Brest' },
  homel: { id: 'homel', name: 'Homel', land: 'by', nachbarn: ['brest', 'brjansk', 'kyjiw', 'riwne', 'schytomyr', 'tschernihiw'], gelaende: 'wald', industrie: 3, bevoelkerung: 2, hauptort: 'Homel' }
};

// Regionsname mit Präposition bzw. Artikel für Sätze („auf der Krim“, „in Charkiw“).
// fall: 'nom' (die Krim), 'in' (auf der Krim), 'auf'/'nach' (auf die Krim), 'aus' (von der Krim), 'von' (von der Krim)
const REGION_SATZ = {
  krim: { nom: 'die Krim', in: 'auf der Krim', auf: 'auf die Krim', nach: 'auf die Krim', aus: 'von der Krim', von: 'von der Krim' }
};
function regionOrt(id, fall) {
  const f = typeof fall === 'string' ? fall : 'nom';
  if (Object.prototype.hasOwnProperty.call(REGION_SATZ, id) && REGION_SATZ[id][f]) return REGION_SATZ[id][f];
  const name = Object.prototype.hasOwnProperty.call(REGIONEN, id) ? REGIONEN[id].name : String(id);
  return f === 'nom' ? name : f + ' ' + name;
}
