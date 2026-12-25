'use strict';
// Tafel als Datei: Verlauf, Größe, Vorlage (bei ATF samt Text) und der fertig gerechnete Stand.
// Der Verlauf ist die Wahrheit. Der Stand erspart auf einem anderen Computer das Neurechnen und gilt nur, wenn
// seine Kennung zum Verlauf passt (web/tafelrechner.js).
const TafelDatei=(()=>{
  const format='keilschrift-tafel',fassung=1,vorlagen=['haustiere','n5147','atf'];
  async function strom(bytes,wandler){
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(wandler)).arrayBuffer());
  }
  async function packen(feld){
    const bytes=await strom(new Uint8Array(feld.buffer,feld.byteOffset,feld.byteLength),new CompressionStream('gzip'));
    let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(text);
  }
  async function auspacken(text){
    const bin=atob(text),bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    return new Int16Array((await strom(bytes,new DecompressionStream('gzip'))).buffer);
  }
  async function schreiben({vorlage,atf,journal,stand}){
    const daten={format,fassung,vorlage,gesichert:new Date().toISOString(),...(atf?{atf}:{}),journal};
    if(stand)daten.stand={kennung:stand.kennung,feld:await packen(stand.feld)};
    return JSON.stringify(daten);
  }
  // Wirft mit einer Meldung für die Statuszeile. pruefen(journal) prüft den Schreibverlauf.
  async function lesen(text,pruefen){
    let d;
    try{d=JSON.parse(text);}catch{throw Error('Das ist keine Tafeldatei.');}
    if(!d||d.format!==format)throw Error('Das ist keine Tafeldatei.');
    if(!(d.fassung<=fassung))throw Error('Diese Tafel stammt aus einer neueren Version der App.');
    if(!vorlagen.includes(d.vorlage)||d.vorlage==='atf'&&typeof d.atf?.text!=='string'||!pruefen(d.journal))throw Error('Die Tafeldatei ist beschädigt.');
    let stand=null;
    // Ein unlesbarer Stand schadet nicht: Dann rechnet die App die Tafel aus dem Verlauf.
    if(d.stand)try{stand={kennung:d.stand.kennung,feld:await auspacken(d.stand.feld)};}catch{}
    return {vorlage:d.vorlage,atf:d.atf,journal:d.journal,stand};
  }
  return {schreiben,lesen};
})();
