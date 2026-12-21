// Prüft ohne Browser, dass aus den eingebauten Beispielen vollständige, sinnvolle Schreibpläne entstehen. Aufruf: node plan-test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const lies=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8').replace(/^'use strict';/,'');
const web='../../web/',code=['griffelform.js','atf/zeichenliste.js','atf/atf.js','atf/beispiele.js','haustiere/belege.js'].map(f=>web+f).concat('keile.js','plan.js').map(lies).join('\n');
const {Atf,TafelPlan,Griffel,Keildaten,atfBeispiele}=vm.runInThisContext(code+';({Atf,TafelPlan,Griffel,Keildaten,atfBeispiele})');
const zeilen=t=>Atf.liesATF(t)[0].teile.filter(z=>z.art==='zeile');
assert.equal(Object.keys(Keildaten.na.z).length,466);
for(const [c,d] of Object.entries(Keildaten.na.z))assert.ok(d[0]>=95&&d.length>=7,c+' ist nur zu '+d[0]+' % durch Keile erklärt');
const brief=TafelPlan.planen(zeilen(atfBeispiele.brief),'na'),tiere=TafelPlan.planen(zeilen(atfBeispiele.haustiere),'foto');
assert.deepEqual(brief.fehlend,[]);assert.deepEqual(tiere.fehlend,[]);
assert.ok(TafelPlan.nurFoto(zeilen(atfBeispiele.haustiere)));
for(const p of [brief,tiere])for(const k of p.keile){
  assert.ok(k.x>0&&k.x<p.breite&&k.y>0&&k.y<p.hoehe);assert.ok(k.tiefe>=.1&&k.tiefe<.75&&k.winkel>=Griffel.bereich[0]&&k.winkel<=50);
}
// Der Griffelumriss trifft Spitze und Kopfbreite des Vorlagenkeils: senkrechter Keil von DIŠ.
const dis=TafelPlan.planen(zeilen('1. disz'),'na'),k=dis.keile[0],[a,b,s]=Griffel.umriss(TafelPlan.aktion(k)[0],k.winkel);
assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1])-1)<.02);assert.ok(Math.abs((a[1]+b[1])/2-s[1]-3)<.02);
assert.equal(TafelPlan.planen(zeilen('1. ina'),'na').keile.length,1);
// Altbabylonisch: Sprache wählt die Zeichenform, und bekannte Zeichen haben die richtige Zahl Keile.
const muster=Atf.liesATF(atfBeispiele.muster)[0],ob=TafelPlan.planen(zeilen(atfBeispiele.muster),TafelPlan.stilFuer(muster.sprache,zeilen(atfBeispiele.muster)));
assert.deepEqual(ob.fehlend,[]);
for(const [c,n] of Object.entries({'𒁹':1,'𒀀':3,'𒀭':4,'𒌋':1,'𒇻':6,'𒁀':4,'𒈬':7,'𒋾':5,'𒄿':5,'𒆠':8,'𒂵':13,'𒁕':11,'𒈾':9,'𒅗':11,'𒊕':7,'𒋻':3,'𒀜':9,'𒃻':4,'𒐕':1,'𒐞':2}))assert.equal(TafelPlan.form(c,'ob').keile.length,n,c);
console.log('Plan: in Ordnung ('+brief.keile.length+' und '+tiere.keile.length+' Keile).');
