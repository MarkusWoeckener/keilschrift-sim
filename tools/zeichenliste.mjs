// Erzeugt web/atf/zeichenliste.js aus der Oracc Sign List (OSL). Die OSL steht unter CC0
// (gemeinfrei), siehe https://github.com/oracc/osl. Aufruf:
//   node tools/zeichenliste.mjs [osl.asl]
// Ohne Pfad wird osl.asl aus dem Repository oracc/osl geladen.
// Übernommen werden nur Zeichenname, Unicode-Zeichen und Lesungen, keine Anmerkungen oder Literatur.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const quelle='https://raw.githubusercontent.com/oracc/osl/master/00lib/osl.asl';
const unten='₀₁₂₃₄₅₆₇₈₉';
// Gleiche Schreibweise wie Atf.schluessel in web/atf/atf.js: ASCII-ATF, Indizes als Ziffern.
export const schluessel=t=>t.toLowerCase().replace(/[₀-₉]/g,c=>unten.indexOf(c))
  .replace(/š/g,'sz').replace(/ṣ/g,'s,').replace(/ṭ/g,'t,').replace(/ḫ/g,'h').replace(/ŋ/g,'j');
// Nur echte Keilschrift aus Unicode (U+12000–U+1254F). Zeichen mit Lücken (X) oder privaten Codepunkten fehlen.
const nurKeil=t=>t&&[...t].every(c=>{const p=c.codePointAt(0);return p>=0x12000&&p<=0x1254F;});

export function zeichenliste(asl){
  const z=[],lesung=new Map();
  let eintrag=null,inForm=false,zeichen=null;
  function abschliessen(){
    if(!eintrag)return;
    if(nurKeil(eintrag.uni)){
      const i=z.push([eintrag.name,eintrag.uni])-1;
      for(const v of eintrag.lesungen)if(!lesung.has(v))lesung.set(v,i);
    }
    eintrag=null;
  }
  for(const roh of asl.split(/\r?\n/)){
    const m=roh.match(/^@(\S+)\s*(.*)$/);if(!m)continue;
    const [,feld,wert]=m;
    // @form+ ist ebenfalls eine eigene Form. Ohne sie überschriebe deren Zeichen das Hauptzeichen (AŠ, |IGI.DIB|).
    if(feld==='sign'||feld==='form'||feld==='form+'){
      abschliessen();
      if(feld==='sign'){zeichen=wert.trim();inForm=false;}else inForm=true;
      eintrag={name:wert.trim(),uni:'',lesungen:[]};
    }else if(feld==='sign-'||feld==='form-'){abschliessen();}
    else if(feld==='@'&&inForm){abschliessen();inForm=false;}
    else if(feld==='end'){abschliessen();zeichen=null;}
    else if(eintrag&&feld==='ucun')eintrag.uni=wert.trim();
    else if(eintrag&&feld==='v'){
      // %akk lu → lu; Fragezeichen (unsicher) weg; x-Lesungen sind mehrdeutig und brauchen in ATF ein (ZEICHEN).
      const v=wert.trim().replace(/^%\S+\s+/,'').replace(/\?$/,'');
      if(v&&!/ₓ|\s/.test(v))eintrag.lesungen.push(schluessel(v));
    }
  }
  abschliessen();
  return {z,v:[...lesung].map(([k,i])=>k+' '+i).join('|')};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const datei=process.argv[2];
  const asl=datei?fs.readFileSync(datei,'utf8'):await (await fetch(quelle)).text();
  const liste=zeichenliste(asl);
  const ziel=path.join(repo,'web','atf','zeichenliste.js');
  fs.writeFileSync(ziel,"'use strict';\n// Erzeugt mit tools/zeichenliste.mjs aus der Oracc Sign List (OSL), CC0 (gemeinfrei):\n"+
    '// '+quelle+'\n// z: [Zeichenname, Unicode]; v: "Lesung Index|…" (Lesungen in ASCII-ATF, Index in z).\n'+
    'const Zeichenliste='+JSON.stringify(liste)+';\n');
  console.log('Zeichenliste geschrieben: '+liste.z.length+' Zeichen, '+liste.v.split('|').length+' Lesungen, '+(fs.statSync(ziel).size/1e3).toFixed(0)+' kB');
}
