'use strict';
// Sprachwissen des ATF-Editors: Zeilen zerlegen (Syntaxfarben), Text prüfen, Vorschläge beim Tippen,
// Erklärungen für Tooltips und die Gliederung der Vorschau. Ohne DOM, also ohne Browser prüfbar:
// node web/atf-editor-test.mjs. Braucht web/atf/zeichenliste.js und web/atf/atf.js.
const AtfSprache=(()=>{
  const unten='₀₁₂₃₄₅₆₇₈₉';

  // Struktur (@…) mit deutscher Erklärung. Mit Zusatz: @column 1, @face a, @seal 1.
  const STRUKTUR={
    tablet:'Tafel',envelope:'Hülle',prism:'Prisma',bulla:'Bulle',object:'Objekt (anderer Träger)',fragment:'Fragment',
    obverse:'Vorderseite',reverse:'Rückseite',left:'linker Rand',right:'rechter Rand',top:'oberer Rand',bottom:'unterer Rand',
    edge:'Rand',face:'Fläche eines Prismas (mit Buchstabe)',surface:'Fläche',column:'Spalte (mit Nummer)',seal:'Siegel (mit Nummer)',
    h1:'Überschrift',h2:'Unterüberschrift',h3:'Zwischenüberschrift',catchline:'Stichzeile',colophon:'Kolophon',
    date:'Datum',docket:'Vermerk',signature:'Unterschrift',summary:'Zusammenfassung',witnesses:'Zeugen',
    'm=division':'Abschnitt','end':'Ende eines Abschnitts',translation:'Übersetzung (eigener Block)',label:'Beschriftung'
  };
  const MIT_ZUSATZ=new Set(['column','face','seal','fragment','surface','object','h1','h2','h3']);
  // Zustandsangaben ($ …), die Vorschläge anbieten. Weitere freie Angaben sind erlaubt.
  const ZUSTAND_VORSCHLAG=['beginning broken','rest broken','rest of obverse broken','rest of reverse broken',
    'beginning of obverse broken','beginning of reverse broken','1 line broken','n lines broken','blank space',
    'single ruling','double ruling','rest of column broken','obverse blank','reverse blank','seal impression'];
  const PROTOKOLL=[
    ['#atf: lang ','Sprache des Textes, etwa sux oder akk-x-neoass'],
    ['#atf: use unicode','Umschrift mit š, ṣ, ṭ und tiefgestellten Ziffern'],
    ['#tr.de: ','Deutsche Übersetzung der Zeile darüber'],
    ['#tr.en: ','Englische Übersetzung der Zeile darüber'],
    ['#note: ','Anmerkung'],
    ['#link: def ','Verweis auf einen anderen Text'],
    ['# ','Kommentar, erscheint nicht in der Vorschau']
  ];

  let liste=null,lesungenJe=null,lesungenAlle=null,namenAlle=null;
  // Lesungen und Zeichennamen aus der Oracc-Zeichenliste einmal ordnen.
  function vorbereiten(){
    if(liste)return;
    if(typeof Zeichenliste==='undefined')throw Error('Zeichenliste fehlt');
    liste=Zeichenliste;lesungenJe=liste.z.map(()=>[]);lesungenAlle=[];
    for(const e of liste.v.split('|')){
      const i=e.lastIndexOf(' '),key=e.slice(0,i),n=+e.slice(i+1);
      if(i<1||!lesungenJe[n])continue;
      lesungenJe[n].push(key);lesungenAlle.push({key,n,basis:key.replace(/\d+$|x$/,''),index:+(key.match(/(\d+)$/)||[0,0])[1]});
    }
    for(const l of lesungenJe)l.sort(nachLesung);
    lesungenAlle.sort((a,b)=>nachLesung(a.key,b.key));
    namenAlle=liste.z.map(([name,uni],n)=>({name,uni,n,ascii:asciiName(name)}));
  }
  function nachLesung(a,b){
    const ba=a.replace(/\d+$|x$/,''),bb=b.replace(/\d+$|x$/,'');
    if(ba!==bb)return ba<bb?-1:1;
    const ia=+(a.match(/(\d+)$/)||[0,0])[1],ib=+(b.match(/(\d+)$/)||[0,0])[1];
    return ia-ib||(a<b?-1:a>b?1:0);
  }
  // Zeichenname in ASCII-ATF: ŠEŠ → SZESZ, LU₂ → LU2.
  function asciiName(name){
    return name.replace(/[₀-₉]/g,c=>unten.indexOf(c)).replace(/Š/g,'SZ').replace(/š/g,'sz').replace(/Ṣ/g,'S,').replace(/ṣ/g,'s,')
      .replace(/Ṭ/g,'T,').replace(/ṭ/g,'t,').replace(/Ḫ/g,'H').replace(/ḫ/g,'h').replace(/Ŋ/g,'J').replace(/ŋ/g,'j');
  }
  // Lesung in Unicode-ATF wie bei Oracc: š, ṣ, ṭ, ŋ, tiefgestellte Indizes, h bleibt h.
  function unicodeLesung(key){
    return key.replace(/sz/g,'š').replace(/SZ/g,'Š').replace(/s,/g,'ṣ').replace(/S,/g,'Ṣ').replace(/t,/g,'ṭ').replace(/T,/g,'Ṭ')
      .replace(/j/g,'ŋ').replace(/J/g,'Ŋ').replace(/(\d+)$/,z=>[...z].map(d=>unten[d]).join(''));
  }
  const unicodeName=name=>name.replace(/(\d+)(?=$|[.&×|@~)+])/g,z=>[...z].map(d=>unten[d]).join(''))
    .replace(/SZ/g,'Š').replace(/S,/g,'Ṣ').replace(/T,/g,'Ṭ').replace(/J/g,'Ŋ');
  // Schreibt der Text schon in Unicode-ATF?
  const nutztUnicode=text=>/[šṣṭŋŠṢṬŊ₀-₉]/.test(text)||/^#atf:\s*use\s+unicode/m.test(text);

  // Alle Lesungen eines Zeichens, zur Anzeige: ša₃, ḫi.
  function lesungenVon(n){vorbereiten();return (lesungenJe[n]||[]).map(Atf.anzeige);}
  function zeichenNummer(name){vorbereiten();return liste.z.findIndex(z=>z[0]===name);}
  const codepunkte=uni=>[...uni].map(c=>'U+'+c.codePointAt(0).toString(16).toUpperCase()).join(' ');

  // ---- Zerlegen ----
  // Eine Zeile → {art, teile:[{text,k(lasse),…}]}. Die Texte der Teile ergeben zusammen genau die Zeile.
  function zerlegeZeile(zeile){
    const teile=[],t=(text,k,extra)=>{if(text)teile.push(Object.assign({text,k},extra));};
    let m;
    if(/^\s*$/.test(zeile)){t(zeile,'leer');return {art:'leer',teile};}
    if((m=zeile.match(/^(&)(\S*)(\s*=?\s*)(.*)$/))){
      t(m[1],'kopf');t(m[2],'kopfNr');t(m[3],'kopf');t(m[4],'kopfName');
      return {art:'kopf',teile,nummer:m[2],name:m[4].trim()};
    }
    if((m=zeile.match(/^(#atf:)(\s*)(lang)(\s+)(\S*)(.*)$/))){
      t(m[1],'protokoll');t(m[2],'');t(m[3],'protokoll');t(m[4],'');t(m[5],'sprache',{sprache:m[5]});t(m[6],'kommentar');
      return {art:'sprache',teile,sprache:m[5]};
    }
    if((m=zeile.match(/^(#tr\.)([\w-]+)(:)(.*)$/))){
      t(m[1],'protokoll');t(m[2],'protokoll',{trSprache:m[2]});t(m[3],'protokoll');t(m[4],'uebersetzung');
      return {art:'uebersetzung',teile,trSprache:m[2],text:m[4].trim()};
    }
    if(/^#atf:/.test(zeile)){t(zeile,'protokoll');return {art:'protokoll',teile};}
    if(/^(#|\/\/|>>|<<|\|\||==|\+\+)/.test(zeile)){t(zeile,'kommentar');return {art:'kommentar',teile};}
    if((m=zeile.match(/^(@)([\w=-]*)(.*)$/))){
      const wort=m[2].toLowerCase();
      t(m[1]+m[2],'struktur',{struktur:wort,bekannt:wort in STRUKTUR});t(m[3],'strukturZusatz');
      return {art:'struktur',teile,struktur:wort,zusatz:m[3].trim(),bekannt:wort in STRUKTUR};
    }
    if((m=zeile.match(/^(\$)(.*)$/))){t(m[1],'zustand');t(m[2],'zustandText');return {art:'zustand',teile,text:m[2].trim()};}
    if((m=zeile.match(/^(\s*)([^\s.]+\.)(\s+|$)(.*)$/))&&!/^[#@$&]/.test(m[2])){
      t(m[1],'');t(m[2],'nr');t(m[3],'');
      const start=teile.length;
      umschrift(m[4],teile);
      return {art:'zeile',teile,nr:m[2].slice(0,-1),umschrift:m[4],zeichenAb:start};
    }
    t(zeile,'unbekannt');
    return {art:'fremd',teile};
  }

  // Umschrift einer Zeile in Teile: Zeichen, Trenner, Klammern, Markierungen, Sprachwechsel.
  function umschrift(text,teile){
    let i=0,weg=false,det=false,logo=false;
    // Getilgt (<< … >>): der Schreiber hat zu viel geschrieben, die Zeichen gehören nicht zum Text.
    let getilgt=false;
    const t=(s,k,extra)=>{teile.push(Object.assign({text:s,k},extra,getilgt&&extra&&extra.zeichen?{getilgt:true}:{}));i+=s.length;};
    const an=re=>{re.lastIndex=i;const m=re.exec(text);return m&&m.index===i?m:null;};
    const R={
      raum:/\s+/y,sprachwechsel:/%[\w-]+/y,bruch:/\.\.\.|…/y,zusammen:/\|[^|\s]*\|?/y,
      zahl:/(?:\d+|n)\([^)\s]*\)?|\d+(?![\w(])/y,
      zeichen:/[^\s\-.{}+:|\[\]⸢⸣<>()#?!*_%,]+(?:,[^\s\-.{}+:|\[\]⸢⸣<>()#?!*_%,]+)*(?:(?<=[sStT]),)?(?:\([^)\s]*\)?)?/y,
      markierung:/[#?!*]+/y,trenner:/[-.+:]/y,spitz:/<<|>>|<|>/y
    };
    let wort=0;
    while(i<text.length){
      let m;const c=text[i];
      if((m=an(R.raum))){t(m[0],'');if(!det)wort++;continue;}
      if((m=an(R.sprachwechsel))){t(m[0],'sprache',{sprache:m[0].slice(1)});continue;}
      if(c==='_'){logo=!logo;t(c,'logoMarke');continue;}
      if(c==='['||c==='⸢'){if(c==='[')weg=true;t(c,'klammer');continue;}
      if(c===']'||c==='⸣'){if(c===']')weg=false;t(c,'klammer');continue;}
      if(c==='{'){det=true;t(c,'detKlammer');continue;}
      if(c==='}'){det=false;t(c,'detKlammer');continue;}
      if((m=an(R.bruch))){t(m[0],'bruch',{zeichen:true,weg:true,wort,roh:m[0]});continue;}
      if((m=an(R.zusammen))){t(m[0],det?'det':'logo',{zeichen:true,weg,wort,roh:m[0],det,logo});flags();continue;}
      if((m=an(R.zahl))){t(m[0],'zahl',{zeichen:true,weg,wort,roh:m[0],det});flags();continue;}
      if((m=an(R.zeichen))){
        const roh=m[0],k=/^[xX]$/.test(roh)?'unlesbar':det?'det':/^[A-ZŠṢṬḪŊ]/.test(roh)||logo?'logo':'lesung';
        t(roh,k,{zeichen:true,weg,wort,roh,det,logo});flags();continue;
      }
      if((m=an(R.markierung))){t(m[0],'markierung');continue;}
      if((m=an(R.trenner))){t(m[0],det?'detKlammer':'trenner');continue;}
      if((m=an(R.spitz))){if(m[0]==='<<')getilgt=true;t(m[0],'klammer');if(m[0]==='>>')getilgt=false;continue;}
      t(c,'unbekannt');
    }
    // Markierungen direkt am Zeichen (# beschädigt, ? unsicher, ! korrigiert, * Kollation) gehören zu ihm.
    function flags(){
      const z=teile[teile.length-1];
      const m=an(R.markierung);
      if(m){z.beschaedigt=m[0].includes('#');z.unsicher=m[0].includes('?');z.korrigiert=m[0].includes('!');t(m[0],'markierung');}
    }
  }

  // Ein Zeichen-Teil → Eintrag der Zeichenliste {treffer:{name,uni}, uni} oder treffer null.
  function nachschlagen(teil){
    if(teil.k==='bruch'||teil.k==='unlesbar')return {treffer:null,uni:''};
    const roh=teil.roh.replace(/[⸢⸣]/g,'');
    let z;
    try{z=Atf.liesZeile(teil.det?'{'+roh+'}':roh).flat()[0];}catch{z=null;}
    if(!z)return {treffer:null,uni:''};
    const e=Atf.eintrag(z);
    return {treffer:e.treffer,uni:e.uni,z};
  }

  // Eine Zeile zerlegen, Spalten setzen und, bei Umschriftzeilen, jedes Zeichen nachschlagen und die Zeile für sich
  // prüfen. Das Ergebnis hängt nur vom Zeilentext ab und bleibt zwischengespeichert: Beim Tippen rechnet der Editor
  // so nur die geänderte Zeile neu.
  const vorbereitet=new Map();
  function zeileVorbereitet(text){
    let z=vorbereitet.get(text);
    if(z)return z;
    z=zerlegeZeile(text);
    let pos=0;for(const teil of z.teile){teil.spalte=pos;pos+=teil.text.length;}
    const lokal=z.lokal=[];
    const hinweis=(art,meldung,teil)=>lokal.push({art,meldung,spalte:teil?teil.spalte:0,laenge:teil?teil.text.length:text.length});
    if(z.art==='zeile'){
      let offen=0,det=0;
      for(const teil of z.teile){
        if(teil.text==='[')offen++;if(teil.text===']'){if(!offen)hinweis('hinweis','Schließende Klammer ] ohne öffnende [.',teil);else offen--;}
        if(teil.text==='{')det++;if(teil.text==='}')det--;
        if(teil.k==='unbekannt')hinweis('fehler','Unerwartetes Zeichen „'+teil.text+'“.',teil);
        if(!teil.zeichen)continue;
        const e=nachschlagen(teil);teil.eintrag=e;
        if(teil.k==='zahl'&&/^\d+$/.test(teil.roh)&&+teil.roh>=60){
          const z=Atf.sechziger(+teil.roh);
          hinweis('hinweis',z?'Die Zahl '+teil.roh+' steht als 60er-Zahl da: '+z.join(' ')+'. So geschrieben ist sie eindeutig.':'Die Zahl '+teil.roh+' ist zu groß für die Darstellung.',teil);
        }
        if(!e.treffer&&!['bruch','unlesbar'].includes(teil.k)&&!(teil.k==='zahl'&&/^n\(/.test(teil.roh))){
          hinweis('fehler',(teil.k==='logo'?'Zeichenname':'Lesung')+' „'+teil.roh+'“ steht nicht in der Zeichenliste.',teil);
          teil.k+=' unbekannt';
        }
      }
      if(offen)hinweis('hinweis','Eckige Klammer [ ist in dieser Zeile nicht geschlossen.');
      if(det)hinweis('fehler','Geschweifte Klammer { ist nicht geschlossen.');
      if(!z.umschrift.trim())hinweis('hinweis','Die Zeile hat noch keine Umschrift.');
    }
    if(vorbereitet.size>20000)vorbereitet.clear();
    vorbereitet.set(text,z);
    return z;
  }

  // Den ganzen Text zerlegen und prüfen. Liefert Zeilen, Hinweise und die Gliederung für die Vorschau.
  function analysiere(text){
    vorbereiten();
    const zeilen=String(text).split('\n').map(z=>z.replace(/\r$/,''));
    const ergebnis=zeilen.map(zeileVorbereitet);
    const hinweise=[],tafeln=[];
    const hinweis=(zeile,art,meldung,teil)=>hinweise.push({zeile,art,meldung,spalte:teil?teil.spalte:0,laenge:teil?teil.text.length:zeilen[zeile].length});
    let tafel=null,seite='',spalte='',letzte=null,nummern=new Set();
    const neueTafel=(nummer,name,zeile)=>{tafel={nummer,name,sprache:'',teile:[],zeile};tafeln.push(tafel);seite='';spalte='';letzte=null;nummern=new Set();};
    for(const [n,z] of ergebnis.entries()){
      if(z.art==='kopf'){
        neueTafel(z.nummer,z.name,n);
        // X mit zwölf Ziffern vergibt der Satzbaukasten.
        if(!/^(?:[PQ]\d{6}|X\d{6}(?:\d{6})?)$/.test(z.nummer))hinweis(n,'hinweis','Die Textnummer hat meist die Form P123456, Q123456 oder X000001.',z.teile[1]);
        if(tafeln.some(t=>t!==tafel&&t.nummer===z.nummer))hinweis(n,'hinweis','Die Nummer '+z.nummer+' kommt schon vor. Beide Texte lägen in der Schreib-App auf derselben Tafel.',z.teile[1]);
        if(!z.name)hinweis(n,'hinweis','Nach der Nummer folgt „= Name des Textes“.');
        continue;
      }
      if(z.art==='leer'||z.art==='kommentar'||z.art==='protokoll')continue;
      if(!tafel){
        neueTafel('','',n);
        hinweis(n,'hinweis','Ein ATF-Text beginnt mit einer Kopfzeile wie „&X000001 = Name“.');
      }
      if(z.art==='sprache'){
        tafel.sprache=z.sprache;
        if(!(z.sprache in Atf.SPRACHE))hinweis(n,'hinweis','Unbekannter Sprachcode „'+z.sprache+'“. Üblich sind etwa sux, akk, akk-x-oldbab, akk-x-neoass.',z.teile.find(t=>t.k==='sprache'));
        continue;
      }
      if(z.art==='struktur'){
        if(!z.bekannt){hinweis(n,'fehler','Unbekannte Angabe „@'+z.struktur+'“.',z.teile[0]);continue;}
        if(z.struktur==='column'){spalte='Spalte '+z.zusatz;tafel.teile.push({art:'seite',text:(seite||'Tafel')+' · '+spalte,zeile:n});nummern=new Set();}
        else if(Atf.SEITEN[z.struktur]&&!['tablet','object','envelope'].includes(z.struktur)){
          seite=Atf.SEITEN[z.struktur];spalte='';tafel.teile.push({art:'seite',text:seite,zeile:n});nummern=new Set();
        }else if(/^h\d$/.test(z.struktur))tafel.teile.push({art:'ueberschrift',text:z.zusatz,zeile:n});
        continue;
      }
      if(z.art==='zustand'){tafel.teile.push({art:'zustand',text:zustandDeutsch(z.text),zeile:n});continue;}
      if(z.art==='uebersetzung'){
        if(!letzte)hinweis(n,'hinweis','Eine Übersetzung gehört unter eine nummerierte Zeile.');
        else letzte.uebersetzungen[z.trSprache]=(letzte.uebersetzungen[z.trSprache]?letzte.uebersetzungen[z.trSprache]+' ':'')+z.text;
        continue;
      }
      if(z.art==='fremd'){hinweis(n,'fehler','Diese Zeile ist kein ATF. Umschriftzeilen beginnen mit einer Nummer und Punkt, etwa „1. “.');continue;}
      // Nummerierte Zeile
      if(nummern.has(z.nr))hinweis(n,'hinweis','Zeilennummer '+z.nr+'. kommt auf dieser Seite schon vor.',z.teile.find(t=>t.k==='nr'));
      nummern.add(z.nr);
      for(const h of z.lokal)hinweise.push(Object.assign({zeile:n},h));
      letzte={art:'zeile',nr:z.nr,zeile:n,seite,spalte,teile:z.teile,zeichenAb:z.zeichenAb,uebersetzungen:{}};
      tafel.teile.push(letzte);
    }
    for(const t of tafeln)for(const teil of t.teile)if(teil.art==='zeile'){
      const u=teil.uebersetzungen;teil.uebersetzung=u.de||u.en||Object.values(u)[0]||'';
    }
    hinweise.sort((a,b)=>a.zeile-b.zeile||a.spalte-b.spalte);
    return {zeilen:ergebnis,hinweise,tafeln};
  }
  function zustandDeutsch(text){
    const t=text.replace(/^\(|\)$/g,'').trim(),k=t.toLowerCase();
    if(Atf.ZUSTAND[k])return Atf.ZUSTAND[k];
    let m;
    if((m=k.match(/^(\d+|n|a few|several)\s+lines?\s+(broken|missing|blank|erased)$/))){
      const zahl={n:'einige','a few':'einige',several:'mehrere'}[m[1]]||m[1];
      return zahl+(zahl==='1'?' Zeile ':' Zeilen ')+{broken:'weggebrochen',missing:'fehlen',blank:'frei',erased:'getilgt'}[m[2]];
    }
    if(k==='seal impression')return 'Siegelabrollung';
    return t;
  }

  // Unicode-Keilschrift eines Zeichen-Teils; leer, wenn weggebrochen oder unbekannt.
  const keilVon=teil=>teil.weg||teil.getilgt?'':(teil.eintrag||nachschlagen(teil)).uni;

  // ---- Vorschläge ----
  // Was steht vor der Schreibmarke? Liefert {von,bis,art,praefix} oder null.
  function kontext(text,pos){
    const anfang=text.lastIndexOf('\n',pos-1)+1;
    const vorher=text.slice(anfang,pos);
    let ende=text.indexOf('\n',pos);if(ende<0)ende=text.length;
    const rest=text.slice(pos,ende);
    let m;
    if((m=vorher.match(/^@[\w=-]*$/)))return {art:'struktur',von:anfang,bis:pos+(rest.match(/^[\w=-]*/)[0].length),praefix:m[0].slice(1)};
    if((m=vorher.match(/^\$\s*([^]*)$/)))return {art:'zustand',von:anfang,bis:ende,praefix:m[1]};
    if((m=vorher.match(/^#atf:\s*lang\s+([\w-]*)$/)))return {art:'sprache',von:pos-m[1].length,bis:pos+(rest.match(/^[\w-]*/)[0].length),praefix:m[1]};
    if((m=vorher.match(/^#[\w.: -]*$/))&&!/^#tr\.[\w-]+:\s/.test(vorher)&&!/^#atf:\s*lang\s/.test(vorher))
      return {art:'protokoll',von:anfang,bis:pos+(rest.match(/^[\w.: -]*/)[0].length),praefix:m[0]};
    const zeile=vorher.match(/^\s*[^\s.#@$&]+\.\s+(.*)$/);
    if(!zeile)return null;
    const u=zeile[1];
    if((m=u.match(/%([\w-]*)$/)))return {art:'sprache',von:pos-m[1].length,bis:pos+(rest.match(/^[\w-]*/)[0].length),praefix:m[1]};
    m=u.match(/[^\s\-.{}+:|\[\]⸢⸣<>()#?!*_%]*$/);
    const praefix=m[0];
    const det=/\{[^}]*$/.test(u);
    if(!praefix&&!det)return null;
    if(/^\d/.test(praefix))return null;
    const weiter=rest.match(/^[^\s\-.{}+:|\[\]⸢⸣<>()#?!*_%]*/)[0];
    return {art:det?'det':/^[A-ZŠṢṬḪŊ|]/.test(praefix)?'name':'lesung',von:pos-praefix.length,bis:pos+weiter.length,praefix};
  }

  // Vorschläge für die Schreibmarke. unicode: Lesungen mit š und ₂ einsetzen, sonst ASCII (sz, 2).
  function vorschlaege(text,pos,{unicode=false,max=60}={}){
    vorbereiten();
    const k=kontext(text,pos);if(!k)return null;
    const p=k.praefix,liste=[];
    if(k.art==='struktur'){
      for(const [w,erkl] of Object.entries(STRUKTUR))if(w.startsWith(p.toLowerCase()))
        liste.push({einfuegen:'@'+w+(MIT_ZUSATZ.has(w)?' ':''),anzeige:'@'+w,info:erkl});
    }else if(k.art==='zustand'){
      const q=p.toLowerCase().trim();
      for(const z of ZUSTAND_VORSCHLAG)if(z.startsWith(q)||(q.length>1&&z.includes(q)))liste.push({einfuegen:'$ '+z,anzeige:'$ '+z,info:zustandDeutsch(z)});
    }else if(k.art==='protokoll'){
      for(const [w,erkl] of PROTOKOLL)if(w.startsWith(p)&&w!==p)liste.push({einfuegen:w,anzeige:w.trim(),info:erkl});
    }else if(k.art==='sprache'){
      for(const [c,name] of Object.entries(Atf.SPRACHE))if(c.startsWith(p.toLowerCase()))liste.push({einfuegen:c,anzeige:c,info:name});
    }else if(k.art==='det'){
      const q=Atf.schluessel(p);
      for(const [d,bed] of Object.entries(Atf.DEUTEZEICHEN))if(d.startsWith(q)){
        const t=Atf.nachschlagen(d);
        liste.push({einfuegen:unicode?unicodeLesung(d):d,anzeige:Atf.anzeige(d),glyph:t?t.uni:'',name:t?Atf.anzeige(t.name):'',info:'Deutezeichen: '+bed});
      }
      if(liste.length<max)lesungenSuchen(q,liste,max,unicode,true);
    }else if(k.art==='name'){
      const q=asciiName(p).toUpperCase(),gleich=[],anfang=[];
      for(const z of namenAlle){
        const a=z.ascii.toUpperCase();
        if(a===q)gleich.push(z);else if(a.startsWith(q)||(q.startsWith('|')?false:a.startsWith('|'+q)))anfang.push(z);
      }
      anfang.sort((a,b)=>a.name.length-b.name.length||nachLesung(a.ascii,b.ascii));
      for(const z of [...gleich,...anfang].slice(0,max))
        liste.push({einfuegen:unicode?z.name:z.ascii,anzeige:z.name,glyph:z.uni,name:z.name,info:lesungenJe[z.n].slice(0,6).map(Atf.anzeige).join(', ')});
    }else{
      lesungenSuchen(Atf.schluessel(p),liste,max,unicode,false);
    }
    if(!liste.length)return null;
    return {von:k.von,bis:k.bis,art:k.art,praefix:p,liste:liste.slice(0,max)};
  }
  function lesungenSuchen(q,liste,max,unicode,det){
    if(!q)return;
    const gleich=[],anfang=[];
    for(const l of lesungenAlle){if(l.key===q)gleich.push(l);else if(l.key.startsWith(q))anfang.push(l);}
    // Kurze, häufige Formen zuerst: Grundform, dann nach Index.
    anfang.sort((a,b)=>a.basis.length-b.basis.length||nachLesung(a.key,b.key));
    for(const l of [...gleich,...anfang]){
      if(liste.length>=max)break;
      if(det&&liste.some(v=>v.einfuegen===(unicode?unicodeLesung(l.key):l.key)))continue;
      const z=liste_z(l.n);
      liste.push({einfuegen:unicode?unicodeLesung(l.key):l.key,anzeige:Atf.anzeige(l.key),glyph:z[1],name:Atf.anzeige(z[0]),
        info:'Zeichen '+Atf.anzeige(z[0])});
    }
  }
  const liste_z=n=>liste.z[n];

  // ---- Erklärungen für Tooltips ----
  // Ein Teil einer zerlegten Zeile → {titel, glyph, zeilen:[…]} oder null.
  function erklaere(teil,zeile){
    if(!teil)return null;
    const k=teil.k.split(' ')[0];
    if(teil.zeichen){
      const e=teil.eintrag||nachschlagen(teil);
      if(k==='bruch')return {titel:'Weggebrochen',zeilen:['… steht für eine Lücke unbekannter Länge.']};
      if(k==='unlesbar')return {titel:'x · unlesbares Zeichen',zeilen:['Ein Zeichen ist zu sehen, aber nicht zu lesen.']};
      const zeilen=[],t=e.treffer;
      let titel=k==='zahl'?'Zahl '+teil.roh:k==='det'?'Deutezeichen '+Atf.anzeige(Atf.schluessel(teil.roh)):Atf.anzeige(/^[A-Z|]/.test(teil.roh)?teil.roh:Atf.schluessel(teil.roh));
      if(k==='zahl'&&/^\d+$/.test(teil.roh)&&+teil.roh>9){const z=Atf.sechziger(+teil.roh);if(z)zeilen.push('Im 60er-System: '+z.join(' '));}
      if(k==='det'){const b=Atf.DEUTEZEICHEN[Atf.schluessel(teil.roh)];if(b)zeilen.push('Bestimmt das folgende Wort als: '+b+'. Wird nicht gesprochen.');}
      if(teil.logo&&k!=='det')zeilen.push('Logogramm (Wortzeichen) im akkadischen Text.');
      else if(k==='logo')zeilen.push('Zeichenname oder Logogramm.');
      if(t){
        const n=zeichenNummer(t.name);
        zeilen.push('Zeichen: '+Atf.anzeige(t.name)+(e.uni?' · '+codepunkte(e.uni):''));
        const andere=n>=0?lesungenVon(n):[];
        if(andere.length)zeilen.push('Lesungen: '+andere.slice(0,14).join(', ')+(andere.length>14?' … ('+andere.length+')':''));
      }else zeilen.push('Nicht in der Zeichenliste. Schreibweise prüfen.');
      if(teil.weg)zeilen.push('Weggebrochen: steht in [ ].');
      if(teil.getilgt)zeilen.push('Getilgt: steht in << >> und fehlt in Vorschau und Schreib-App.');
      if(teil.beschaedigt)zeilen.push('# beschädigt.');
      if(teil.unsicher)zeilen.push('? Lesung unsicher.');
      if(teil.korrigiert)zeilen.push('! vom Bearbeiter korrigiert.');
      return {titel,glyph:e.uni,zeilen,fehler:!t};
    }
    switch(k){
      case 'nr':return {titel:'Zeilennummer '+teil.text,zeilen:['Nummer der Zeile auf dieser Seite. Danach folgt die Umschrift.']};
      case 'struktur':return teil.bekannt?{titel:teil.text,zeilen:[STRUKTUR[teil.struktur]]}:{titel:teil.text,zeilen:['Unbekannte Angabe. Bekannt sind etwa @obverse, @reverse, @column 1.'],fehler:true};
      case 'zustand':case 'zustandText':return {titel:'Zustand',zeilen:[zeile&&zeile.text?zustandDeutsch(zeile.text):'Beschreibt den Zustand der Tafel, etwa „rest broken“.']};
      case 'kopf':case 'kopfNr':case 'kopfName':return {titel:'Kopfzeile',zeilen:['Beginnt einen Text: & Nummer = Name.','Jeder Text hat in der Schreib-App seine eigene Tafel.']};
      case 'sprache':return {titel:'Sprache '+teil.sprache,zeilen:[Atf.SPRACHE[teil.sprache]||'Unbekannter Sprachcode']};
      case 'uebersetzung':return {titel:'Übersetzung',zeilen:['Gehört zur nummerierten Zeile darüber. Die Vorschau zeigt Deutsch vor Englisch.']};
      case 'protokoll':return {titel:'Angabe für den ganzen Text',zeilen:['#atf: lang wählt die Sprache, #tr.de: eine Übersetzung.']};
      case 'kommentar':return {titel:'Kommentar',zeilen:['Erscheint nicht in der Vorschau.']};
      case 'klammer':return {titel:teil.text,zeilen:[{'[':'Beginn einer Lücke (weggebrochen).',']':'Ende einer Lücke.','⸢':'Beginn eines beschädigten Bereichs.','⸣':'Ende eines beschädigten Bereichs.','<':'Vom Schreiber ausgelassen, ergänzt.','>':'Ende der Ergänzung.','<<':'Vom Schreiber zu viel geschrieben, zu tilgen.','>>':'Ende der Tilgung.'}[teil.text]||'Klammer']};
      case 'markierung':return {titel:teil.text,zeilen:[...teil.text].map(c=>({'#':'# beschädigt','?':'? unsicher','!':'! korrigiert','*':'* kollationiert'}[c]))};
      case 'trenner':return {titel:teil.text,zeilen:[{'-':'Trennt Zeichen innerhalb eines Wortes.','.':'Trennt Teile eines Logogramms.','+':'Verbindet Zeichen eines Logogramms.',':':'Trennt Zeichen, Reihenfolge unsicher.'}[teil.text]]};
      case 'logoMarke':return {titel:'_ … _',zeilen:['Sumerisches Wortzeichen (Logogramm) im akkadischen Text.']};
      case 'detKlammer':return {titel:'{ … }',zeilen:['Deutezeichen: bestimmt die Wortart, wird nicht gesprochen.']};
      case 'unbekannt':return {titel:'Unbekannt',zeilen:['Kein gültiges ATF an dieser Stelle.'],fehler:true};
    }
    return null;
  }

  // Umschrift zur Anzeige in der Vorschau: Lesungen mit Diakritika, Zeichen und Klammern wie getippt.
  function umschriftAnzeige(teile){
    return teile.map(teil=>{
      if(!teil.zeichen||['bruch','unlesbar'].includes(teil.k.split(' ')[0]))return teil.k==='logoMarke'?'':teil.text;
      const k=teil.k.split(' ')[0];
      if(k==='zahl')return Atf.anzeige(teil.roh.replace(/\(([^)]*)\)/,(_,b)=>'('+(/^[a-z]/.test(b)?Atf.schluessel(b):b)+')'));
      if(k==='logo'||/^[A-Z|]/.test(teil.roh))return Atf.anzeige(teil.roh);
      return Atf.anzeige(Atf.schluessel(teil.roh.replace(/\(([^)]*)\)$/,'')))+(teil.roh.match(/\([^)]*\)$/)||[''])[0];
    }).join('');
  }

  return {vorbereiten,zerlegeZeile,analysiere,vorschlaege,kontext,erklaere,keilVon,nachschlagen,umschriftAnzeige,
    lesungenVon,codepunkte,nutztUnicode,unicodeLesung,unicodeName,asciiName,zustandDeutsch,STRUKTUR};
})();
