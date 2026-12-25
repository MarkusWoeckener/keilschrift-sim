'use strict';
// ATF-Dateien (ASCII Transliteration Format von Oracc/CDLI) lesen und Zeichen in Unicode-Keilschrift umsetzen.
// Eigene Umsetzung ohne fremden Code. Die Zuordnung Lesung → Zeichen stammt aus der Oracc Sign List
// (web/atf/zeichenliste.js, CC0). Ohne Browser prüfbar: node web/atf-test.mjs
const Atf=(()=>{
  const unten='₀₁₂₃₄₅₆₇₈₉';
  // Lesung in ASCII-ATF: Kleinbuchstaben, sz statt š, Indizes als Ziffern.
  function schluessel(text){
    return text.toLowerCase().replace(/[₀-₉]/g,c=>unten.indexOf(c))
      .replace(/š/g,'sz').replace(/ṣ/g,'s,').replace(/ṭ/g,'t,').replace(/ḫ/g,'h').replace(/ŋ/g,'j');
  }
  const tief=z=>[...z].map(d=>unten[d]).join('');
  // Anzeige einer Lesung: ša₃, ḫa, ŋeš.
  function anzeige(text){
    return text.replace(/sz/g,'š').replace(/SZ/g,'Š').replace(/s,/g,'ṣ').replace(/S,/g,'Ṣ').replace(/t,/g,'ṭ').replace(/T,/g,'Ṭ')
      .replace(/h/g,'ḫ').replace(/x$/,'ₓ').replace(/H/g,'Ḫ').replace(/j/g,'ŋ').replace(/J/g,'Ŋ').replace(/(\d+)(?=$|[.&×|@~)+])/g,(z,_,at,all)=>{
        // Zahlen am Anfang wie 3(DIŠ) bleiben, Indizes werden tiefgestellt.
        return at===0||/[(.|&×+]/.test(all[at-1])?z:tief(z);
      });
  }
  // Zeichenname zur Anzeige: SZESZ → ŠEŠ, LU2 → LU₂, HA → ḪA.
  const grossName=t=>anzeige(t);
  // Schlüssel eines Zeichennamens wie in der OSL: Š, Ṣ, Ṭ, Ŋ und tiefgestellte Indizes, aber H statt Ḫ.
  const nameSchluessel=t=>anzeige(t).replace(/Ḫ/g,'H').replace(/ḫ/g,'h');
  const istName=t=>/^[A-ZŠṢṬḪŊ|]/.test(t);

  let liste=null,lesung=null,namen=null;
  function nutzeZeichenliste(daten){
    liste=daten;
    lesung=new Map(daten.v.split('|').map(e=>{const i=e.lastIndexOf(' ');return [e.slice(0,i),+e.slice(i+1)];}));
    namen=new Map(daten.z.map(([n],i)=>[nameSchluessel(n),i]));
  }
  // Lesung oder Zeichenname → {name, uni} aus der Zeichenliste, sonst null.
  // Großgeschriebene Zeichennamen (UŠ₂, |A×HA|) gehen vor Lesungen mit gleicher Schreibung (uš₂).
  function nachschlagen(roh){
    if(!liste)throw Error('Zeichenliste fehlt');
    const alsName=()=>{const i=namen.get(nameSchluessel(roh));return i===undefined?namen.get(nameSchluessel(roh.toUpperCase())):i;};
    let i=istName(roh)?alsName():undefined;
    if(i===undefined)i=lesung.get(schluessel(roh));
    if(i===undefined)i=alsName();
    if(i!==undefined)return {name:liste.z[i][0],uni:liste.z[i][1]};
    // Zusammengesetztes Zeichen ohne eigenen Eintrag: |A.B| als Folge seiner Teile, wenn alle bekannt sind.
    const m=roh.match(/^\|([^|]+)\|$/);
    if(m&&/^[^&×%@()]+$/.test(m[1])){
      const teile=m[1].split('.').map(t=>nachschlagen(t));
      if(teile.every(Boolean))return {name:grossName(roh),uni:teile.map(t=>t.uni).join('')};
    }
    return null;
  }

  const SEITEN={obverse:'Vorderseite',reverse:'Rückseite',left:'linker Rand',right:'rechter Rand',top:'oberer Rand',
    bottom:'unterer Rand',edge:'Rand',seal:'Siegel',envelope:'Hülle',tablet:'Tafel',object:'Objekt',surface:'Fläche',fragment:'Fragment'};
  const ZUSTAND={'rest broken':'Rest weggebrochen','rest of obverse broken':'Rest der Vorderseite weggebrochen',
    'rest of reverse broken':'Rest der Rückseite weggebrochen','beginning broken':'Anfang weggebrochen',
    'beginning of obverse broken':'Anfang der Vorderseite weggebrochen','beginning of reverse broken':'Anfang der Rückseite weggebrochen',
    'blank space':'freier Raum','single ruling':'einfache Trennlinie','double ruling':'doppelte Trennlinie',
    'rest of column broken':'Rest der Spalte weggebrochen','reverse blank':'Rückseite unbeschrieben','obverse blank':'Vorderseite unbeschrieben'};
  const SPRACHE={sux:'Sumerisch','sux-x-emesal':'Sumerisch (Emesal)',akk:'Akkadisch','akk-x-oldbab':'Altbabylonisch',
    'akk-x-oldass':'Altassyrisch','akk-x-midbab':'Mittelbabylonisch','akk-x-midass':'Mittelassyrisch','akk-x-neobab':'Neubabylonisch',
    'akk-x-neoass':'Neuassyrisch','akk-x-stdbab':'Standardbabylonisch','akk-x-ltebab':'Spätbabylonisch','akk-x-earakk':'Frühakkadisch',
    'akk-x-oldakk':'Altakkadisch',hit:'Hethitisch',qpn:'Eigennamen',elx:'Elamisch',xur:'Urartäisch',xhu:'Hurritisch',uga:'Ugaritisch'};
  const DEUTEZEICHEN={d:'Gott',m:'Männername',f:'Frauenname',munus:'Frauenname',disz:'Männername',ki:'Ort',gesz:'Holz',
    jesz:'Holz',lu2:'Person',uru:'Stadt',kur:'Land',na4:'Stein',tug2:'Textil',dug:'Gefäß',u2:'Pflanze',ku6:'Fisch',
    muszen:'Vogel',iti:'Monat',id2:'Fluss',e2:'Haus',urudu:'Kupfer',kusz:'Leder',zabar:'Bronze',siki:'Wolle',mul:'Stern',sar:'Garten'};

  // Eine Zeile in Wörter und Zeichen zerlegen. Merkt sich [ ] (weggebrochen), # (beschädigt), ? (unsicher).
  function liesZeile(text){
    let weg=false;const woerter=[];
    text=text.replace(/(^|\s)%[\w-]+/g,' ').replace(/_/g,' ').replace(/\(\$[^$]*\$\)/g,' ').replace(/<<[^>]*>>/g,' ').trim();
    for(const wort of text.split(/\s+/)){
      const zeichen=[];
      // Deutezeichen {..} als eigene Teile, Zahlen wie 3(disz) und Zusammensetzungen |A.B| ganz, sonst an - . + : trennen.
      const teile=wort.match(/\[?(?:\.\.\.|…)\]?|\{[^}]*\}|\[?\|[^|]*\|[#?!*\]]*|[^-.{}+:|]+(\([^)]*\))?[#?!*\]]*/g)||[];
      for(let t of teile){
        const det=t.startsWith('{');
        if(det)t=t.slice(1,-1).replace(/^\+/,'');
        const start=weg;
        if(t.includes('['))weg=true;
        const imBruch=start||t.includes('[');
        if(t.includes(']'))weg=false;
        const beschaedigt=t.includes('#')||/[⸢⸣]/.test(t),unsicher=t.includes('?');
        t=t.replace(/[\[\]#?!*<>⸢⸣]/g,'');
        if(!t)continue;
        let m;
        if(t==='...'||t==='…'){zeichen.push({art:'bruch',text:'…',weg:true});continue;}
        if((m=t.match(/^(\d+|n)\(([^)]+)\)$/))){
          const basis=m[2];
          zeichen.push({art:'zahl',text:m[1]+'('+(/^[a-z]/.test(basis)?anzeige(schluessel(basis)):grossName(basis))+')',
            n:m[1]==='n'?0:+m[1],basis:schluessel(basis),weg:imBruch,beschaedigt,unsicher});
          continue;
        }
        if(/^[xX]$/.test(t)){zeichen.push({art:'unlesbar',text:'x',weg:imBruch});continue;}
        if(/^\d+$/.test(t)){zeichen.push({art:'zahl',text:t,n:+t,basis:'disz',weg:imBruch,beschaedigt,unsicher});continue;}
        let roh=t,qual=null;
        if((m=t.match(/^(.+?)\(([^)]+)\)$/))){roh=m[1];qual=m[2];}
        const gross=/^[A-ZŠṢṬḪŊ|]/.test(roh);
        zeichen.push({art:det?'deutezeichen':'zeichen',text:gross?grossName(roh):anzeige(schluessel(roh)),
          key:gross?roh:schluessel(roh),qual,weg:imBruch,beschaedigt,unsicher,
          bedeutung:det?DEUTEZEICHEN[schluessel(roh)]||'':''});
      }
      if(zeichen.length)woerter.push(zeichen);
    }
    return woerter;
  }

  // Eine ATF-Datei kann mehrere Texte enthalten, jeder beginnt mit &P… = Name.
  function liesATF(text){
    const tafeln=[];let tafel=null,seite='Tafel',spalte='',zuletzt=null;
    const neu=(nummer='',name='')=>{tafel={nummer,name,sprache:'',teile:[]};tafeln.push(tafel);seite='Tafel';spalte='';zuletzt=null;};
    for(const roh of String(text).replace(/^\uFEFF/,'').split(/\r?\n/)){
      const z=roh.trim();if(!z)continue;
      let m;
      if((m=z.match(/^&(\S+)\s*=\s*(.*)$/))){neu(m[1],m[2].trim());continue;}
      if(!tafel)neu();
      if((m=z.match(/^#atf:\s*lang\s+(\S+)/)))tafel.sprache=m[1];
      else if((m=z.match(/^#tr\.([\w-]+)\s*:\s*(.*)$/))){
        if(zuletzt){zuletzt.uebersetzungen[m[1]]=(zuletzt.uebersetzungen[m[1]]?zuletzt.uebersetzungen[m[1]]+' ':'')+m[2];}
      }
      else if(z.startsWith('#')||z.startsWith('>>')||z.startsWith('<<')||z.startsWith('||'))continue;
      else if((m=z.match(/^@([\w-]+)\s*(.*)$/))){
        const w=m[1].toLowerCase();
        if(w==='column'){spalte='Spalte '+m[2].replace(/[^\w']/g,'');tafel.teile.push({art:'seite',text:seite+' · '+spalte});}
        else if(SEITEN[w]&&w!=='tablet'&&w!=='object'){seite=SEITEN[w];spalte='';tafel.teile.push({art:'seite',text:seite});}
      }
      else if(z.startsWith('$')){
        const t=z.slice(1).trim().replace(/^\(|\)$/g,'');
        tafel.teile.push({art:'zustand',text:ZUSTAND[t.toLowerCase()]||t});
      }
      else if((m=z.match(/^([^\s.]+)\.\s+(.*)$/))){
        zuletzt={art:'zeile',nr:m[1],seite,spalte,umschrift:m[2],woerter:liesZeile(m[2]),uebersetzungen:{}};
        tafel.teile.push(zuletzt);
      }
    }
    for(const t of tafeln)for(const teil of t.teile)if(teil.art==='zeile'){
      const u=teil.uebersetzungen;teil.uebersetzung=u.de||u.en||Object.values(u)[0]||'';
    }
    return tafeln.filter(t=>t.teile.some(teil=>teil.art==='zeile'));
  }

  // Ein Zeichen der Umschrift → Treffer in der Zeichenliste und Unicode-Text (leer, wenn unbekannt).
  function eintrag(z){
    if(z.art==='bruch'||z.art==='unlesbar')return {treffer:null,uni:''};
    if(z.art==='zahl'){
      const treffer=z.n?nachschlagen(z.n+'('+z.basis+')'):null,basis=nachschlagen(z.basis);
      if(treffer)return {treffer,uni:treffer.uni};
      // Bloße Zahl wie 75 ohne eigenen Eintrag: im 60er-System der Verwaltungstexte zerlegt (1(gesz2) 1(u) 5(disz)).
      const zerlegt=z.basis==='disz'&&z.n>9?sechziger(z.n):null;
      if(zerlegt){
        const teile=zerlegt.map(nachschlagen);
        if(teile.every(Boolean))return {treffer:basis,uni:teile.map(t=>t.uni).join('')};
      }
      // Sonst nur, wenn die Wiederholung den Wert vollständig zeigt. Größere Werte bleiben unaufgelöst.
      return {treffer:basis,uni:basis&&z.n&&z.n<=9?basis.uni.repeat(z.n):''};
    }
    const treffer=z.qual?nachschlagen(z.qual):nachschlagen(z.key);
    return {treffer,uni:treffer?treffer.uni:''};
  }
  // Zahl im 60er-System der Verwaltungstexte: šar'u 36000, šar₂ 3600, geš'u 600, geš₂ 60, u 10, diš 1.
  // Liefert ATF-Zahlen wie ['1(gesz2)','1(u)','5(disz)'], oder null, wenn sie zu groß ist.
  const STUFEN=[[36000,'szaru'],[3600,'szar2'],[600,'geszu'],[60,'gesz2'],[10,'u'],[1,'disz']];
  function sechziger(n){
    if(!(n>0&&n<10*36000))return null;
    const teile=[];
    for(const [wert,name] of STUFEN){const k=Math.floor(n/wert);n%=wert;if(k)teile.push(k+'('+name+')');}
    return teile;
  }
  // Unicode-Keilschrift einer Zeile. Weggebrochene Zeichen fehlen, Wörter durch Leerzeichen getrennt.
  const zeichenText=zeile=>zeile.woerter.map(w=>w.map(z=>z.weg?'':eintrag(z).uni).join('')).filter(Boolean).join(' ');

  // Passende Schriftart zur Sprache der Tafel (#atf: lang …).
  function stilFuerSprache(l){
    l=(l||'').toLowerCase();
    if(/ur3/.test(l))return 'ur3';
    if(/neoass|stdbab|midass|-x-sb/.test(l))return 'na';
    if(/neobab|ltebab|lateb|midbab/.test(l))return 'nb';
    if(/^hit|^xhu|^hu/.test(l))return 'hit';
    if(/^sux|oldbab|oldass|earakk|oldakk/.test(l))return 'ob';
    if(/^akk/.test(l))return 'na';
    return 'noto';
  }
  // CDLI schreibt oft nur „akk“, ohne Epoche. Bekannte Werkreihen im Namen des Textes verraten sie trotzdem.
  const REIHEN=[[/^(ARM\s|AbB\s|RIME\s+0?4\.)|Codex Hammura/i,'ob'],[/^(SAA|RIMA|RINAP)\s/i,'na'],[/^RIMB\s/i,'nb']];
  const ohneEpoche=tafel=>/^akk$/i.test((tafel&&tafel.sprache)||'');
  const stilAusName=tafel=>(REIHEN.find(([muster])=>muster.test((tafel&&tafel.name)||''))||[])[1]||'';
  // Kurzer, fester Schlüssel einer Tafel für ihren eigenen Schreibverlauf.
  function tafelSchluessel(tafel,text){
    if(tafel.nummer)return tafel.nummer.replace(/[^\w-]/g,'');
    let h=2166136261;for(const c of String(text))h=Math.imul(h^c.codePointAt(0),16777619)>>>0;
    return 'text-'+h.toString(36);
  }
  return {schluessel,anzeige,nutzeZeichenliste,nachschlagen,liesATF,liesZeile,eintrag,zeichenText,sechziger,stilFuerSprache,ohneEpoche,stilAusName,tafelSchluessel,SPRACHE,SEITEN,ZUSTAND,DEUTEZEICHEN};
})();
if(typeof Zeichenliste!=='undefined')Atf.nutzeZeichenliste(Zeichenliste);
