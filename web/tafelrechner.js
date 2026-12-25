'use strict';
// Tafelstand aus dem Schreibverlauf (#34).
//
// Eine Aktion ist [key, cx, cy, winkel, modell]. aufloesen() bildet ältere Verläufe auf den heutigen Griffel ab
// (frühere Griffelkennungen, ohne Winkel, Stempelmodell, siehe web/abdruck.js). Mit „Tafel leeren“ (null) beginnt
// ein neuer Abschnitt auf leerer Tafel. Ein Abschnitt hängt von der Reihenfolge seiner Abdrücke ab. Ihr Stand ist ein Int16-Feld in unit
// (0,0001 mm). Jedes Modell rechnet auf einer Float32-Kopie in mm, danach wird auf dieses Raster gerundet.
// So ergeben Zwischenstände, gespeicherte Stände und ein Neuaufbau aus dem Verlauf dieselbe Tafel,
// solange das Modell wiederholbar rechnet (Höhenfeld ja, WebGPU nicht bitgenau).
//
// Zwischenstände: Nach jedem abstand-ten Abdruck eines Abschnitts und am Ziel wird der Stand im Speicher
// gehalten, gekennzeichnet durch eine Prüfsumme des Abschnitts bis dorthin (Kennung). Rückgängig rechnet
// vom nächsten bekannten Stand aus nach, also höchstens abstand − 1 Abdrücke. Asynchrone Modelle (MPM)
// merken sich jeden Stand, weil Nachrechnen teuer ist.
// Gespeicherte Stände: Der Stand am Cursor und die Zwischenstände des Verlaufs gehen zusätzlich an speicher
// (IndexedDB, siehe tafelstaende in tafelspeicher.js). Beim ersten Öffnen einer Tafel werden sie geladen;
// passt eine Kennung, wird nicht gerechnet. Der Verlauf im localStorage bleibt die Wahrheit.
//
// Einzelne Keile ändern: ['weg', n] löscht den n-ten Eintrag seines Abschnitts, ['verschoben', n, cx, cy] setzt ihn an
// eine andere Stelle. n zählt ab 0 ab dem Anfang des Abschnitts. Die Änderung ist selbst ein Eintrag im Verlauf, also
// gilt Rückgängig auch für sie. wirksameKeile() macht aus einem Abschnitt die Liste der sichtbaren Keile in ihrer
// Reihenfolge: [{aktion, index}], index = Stelle im Abschnitt.
function wirksameKeile(abschnitt){
  const nach=new Map();
  abschnitt.forEach((a,i)=>{
    if(a[0]==='weg')nach.delete(a[1]);
    else if(a[0]==='verschoben'){const alt=nach.get(a[1]);if(alt)nach.set(a[1],[alt[0],a[2],a[3],...alt.slice(3)]);}
    else nach.set(i,a);
  });
  return [...nach].map(([index,aktion])=>({index,aktion}));
}
const istAenderung=a=>a!==null&&(a[0]==='weg'||a[0]==='verschoben');
function tafelRechner({nx,ny,unit,modelle,ersatz,aufloesen,speicher=null,abstand=10,merken=40,behalten=16,
  beiAnzeige=()=>{},beiBild=()=>{},beiFortschritt=()=>{},beiRueckfall=()=>false}){
  const n=nx*ny,fields=new Int16Array(n),feld=new Float32Array(n);
  const anfang='tafel-v1-'+nx+'x'+ny;
  const cache=new Map(),geladen=new Map(),gespeichert=new Map();
  let geschuetzt=new Set(),aktuell=anfang,angezeigt=null,ziel=null,aktiv=false,lauf=Promise.resolve(),speicherKette=Promise.resolve();
  const statistik={abdruecke:0,modelle:{},ersatz:0,fehler:0,bilder:0,letzter:null};
  // Zwei 32-Bit-FNV-Prüfsummen hintereinander, je Aktion fortgeschrieben.
  function kennung(vorher,a){
    const text=vorher+'|'+a.join(',');
    let h1=0x811c9dc5,h2=0x9747b28c;
    for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);h1=Math.imul(h1^c,16777619);h2=Math.imul(h2^c,0x5bd1e995);h2^=h2>>>13;}
    return (h1>>>0).toString(36).padStart(7,'0')+(h2>>>0).toString(36).padStart(7,'0');
  }
  const abschnitt=(actions,cursor)=>cursor?actions.lastIndexOf(null,cursor-1)+1:0;
  function kennungen(liste){const h=[anfang];for(const a of liste)h.push(kennung(h.at(-1),a));return h;}
  function spiegeln(){for(let i=0;i<n;i++)feld[i]=fields[i]*unit;}
  // Float32-Feld auf das Int16-Raster runden, im Rahmen [i0,i1,j0,j1] oder überall.
  function runden(rahmen){
    const [i0,i1,j0,j1]=rahmen??[0,nx-1,0,ny-1];
    for(let j=j0;j<=j1;j++)for(let i=j*nx+i0,e=j*nx+i1;i<=e;i++){
      const v=Math.max(-32767,Math.min(32767,Math.round(feld[i]/unit)));fields[i]=v;feld[i]=v*unit;
    }
  }
  function merke(k){
    cache.delete(k);cache.set(k,Int16Array.from(fields));
    for(const alt of cache.keys()){if(cache.size<=merken)break;if(!geschuetzt.has(alt)&&alt!==k)cache.delete(alt);}
  }
  function zaehlen(modell){statistik.abdruecke++;statistik.modelle[modell]=(statistik.modelle[modell]||0)+1;}
  function zeigen(info){angezeigt=aktuell;beiAnzeige(fields,info);}
  function ladeZustand(tafel){
    let e=geladen.get(tafel);
    if(!e){
      e={fertig:!speicher};geladen.set(tafel,e);
      if(speicher)e.promise=Promise.resolve().then(()=>speicher.lesen(tafel)).catch(()=>[]).then(liste=>{
        const bekannt=new Set();
        for(const {kennung:k,daten} of liste||[]){
          // Stände einer früheren Tafelgröße passen nicht mehr und werden beim nächsten Speichern entfernt.
          bekannt.add(k);if(daten?.length===n&&!cache.has(k))cache.set(k,Int16Array.from(daten));
        }
        gespeichert.set(tafel,bekannt);e.fertig=true;
      });
    }
    return e.fertig?null:e.promise;
  }
  // Rechnet synchron so weit wie möglich. Gibt null zurück, wenn das Ziel angezeigt wird,
  // sonst ein Promise für den nächsten asynchronen Abdruck.
  function voran(z){
    const seg=abschnitt(z.actions,z.cursor),keile=wirksameKeile(z.actions.slice(seg,z.cursor)),liste=keile.map(e=>aufloesen(e.aktion));
    const h=kennungen(liste),ende=h[liste.length];
    if(aktuell!==ende||angezeigt!==ende){
      let k=liste.length;
      while(k>0&&aktuell!==h[k]&&!cache.has(h[k]))k--;
      if(aktuell!==h[k]){if(k)fields.set(cache.get(h[k]));else fields.fill(0);spiegeln();aktuell=h[k];}
      const von=k;
      for(let i=k;i<liste.length;i++){
        const a=liste[i],m=modelle[a[4]]??ersatz;
        if(m.async)return asynchron(z,a,seg+keile[i].index,h[i+1],{nummer:i-von+1,gesamt:liste.length-von});
        runden(m.eindruecken(feld,a)?.rahmen);aktuell=h[i+1];zaehlen(a[4]);
        if((i+1)%abstand===0||i+1===liste.length)merke(h[i+1]);
      }
      zeigen({anzahl:liste.length});
    }
    return null;
  }
  async function asynchron(z,a,index,nach,fortschritt){
    const m=modelle[a[4]];
    beiFortschritt({...fortschritt,modell:a[4]});
    let ok=false,rahmen;
    try{
      if(await m.verfuegbar()){
        const t0=performance.now(),bilder=statistik.bilder;
        // Zwischenbilder: nur der Rahmen um den Keil ändert sich, der Rest bleibt der letzte Stand.
        const zwischen=Int16Array.from(fields);
        const zeit=await m.eindruecken(feld,a,{beiBild:(anwenden,[i0,i1,j0,j1]=[0,nx-1,0,ny-1])=>{
          // Einsinken nur zeigen, solange der Abdruck zum angezeigten Ziel gehört (auch nach weiteren Klicks).
          const t=ziel;if(t.tafel!==z.tafel||t.cursor<=index||t.actions[index]!==z.actions[index])return;
          statistik.bilder++;
          const alt=[];for(let j=j0;j<=j1;j++)alt.push(feld.slice(j*nx+i0,j*nx+i1+1));
          anwenden(feld);
          for(let j=j0;j<=j1;j++){
            for(let i=j*nx+i0,e=j*nx+i1;i<=e;i++)zwischen[i]=Math.max(-32767,Math.min(32767,Math.round(feld[i]/unit)));
            feld.set(alt[j-j0],j*nx+i0);
          }
          beiBild(zwischen);
        }});
        // Für pruefen.mjs --ton: Zeiten des letzten Abdrucks (gesamt, Teile, Zahl der Zwischenbilder).
        rahmen=zeit?.rahmen;
        statistik.letzter={...zeit,gesamtMs:performance.now()-t0,bilder:statistik.bilder-bilder};
        ok=true;
      }
    }catch(e){statistik.fehler++;}
    if(ok)runden(rahmen);
    else{
      // Rückfall: Ein neuer Abdruck wird als Höhenfeld gekennzeichnet, dann gelten neue Kennungen.
      if(beiRueckfall(index,z.actions[index]))return;
      statistik.ersatz++;runden(ersatz.eindruecken(feld,a)?.rahmen);
    }
    aktuell=nach;zaehlen(ok?a[4]:'ersatz');merke(nach);
  }
  async function laufen(){
    try{
      for(;;){
        const z=ziel,warten=ladeZustand(z.tafel);
        if(warten){await warten;continue;}
        const schritt=voran(z);
        if(schritt){await schritt;continue;}
        if(z===ziel){aktiv=false;speichern(z);beiFortschritt(null);return;}
      }
    }catch(e){aktiv=false;beiFortschritt(null);console.error(e);}
  }
  // Am Cursor, Zwischenstände und Nachbarn des Cursors (für Rückgängig und Wiederholen nach Neuladen).
  function auswahl(z){
    const liste=[],seg=[];let start=0;
    const reihe=(keile,bis)=>kennungen(keile.map(aufloesen)).forEach((k,j,alle)=>{if(j)liste.push({k,pos:bis??start+j,punkt:j%abstand===0,mitte:bis!==undefined&&j<alle.length-1});});
    // Ab der ersten Änderung an einem Keil ist jeder Stand eine eigene Liste. Davon zählen nur die nahe am Cursor.
    const fertig=()=>{
      const erste=seg.findIndex(istAenderung);
      if(erste<0)return reihe(seg);
      reihe(seg.slice(0,erste));
      for(let n=Math.max(erste+1,z.cursor-start-behalten);n<=Math.min(seg.length,z.cursor-start+behalten);n++)
        reihe(wirksameKeile(seg.slice(0,n)).map(e=>e.aktion),start+n);
    };
    z.actions.forEach((a,i)=>{if(a===null){fertig();seg.length=0;start=i+1;}else seg.push(a);});
    fertig();
    // Bei geänderten Tafeln stehen in der Liste auch Zwischenstände der Neurechnung, nur jeder abstand-te zählt.
    const rang=e=>e.mitte?(e.punkt?.5:1e6):e.pos===z.cursor?-1:e.punkt?0:1+Math.abs(e.pos-z.cursor);
    const gesehen=new Set();
    return liste.filter(e=>cache.has(e.k)&&rang(e)<1e6).sort((p,q)=>rang(p)-rang(q)).filter(e=>!gesehen.has(e.k)&&gesehen.add(e.k)).slice(0,behalten).map(e=>e.k);
  }
  function speichern(z){
    const wahl=auswahl(z);geschuetzt=new Set(wahl);
    if(!speicher||!z.speichern)return;
    const tafel=z.tafel,bekannt=gespeichert.get(tafel)??new Set(),neu=wahl.filter(k=>!bekannt.has(k));
    const weg=[...bekannt].filter(k=>!geschuetzt.has(k));
    if(!neu.length&&!weg.length)return;
    const eintraege=neu.map(k=>({kennung:k,daten:cache.get(k)}));
    for(const k of neu)bekannt.add(k);for(const k of weg)bekannt.delete(k);gespeichert.set(tafel,bekannt);
    speicherKette=speicherKette.then(()=>speicher.schreiben(tafel,eintraege,weg)).catch(()=>{});
  }
  return {
    fields,statistik,
    // Ziel setzen und so weit wie möglich sofort rechnen. speichern: nur der Tab mit Schreibrecht legt Stände ab.
    ziel(tafel,actions,cursor,{speichern=false}={}){
      ziel={tafel,actions:actions.slice(),cursor,speichern};
      if(!aktiv){aktiv=true;lauf=laufen();}
      return lauf;
    },
    get rechnet(){return aktiv;},
    async idle(){while(aktiv)await lauf;await speicherKette;},
    kennung,
    // Für Tafeldateien: Kennung des angezeigten Stands und ein von außen gelieferter Stand (gilt nur, wenn die Kennung passt).
    get stand(){return aktuell;},
    aufnehmen(k,daten){if(typeof k==='string'&&daten?.length===n)cache.set(k,Int16Array.from(daten));},
    // Für Tests: Zwischenstände im Speicher vergessen, gespeicherte Stände neu laden.
    vergessen(){cache.clear();geladen.clear();gespeichert.clear();aktuell=null;angezeigt=null;}
  };
}
if(typeof module!=='undefined'){module.exports=tafelRechner;module.exports.wirksameKeile=wirksameKeile;}
