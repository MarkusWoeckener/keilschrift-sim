'use strict';
// Vorlage aus einer ATF-Datei: Zeile für Zeile als Keilschrift neben der Tontafel.
// Jede Tafel (&P-Nummer) bekommt ihren eigenen Schreibverlauf. Text, Zeile und Schrift bleiben im Browser.
const atfSpeicher='atf-vorlage-v1';

function openAtfReference(reference,{onTafelWechsel=()=>{}}={}){
  const svgNode=(tag,attrs={})=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
    return node;
  };
  const stilOptionen=Object.entries(KeilSchriften.STILE).map(([id,s])=>'<option value="'+id+'">'+s.label+'</option>').join('');
  reference.innerHTML=`<div class="head"><h2 id="referenceTitle">ATF-Vorlage</h2></div>
<div class="body atf">
<p id="atfTafel"></p>
<div id="atfEpoche"></div>
<p id="atfFehler" role="alert"></p>
<div id="atfAktuell" aria-live="polite">
<p id="atfOrt"></p>
<div id="atfKeil" aria-hidden="true"></div>
<p id="atfUmschrift"></p>
<p id="atfUebersetzung"></p>
</div>
<div class="row atfNav"><button id="atfZurueck" type="button">◀ Vorige Zeile</button><button id="atfWeiter" type="button">Nächste Zeile ▶</button><span><kbd>Bild↑</kbd> <kbd>Bild↓</kbd></span></div>
<h3 class="atfH3">Zeichen der Zeile</h3>
<p class="atfTipp">Ein Zeichen anklicken: nur dieses groß und auf der Tafel.</p>
<div id="atfZeichen" role="group" aria-label="Zeichen der Zeile"></div>
<p id="atfBilanz"></p>
<div class="zoom settings"><span>Schriftgröße</span><button id="atfKleiner" type="button" aria-label="Keilschrift verkleinern">−</button><output id="atfGroesse">100 %</output><button id="atfGroesser" type="button" aria-label="Keilschrift vergrößern">+</button></div>
<details id="atfWechsel"><summary>Vorlage oder Schrift wechseln</summary>
<div class="row atfQuelle"><label class="fileButton">ATF-Datei öffnen<input id="atfDatei" type="file" accept=".atf,.txt,text/plain"></label>
<label class="atfWahl">Beispiel <select id="atfBeispiel"><option value="">–</option><option value="haustiere">Haustiere · drei Wörter</option><option value="muster">Zahlen und Gottesname</option><option value="brief">Akkadischer Brief · neuassyrisch</option></select></label></div>
<p class="atfTipp">Eine ATF-Datei, etwa von CDLI oder Oracc, öffnen oder auf die Vorlage ziehen.</p>
<label class="atfWahl" id="atfTextWahl" hidden>Text <select id="atfText"></select></label>
<div class="row atfSchriftWahl"><label class="atfWahl">Schrift <select id="atfSchrift"><option value="auto">Passend zur Sprache</option>${stilOptionen}</select></label>
<label class="fileButton">Eigene Schrift laden<input id="atfEigene" type="file" accept=".ttf,.otf,.woff,.woff2" multiple></label></div>
<p id="atfSchriftinfo" role="status"></p>
</details>
<details id="atfAlle"><summary>Alle Zeilen</summary><div id="atfListe" role="list" aria-label="Zeilen der Tafel"></div></details>
<details><summary>ATF-Text ansehen und ändern</summary><textarea id="atfQuelltext" spellcheck="false" aria-label="ATF-Text"></textarea></details>
<details class="atfLizenz"><summary>Quellen und Lizenzen</summary>
<p>Zeichenliste: Oracc Sign List (OSL), gemeinfrei unter CC0. Daraus stammt, welche Lesung zu welchem Zeichen gehört. Die Umsetzung von ATF in Keilschrift ist eigener Code.</p>
<p>Eingebettete Schriften, unverändert und unter der SIL Open Font License 1.1: Noto Sans Cuneiform, Copyright 2022 The Noto Project Authors (https://github.com/notofonts/cuneiform). CuneiformComposite, Copyright 2004–2007 Steve Tinney und Michael Everson. CuneiformOB, Copyright 2009 Steve Tinney. CuneiformNA, Copyright 2008 Steve Tinney. Die Keildaten für „Keile prüfen“ sind aus CuneiformOB und CuneiformNA abgeleitet und stehen unter derselben Lizenz. Die drei Schriften von Steve Tinney stammen von Oracc, ihre Namen sind reservierte Schriftnamen.</p>
<p>Die Schriften Santakku, Assurbanipal, Esagil und Ullikummi von Sylvie Vanséveren sind nicht enthalten. Die Vorlage nutzt sie, wenn sie auf dem Computer installiert sind oder über „Eigene Schrift laden“ gewählt wurden. Geladene Schriften bleiben nur in diesem Browser auf diesem Computer.</p>
<pre id="atfOfl"></pre></details>
</div>`;
  const el=id=>reference.querySelector('#'+id);
  el('atfOfl').textContent=OflText;
  let text='',tafeln=[],tafel=null,zeilen=[],aktuell=0,gewaehlt=-1,stilWahl='auto',stil='ob',stapel='sans-serif',angezeigt='',groesse=1;
  let onEntryChange=()=>{},schluessel=null,bereit=false;
  function merken(){
    try{localStorage.setItem(atfSpeicher,JSON.stringify({text,tafel:tafeln.indexOf(tafel),zeile:aktuell,schrift:stilWahl,groesse}));}catch{}
  }
  function gemerkt(){
    try{const v=JSON.parse(localStorage.getItem(atfSpeicher));return v&&typeof v==='object'?v:null;}catch{return null;}
  }
  function fehler(meldung){el('atfFehler').textContent=meldung;}

  function laden(neu,{tafelIndex=0,zeile=0}={}){
    let gelesen;
    try{gelesen=Atf.liesATF(neu);}catch(e){fehler('Die Datei konnte nicht gelesen werden: '+e.message);return false;}
    if(!gelesen.length){fehler('In diesem Text wurden keine nummerierten Zeilen gefunden. Ist es eine ATF-Datei?');return false;}
    fehler('');text=neu;tafeln=gelesen;
    el('atfQuelltext').value=text;
    const wahl=el('atfText');wahl.replaceChildren(...tafeln.map((t,i)=>new Option((t.nummer?t.nummer+' · ':'')+(t.name||'Text '+(i+1)),i)));
    el('atfTextWahl').hidden=tafeln.length<2;
    zeigeTafel(Math.min(Math.max(0,tafelIndex|0),tafeln.length-1),zeile);
    return true;
  }
  function zeigeTafel(i,zeile=0){
    // Ein neuer Text oder eine andere Tafel beginnt ohne gewähltes Zeichen.
    tafel=tafeln[i];gewaehlt=-1;el('atfText').value=i;
    zeilen=tafel.teile.filter(t=>t.art==='zeile');
    // Kurzer Titel, Zusätze in Klammern stehen mit Nummer und Sprache in der Zeile darunter.
    const name=tafel.name||tafel.nummer||'ATF-Text',kurz=name.replace(/\s*\(.*\)\s*$/,'')||name;
    el('referenceTitle').textContent='Vorlage · '+kurz;
    el('atfTafel').textContent=[kurz!==name?name:'',tafel.nummer,Atf.SPRACHE[tafel.sprache]||tafel.sprache,zeilen.length+(zeilen.length===1?' Zeile':' Zeilen')].filter(Boolean).join(' · ');
    const liste=el('atfListe');liste.replaceChildren();
    for(const t of tafel.teile){
      if(t.art!=='zeile'){const d=document.createElement('div');d.className=t.art==='seite'?'atfSeite':'atfZustand';d.textContent=t.text;liste.append(d);continue;}
      const b=document.createElement('button');b.type='button';b.className='atfZeile';b.setAttribute('role','listitem');
      const nr=document.createElement('span');nr.className='nr';nr.textContent=t.nr+'.';
      const u=document.createElement('span');u.textContent=t.umschrift;
      const k=document.createElement('span');k.className='keil';k.textContent=Atf.zeichenText(t);u.append(k);
      b.append(nr,u);const n=zeilen.indexOf(t);b.onclick=()=>zeige(n);t.knopf=b;liste.append(b);
    }
    zeige(Math.min(Math.max(0,zeile|0),zeilen.length-1));
    const neu='atf-'+Atf.tafelSchluessel(tafel,text);
    if(neu!==schluessel){schluessel=neu;if(bereit)onTafelWechsel(schluessel);}
    schriftSetzen();
  }

  // Haustier-Zeichen, wie sie auf dem Foto vermessen wurden: nur zu altbabylonischen Schriften zeigen.
  const vomFoto={LU:'u2','ZA@t':'ad',TAR:'k1',DU:'ra',RI:'ri1',GA:'ga'};
  function keilBild(name){
    if(typeof sheepLesson==='undefined'||!vomFoto[name]||!['ob','obm','ur3'].includes(stil))return null;
    const o=sheepLesson.occurrences[vomFoto[name]],[x,y,w,h]=o.box,rand=Math.max(w,h)*.08;
    const s=svgNode('svg',{viewBox:[x-rand,y-rand,w+2*rand,h+2*rand].join(' '),'aria-hidden':'true'});
    for(const c of o.cuts)s.append(svgNode('polygon',{points:c.points.map(v=>v.join(',')).join(' '),fill:'#514d43',stroke:'#1f1d18','stroke-width':Math.max(w,h)/90,'stroke-linejoin':'round'}));
    return s;
  }
  const zeichenDerZeile=()=>zeilen[aktuell]?zeilen[aktuell].woerter.flat():[];
  function zeige(i){
    if(i<0||i>=zeilen.length)return;
    if(i!==aktuell)gewaehlt=-1;
    aktuell=i;const z=zeilen[i];
    for(const t of zeilen)t.knopf.setAttribute('aria-current',t===z);
    el('atfOrt').textContent=z.seite+(z.spalte?' · '+z.spalte:'')+' · Zeile '+z.nr+' · '+(i+1)+' von '+zeilen.length;
    const umschrift=el('atfUmschrift');umschrift.replaceChildren();
    z.woerter.forEach((w,wi)=>{
      if(wi)umschrift.append(' ');
      w.forEach((s,si)=>{
        if(s.art==='deutezeichen'){const sup=document.createElement('sup');sup.textContent=s.text;umschrift.append(sup);}
        else{if(si&&w[si-1].art!=='deutezeichen')umschrift.append('-');umschrift.append(s.weg&&s.art!=='bruch'?'['+s.text+']':s.text);}
      });
    });
    el('atfUebersetzung').textContent=z.uebersetzung?'„'+z.uebersetzung+'“':'';
    // Große Zeile: jedes Zeichen einzeln, damit das gewählte hervorgehoben werden kann.
    const gross=el('atfKeil');gross.replaceChildren();
    const box=el('atfZeichen');box.replaceChildren();
    let unbekannt=[],index=0;
    for(const [wi,wort] of z.woerter.entries()){
      if(wi)gross.append(' ');
      const wk=document.createElement('div');wk.className='atfWort';
      for(const s of wort){
        const n=index++,{treffer,uni}=Atf.eintrag(s);
        const span=document.createElement('span');span.textContent=s.weg?'':uni;span.dataset.zeichen=n;
        if(n===gewaehlt)span.className='gewaehlt';gross.append(span);
        const k=document.createElement('button');k.type='button';k.className='atfKarte';k.setAttribute('aria-pressed',n===gewaehlt);
        const fehlt=s.art==='bruch'||s.art==='unlesbar'||!uni;
        if(fehlt){
          const l=document.createElement('span');l.className='leer';
          l.textContent=s.art==='bruch'?'weggebrochen':s.art==='unlesbar'?'unlesbar':'nicht in der Zeichenliste';
          k.append(l);if(s.art!=='bruch'&&s.art!=='unlesbar')unbekannt.push(s.text);
        }else{const g=document.createElement('span');g.className='glyph';g.textContent=uni;g.setAttribute('aria-hidden','true');k.append(g);}
        const name=document.createElement('span');name.className='name';name.textContent=s.art==='deutezeichen'?'{'+s.text+'}':s.text;k.append(name);
        const info=[];
        if(s.art==='deutezeichen')info.push('Deutezeichen'+(s.bedeutung?' · '+s.bedeutung:''));
        if(treffer&&treffer.name!==s.text)info.push('Zeichen '+treffer.name);
        if(s.weg&&s.art!=='bruch')info.push('weggebrochen, ergänzt');
        if(s.beschaedigt)info.push('beschädigt');
        if(s.unsicher)info.push('unsicher');
        if(info.length){const small=document.createElement('small');small.textContent=info.join(' · ');k.append(small);}
        const bild=treffer&&keilBild(treffer.name);
        if(bild){const kw=document.createElement('span');kw.className='keile';kw.append(bild);
          const q=document.createElement('small');q.textContent='Keile vom Foto';kw.append(q);k.append(kw);}
        if(s.weg&&s.art!=='bruch')k.classList.add('weg');
        k.setAttribute('aria-label',[s.text,treffer?'Zeichen '+treffer.name:'',...info].filter(Boolean).join(', '));
        k.disabled=fehlt;
        k.onclick=()=>{gewaehlt=gewaehlt===n?-1:n;zeige(aktuell);};
        wk.append(k);
      }
      box.append(wk);
    }
    el('atfBilanz').textContent=unbekannt.length?'Nicht in der Zeichenliste gefunden: '+[...new Set(unbekannt)].join(', ')+'.':'';
    el('atfBilanz').hidden=!unbekannt.length;
    el('atfZurueck').disabled=i===0;el('atfWeiter').disabled=i===zeilen.length-1;
    merken();onEntryChange();
  }
  el('atfZurueck').onclick=()=>zeige(aktuell-1);
  el('atfWeiter').onclick=()=>zeige(aktuell+1);
  document.addEventListener('keydown',e=>{
    if(!reference.isConnected||e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('textarea,select,input:not([type=checkbox])'))return;
    if(e.key==='PageDown'){e.preventDefault();zeige(aktuell+1);}
    if(e.key==='PageUp'){e.preventDefault();zeige(aktuell-1);}
  });

  let schriftAuftrag=0;
  async function schriftSetzen(){
    stil=stilWahl==='auto'?KeilSchriften.stilFuerTafel(tafel):stilWahl;
    const wahlEpoche=stilWahl==='auto'&&tafel?KeilSchriften.epochenWahl(tafel,()=>{schriftSetzen();el('atfEpoche').querySelector('select')?.focus();}):null;
    el('atfEpoche').replaceChildren(...(wahlEpoche?[wahlEpoche]:[]));
    const auftrag=++schriftAuftrag;
    el('atfSchriftinfo').textContent='Schrift wird geladen …';
    const wahl=await KeilSchriften.waehlen(stil);
    if(auftrag!==schriftAuftrag)return;
    stapel=wahl.stapel;angezeigt=wahl.angezeigt;reference.style.setProperty('--keil',stapel);
    el('atfSchriftinfo').textContent=(stilWahl==='auto'?'Passend zur Sprache: '+KeilSchriften.STILE[stil].label+'. ':'')+wahl.hinweis;
    if(zeilen.length)zeige(aktuell);
  }
  el('atfSchrift').onchange=()=>{stilWahl=el('atfSchrift').value;schriftSetzen();merken();};
  function setzeGroesse(g){
    groesse=Math.min(3,Math.max(.6,Math.round(g*10)/10));
    reference.style.setProperty('--keilGroesse',groesse);
    el('atfGroesse').value=Math.round(groesse*100)+' %';
    el('atfKleiner').disabled=groesse<=.6;el('atfGroesser').disabled=groesse>=3;
  }
  el('atfKleiner').onclick=()=>{setzeGroesse(groesse-.2);merken();};
  el('atfGroesser').onclick=()=>{setzeGroesse(groesse+.2);merken();};

  async function dateiLesen(f){
    if(!f)return;
    if(/\.(ttf|otf|woff2?)$/i.test(f.name))return eigeneSchriften([f]);
    el('atfBeispiel').value='';
    if(laden(await f.text()))merken();
  }
  async function eigeneSchriften(dateien){
    for(const f of dateien){
      try{await KeilSchriften.eigeneDatei(f);}
      catch{fehler('Die Schrift '+f.name+' konnte nicht geladen werden.');}
    }
    schriftSetzen();
  }
  el('atfDatei').onchange=e=>{dateiLesen(e.target.files[0]);e.target.value='';};
  el('atfEigene').onchange=e=>{eigeneSchriften([...e.target.files]);e.target.value='';};
  el('atfBeispiel').onchange=e=>{if(e.target.value&&laden(atfBeispiele[e.target.value]))merken();};
  el('atfText').onchange=e=>{zeigeTafel(+e.target.value);merken();};
  let tippen=0;
  el('atfQuelltext').oninput=e=>{
    clearTimeout(tippen);
    tippen=setTimeout(()=>{el('atfBeispiel').value='';if(laden(e.target.value,{tafelIndex:tafeln.indexOf(tafel),zeile:aktuell}))merken();},400);
  };
  reference.addEventListener('dragover',e=>{e.preventDefault();reference.classList.add('ziehen');});
  reference.addEventListener('dragleave',e=>{if(!reference.contains(e.relatedTarget))reference.classList.remove('ziehen');});
  reference.addEventListener('drop',e=>{e.preventDefault();reference.classList.remove('ziehen');for(const f of e.dataTransfer.files)dateiLesen(f);});

  // Start: zuletzt geöffneter Text, sonst das Haustier-Beispiel.
  const alt=gemerkt();
  if(alt&&typeof alt.schrift==='string'&&(alt.schrift==='auto'||KeilSchriften.STILE[alt.schrift]))stilWahl=alt.schrift;
  el('atfSchrift').value=stilWahl;
  setzeGroesse(alt&&Number.isFinite(alt.groesse)?alt.groesse:1);
  if(!(alt&&typeof alt.text==='string'&&laden(alt.text,{tafelIndex:alt.tafel,zeile:alt.zeile}))){
    laden(atfBeispiele.haustiere);el('atfBeispiel').value='haustiere';
  }else el('atfBeispiel').value=Object.keys(atfBeispiele).find(k=>atfBeispiele[k]===text)||'';
  KeilSchriften.eigeneWiederholen().then(schriftSetzen);
  bereit=true;

  // Für die Umzeichnung auf der Tafel: aktuelle Zeile oder gewähltes Zeichen in der gewählten Schrift.
  function overlayText(){
    if(gewaehlt>=0){const s=zeichenDerZeile()[gewaehlt];return s?Atf.eintrag(s).uni:'';}
    return zeilen[aktuell]?Atf.zeichenText(zeilen[aktuell]):'';
  }
  // Keile der gezeigten Zeichen aus den Schriftumrissen (web/atf/keildaten.js), in den Koordinaten der Umzeichnung.
  // Es gibt sie für CuneiformOB und CuneiformNA. Andere Schriften zeichnen andere Keile.
  const datenZurSchrift=()=>({CuneiformOB:Keildaten.ob,CuneiformNA:Keildaten.na})[angezeigt];
  const schriftmass=()=>{const c=document.createElement('canvas').getContext('2d');c.font='100px '+stapel;return c;};
  function wedges(){
    const daten=datenZurSchrift();if(!daten)return null;
    const t=overlayText(),c=schriftmass(),breite=c.measureText(t||' ').width,w=Math.max(60,breite+40),f=100/daten.upm,keile=[],unsicher=[];
    let vorher='';
    for(const zeichen of t){
      const x0=w/2-breite/2+c.measureText(vorher).width,d=daten.z[zeichen];vorher+=zeichen;
      // Fehlende oder nur teilweise erkannte Zeichen nennt die Rückmeldung.
      if(zeichen!==' '&&!(d?.[0]>=95))unsicher.push(zeichen);
      for(let i=2;d&&i<d.length;i+=5){
        const [sx,sy,kx,ky,h]=d.slice(i,i+5),l=Math.hypot(sx-kx,sy-ky)||1,qx=-(sy-ky)/l*h,qy=(sx-kx)/l*h;
        keile.push({stellung:stellungVon(sx-kx,sy-ky,h/l),punkte:[[kx+qx,ky+qy],[kx-qx,ky-qy],[sx,sy]].map(([x,y])=>[x0+x*f,118-y*f])});
      }
    }
    return keile.length?{box:[0,0,w,160],keile,unsicher}:null;
  }
  // Kurze, breite Keile sind Winkelhaken. Sonst zählt die nächstliegende der vier Richtungen des Griffels.
  function stellungVon(dx,dy,schlank){
    if(schlank>.6)return 'd';
    const r=Math.atan2(dy,dx)*180/Math.PI,weit=s=>Math.abs((r-Griffel.stellungen[s].drehung+540)%360-180);
    return ['a','s','f','e'].sort((p,q)=>weit(p)-weit(q))[0];
  }
  function ohneKeile(){
    if(!datenZurSchrift())return 'Zur Schrift '+(angezeigt||'dieser Vorlage')+' gibt es keine Keildaten. Keile prüfen geht mit CuneiformOB und CuneiformNA, wählbar unter „Vorlage oder Schrift wechseln“.';
    return 'Zu diesen Zeichen gibt es keine Keildaten.';
  }
  return {
    wedges,ohneKeile,
    // Für die Tafeldatei: Text und Stelle.
    sichern:()=>({text,tafel:tafeln.indexOf(tafel),zeile:aktuell}),
    get schluessel(){return schluessel;},
    get zeile(){return zeilen[aktuell];},
    zeige,laden,
    drawOverlay(target){
      const t=overlayText()||' ',c=document.createElement('canvas').getContext('2d');
      c.font='100px '+stapel;
      const m=c.measureText(t),w=Math.max(60,m.width+40),h=160;
      target.replaceChildren();target.setAttribute('viewBox','0 0 '+w+' '+h);
      const node=svgNode('text',{x:w/2,y:118,'text-anchor':'middle','font-size':100,fill:'#2e2b25'});
      node.style.fontFamily=stapel;node.textContent=t;target.append(node);
      return w/h;
    },
    set onChange(callback){onEntryChange=callback;}
  };
}
