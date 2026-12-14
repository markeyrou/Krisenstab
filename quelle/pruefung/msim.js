const K=require(require('path').join(__dirname, '../werkzeug/lade.js')).lade();
const n=+(process.argv[2]||60), sz=process.argv[3]||'invasion2022';
for(const sw of ['leicht','normal','schwer']){const r=K.simuliere(n,sw,sz);console.log(sw.padEnd(7),'Siege',r.siege+'/'+r.partien,'Regionen Ø',r.regionenSchnitt,'Runden Ø',r.rundenSchnitt,'Stufen',JSON.stringify(r.stufen),'Verstöße',(r.verstoesse||[]).length);}
