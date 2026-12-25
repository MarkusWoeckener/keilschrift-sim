'use strict';
// Keilschrift-Schriften der ATF-Vorlage. Eingebettet sind nur Schriften unter der SIL Open Font License,
// unverändert (web/schriften/LIESMICH.md). Sie werden erst geladen, wenn eine ATF-Vorlage sie braucht.
// In der Einzeldatei liegen sie gzip-komprimiert als Base64 in Datenblöcken mit der id „schriftdaten-…“.
// Schriften von Sylvie Vanséveren (Santakku, Assurbanipal, Esagil, Ullikummi) nutzt die Seite nur, wenn sie
// installiert sind oder selbst geladen wurden.
const KeilSchriften=(()=>{
  const FREI={
    noto:{familie:'Keil Noto',name:'Noto Sans Cuneiform',datei:'noto-sans-cuneiform-cuneiform-400-normal.woff2'},
    ob:{familie:'Keil OB',name:'CuneiformOB',datei:'CuneiformOB.ttf'},
    na:{familie:'Keil NA',name:'CuneiformNA',datei:'CuneiformNA.ttf'},
    composite:{familie:'Keil Composite',name:'CuneiformComposite',datei:'CuneiformComposite.ttf'}
  };
  const STILE={
    ob:{label:'Altbabylonisch',wunsch:['Santakku','Santakku M','SantakkuM'],frei:'ob'},
    obm:{label:'Altbabylonisch, monumental',wunsch:['SantakkuM','Santakku M'],frei:'ob'},
    ur3:{label:'Ur III, sumerisch',wunsch:[],frei:'composite'},
    na:{label:'Neuassyrisch',wunsch:['Assurbanipal'],frei:'na'},
    nb:{label:'Neubabylonisch',wunsch:['Esagil'],frei:'na'},
    hit:{label:'Hethitisch',wunsch:['Ullikummi A','UllikummiA','Ullikummi B','Ullikummi C'],frei:'ob'},
    segoe:{label:'Segoe UI Historic (Windows)',wunsch:['Segoe UI Historic'],frei:null},
    noto:{label:'Noto Sans Cuneiform',wunsch:[],frei:null}
  };
  const geladen=new Map();
  async function eingebettet(id){
    if(document.readyState==='loading')await new Promise(ok=>document.addEventListener('DOMContentLoaded',ok,{once:true}));
    const el=document.getElementById('schriftdaten-'+id);
    if(!el)return null;
    const bin=atob(el.textContent.trim()),bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  // Eine freie Schrift laden. Klappt es nicht, bleibt die nächste Schrift im Stapel.
  function laden(id){
    if(!geladen.has(id)){
      const f=FREI[id];
      geladen.set(id,(async()=>{
        const daten=await eingebettet(id);
        const face=new FontFace(f.familie,daten||'url("schriften/'+f.datei+'")');
        await face.load();document.fonts.add(face);return true;
      })().catch(()=>false));
    }
    return geladen.get(id);
  }

  // Selbst geladene Schriften: Name aus der Datei → FontFace. Sie bleiben nur in diesem Browser (IndexedDB).
  const eigene=new Map();
  const eigeneName=datei=>datei.replace(/\.(ttf|otf|woff2?)$/i,'').replace(/[-_ ]?(regular|normal)$/i,'');
  const kurz=name=>name.toLowerCase().replace(/[\s_-]+/g,'');
  async function eigeneAnmelden(name,daten){
    const face=new FontFace('Eigen '+name,daten);await face.load();document.fonts.add(face);eigene.set(kurz(name),'Eigen '+name);
  }
  function db(){
    return new Promise((ok,fehler)=>{
      const r=indexedDB.open('keilschrift-schriften',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>fehler(r.error);
    });
  }
  const anfrage=r=>new Promise((ok,fehler)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>fehler(r.error);});
  async function eigeneWiederholen(){
    try{
      const d=await db(),st=d.transaction('s').objectStore('s');
      const [keys,werte]=await Promise.all([anfrage(st.getAllKeys()),anfrage(st.getAll())]);
      for(const [i,k] of keys.entries()){try{await eigeneAnmelden(k,werte[i]);}catch{}}
    }catch{}
  }
  // Schriftdatei des Nutzers laden und für spätere Besuche im Browser behalten. Wirft bei ungültiger Datei.
  async function eigeneDatei(datei){
    const daten=await datei.arrayBuffer(),name=eigeneName(datei.name);
    await eigeneAnmelden(name,daten);
    try{const d=await db();d.transaction('s','readwrite').objectStore('s').put(daten,name);}catch{}
    return name;
  }
  // Ist eine Schrift installiert? Gleiche Breite mit zwei verschiedenen Ersatzschriften heißt: die Schrift selbst zeichnet.
  function installiert(familie){
    const c=document.createElement('canvas').getContext('2d'),t='𒀭𒈗𒁹𒋻𒄑';
    c.font='60px "'+familie+'",monospace';const a=c.measureText(t).width;
    c.font='60px "'+familie+'",serif';const b=c.measureText(t).width;
    c.font='60px monospace';const m=c.measureText(t).width;
    return a===b&&a!==m;
  }
  function finde(familie){
    const k=kurz(familie);
    if(eigene.has(k))return {css:eigene.get(k),name:familie+' (selbst geladen)'};
    return installiert(familie)?{css:familie,name:familie}:null;
  }
  // Schriftstapel für einen Stil: gewünschte Schrift, falls vorhanden, sonst die freie Ersatzschrift, zuletzt Noto.
  async function waehlen(stil){
    const sch=STILE[stil]||STILE.noto;
    await Promise.all([laden('noto'),sch.frei&&laden(sch.frei)]);
    let treffer=null;for(const f of sch.wunsch){treffer=finde(f);if(treffer)break;}
    const frei=sch.frei&&FREI[sch.frei];
    const stapel=[treffer&&treffer.css,frei&&frei.familie,FREI.noto.familie].filter(Boolean).map(f=>'"'+f+'"').join(',')+',sans-serif';
    const angezeigt=treffer?treffer.name:frei?frei.name:FREI.noto.name;
    let hinweis='Angezeigt wird '+angezeigt+'.';
    if(!treffer&&sch.wunsch.length&&stil!=='segoe')hinweis+=' '+sch.wunsch[0]+' ist nicht installiert, deshalb die freie Ersatzschrift.';
    if(stil==='segoe'&&!treffer)hinweis='Segoe UI Historic wurde nicht gefunden, angezeigt wird Noto Sans Cuneiform.';
    return {stapel,angezeigt,hinweis};
  }
  // Schrift eines Textes. Nennt er keine Epoche (nur „akk“), gilt die eigene Wahl zu seiner Nummer, dann die aus dem
  // Namen erkannte Epoche, sonst Neuassyrisch. Die Wahl teilen sich Schreib-App und ATF-Editor.
  const epochenSpeicher='atf-epochen-v1',EPOCHEN=['ob','na','nb'];
  let epochen={};
  function epochenLesen(){
    try{const v=JSON.parse(localStorage.getItem(epochenSpeicher));if(v&&typeof v==='object')epochen=v;}catch{}
    return epochen;
  }
  const gewaehlteEpoche=tafel=>{const e=epochenLesen()[tafel.nummer||'ohne'];return EPOCHEN.includes(e)?e:'';};
  function stilFuerTafel(tafel){
    if(!Atf.ohneEpoche(tafel))return Atf.stilFuerSprache(tafel&&tafel.sprache);
    return gewaehlteEpoche(tafel)||Atf.stilAusName(tafel)||Atf.stilFuerSprache(tafel.sprache);
  }
  // Auswahl der Epoche für einen Text ohne Angabe, sonst null.
  function epochenWahl(tafel,aendern){
    if(!Atf.ohneEpoche(tafel))return null;
    const eigene=gewaehlteEpoche(tafel),erkannt=Atf.stilAusName(tafel),auto=STILE[erkannt||Atf.stilFuerSprache(tafel.sprache)].label;
    const p=document.createElement('p'),l=document.createElement('label'),s=document.createElement('select'),info=document.createElement('span');
    p.className='epoche';l.className='atfWahl';
    s.append(new Option(erkannt?auto+' (am Namen erkannt)':'Bitte wählen',''),...EPOCHEN.map(id=>new Option(STILE[id].label,id)));
    s.value=eigene;
    s.onchange=()=>{
      epochenLesen();if(s.value)epochen[tafel.nummer||'ohne']=s.value;else delete epochen[tafel.nummer||'ohne'];
      try{localStorage.setItem(epochenSpeicher,JSON.stringify(epochen));}catch{}
      aendern();
    };
    info.textContent=eigene||erkannt?'':'Der Text nennt keine Epoche. Gezeigt wird '+auto+'.';
    l.append('Epoche der Schrift ',s);p.append(l,' ',info);
    return p;
  }
  return {FREI,STILE,stilFuerTafel,epochenWahl,laden,waehlen,eigeneDatei,eigeneWiederholen};
})();
