'use strict';
// ATF-Editor: Text mit Syntaxfarben, Vorschlägen, Tooltips und Vorschau in Keilschrift.
// Öffnet, ändert und speichert ATF-Dateien. Der Text bleibt zusätzlich im Browser (atf-editor-v1).
// Das Sprachwissen steckt in web/atf/editorsprache.js, die Schriften in web/atf/schriften.js.
const atfEditor=(()=>{
  const byId=id=>document.getElementById(id);
  const ta=byId('quelltext'),farben=byId('farben'),rand=byId('rand'),flaeche=byId('editor'),liste=byId('vorschlaege');
  const tipp=byId('tipp'),vorschau=byId('vorschau'),inhalt=byId('vorschauInhalt');
  const speicher='atf-editor-v1',ansicht='ansicht-v1',appSpeicher='atf-vorlage-v1';
  // Jeder neue Text bekommt eine eigene Nummer aus Datum und Uhrzeit (X + JJMMTTSSMMSS). An der Nummer hängt in der
  // Schreib-App die Tontafel: Mit gleicher Nummer lägen zwei Texte auf derselben Tafel.
  let letzteZeit=0;
  function neuerText(){
    letzteZeit=Math.max(Date.now(),letzteZeit+1000);
    const d=new Date(letzteZeit),zwei=n=>String(n).padStart(2,'0');
    const nummer='X'+[d.getFullYear()%100,d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds()].map(zwei).join('');
    return `&${nummer} = Neuer Text\n#atf: lang sux\n@tablet\n@obverse\n1. \n`;
  }
  const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  let einstellungen={einfuegen:'auto',textGroesse:18,keilGroesse:1,schrift:'auto',zeig:{keil:true,umschrift:true,namen:false,uebersetzung:true}};
  let datei={name:'',handle:null,kennung:'',zeilenende:'\n'},geaendert=false,analyse=null,zh=27;

  // ---- Speicher im Browser ----
  function lesen(key){try{const v=JSON.parse(localStorage.getItem(key));return v&&typeof v==='object'?v:null;}catch{return null;}}
  function schreiben(key,wert){try{localStorage.setItem(key,JSON.stringify(wert));return true;}catch{return false;}}
  let merkenTimer=0;
  const sofortMerken=()=>{
    clearTimeout(merkenTimer);
    return schreiben(speicher,{text:ta.value,name:datei.name,zeilenende:datei.zeilenende,kennung:datei.kennung,geaendert,einstellungen,marke:ta.selectionStart});
  };
  function merken(){clearTimeout(merkenTimer);merkenTimer=setTimeout(sofortMerken,300);}
  // Der Zugriff auf die geöffnete Datei übersteht den Wechsel zur Startseite oder Schreib-App: Er liegt in der
  // Browser-Datenbank, die Kennung im gemerkten Text sagt, ob er zu ihm gehört. Vor dem Schreiben fragt der Browser.
  function dateiablage(modus,tun){
    return new Promise((ok,fehler)=>{
      const r=indexedDB.open('atf-editor-datei',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('datei');
      r.onerror=()=>fehler(r.error);
      r.onsuccess=()=>{
        const db=r.result;
        try{
          const t=db.transaction('datei',modus),a=tun(t.objectStore('datei'));
          t.oncomplete=()=>{db.close();ok(a.result);};t.onerror=t.onabort=()=>{db.close();fehler(t.error);};
        }catch(e){db.close();fehler(e);}
      };
    });
  }
  function handleMerken(){
    datei.kennung=datei.handle?Date.now()+'-'+Math.random().toString(36).slice(2):'';
    const {handle,kennung}=datei;
    if(handle)dateiablage('readwrite',s=>s.put({kennung,handle},'offen')).catch(()=>{});
  }
  function meldung(text){byId('meldung').textContent=text;}

  // ---- Darstellung ----
  function groesseSetzen(){
    const px=einstellungen.textGroesse;zh=Math.round(px*1.5);
    flaeche.style.fontSize=px+'px';flaeche.style.lineHeight=zh+'px';flaeche.style.setProperty('--zh',zh+'px');
    byId('textGroesse').value=px+' px';
    vorschau.style.setProperty('--keilGroesse',einstellungen.keilGroesse);
    byId('keilGroesse').value=Math.round(einstellungen.keilGroesse*100)+' %';
  }
  function zeigSetzen(){
    for(const [k,id] of [['keil','zeigKeil'],['umschrift','zeigUmschrift'],['namen','zeigNamen'],['uebersetzung','zeigUebersetzung']]){
      byId(id).checked=einstellungen.zeig[k];vorschau.classList.toggle('ohne'+k[0].toUpperCase()+k.slice(1),!einstellungen.zeig[k]);
    }
  }
  function titelSetzen(){
    const name=datei.name||'Neuer Text';
    byId('dateiname').textContent=name+(geaendert?' · nicht gespeichert':' · gespeichert');
    document.title=(geaendert?'• ':'')+name+' · ATF-Editor';
  }

  // Syntaxfarben, Randnummern und Prüfung aus einer Analyse des ganzen Textes. Die Farbschicht hat ein <span> je Zeile
  // (als Block, ohne Zeilenumbruch: so rechnet der Browser beim Tippen nur die geänderte Zeile neu). Beim Tippen ersetzt der Editor nur die geänderten Zeilen, auch bei langen Texten.
  let zeilenKnoten=[],zeilenTexte=[],randArt=[],hinweisSchluessel=null;
  const schluss=document.createElement('span');schluss.textContent=' ';
  function zeileKnoten(z){
    const span=document.createElement('span');
    span.innerHTML=z.teile.map((t,i)=>{
      const k=t.k?'t-'+t.k.split(' ').join(' t-')+(t.weg?' t-weg':''):'';
      return k?'<span class="'+k+'" data-i="'+i+'">'+esc(t.text)+'</span>':esc(t.text);
    }).join('');
    return span;
  }
  function zeichnen(){
    analyse=AtfSprache.analysiere(ta.value);
    const texte=ta.value.split('\n'),alt=zeilenTexte;
    if(!farben.contains(schluss)){farben.replaceChildren(schluss);zeilenKnoten=[];zeilenTexte=[];}
    let a=0;while(a<texte.length&&a<alt.length&&texte[a]===alt[a])a++;
    let b=0;while(b<texte.length-a&&b<alt.length-a&&texte[texte.length-1-b]===alt[alt.length-1-b])b++;
    const neu=[];for(let n=a;n<texte.length-b;n++)neu.push(zeileKnoten(analyse.zeilen[n]));
    const davor=zeilenKnoten[alt.length-b]||schluss;
    for(const k of zeilenKnoten.splice(a,alt.length-b-a,...neu))k.remove();
    for(const k of neu)farben.insertBefore(k,davor);
    zeilenTexte=texte;
    // Randnummern: Fehler rot, Hinweise gelb.
    const art=new Map();
    for(const h of analyse.hinweise)if(art.get(h.zeile)!=='fehler')art.set(h.zeile,h.art);
    while(rand.children.length>texte.length+1)rand.lastElementChild.remove();
    while(rand.children.length<texte.length+1){const d=document.createElement('div');rand.append(d);randArt.push(null);}
    randArt.length=rand.children.length;
    for(let n=0;n<rand.children.length;n++){
      const d=rand.children[n],k=n<texte.length?art.get(n)||'':'';
      if(randArt[n]!==k){d.className=k;randArt[n]=k;}
      const nr=n<texte.length?String(n+1):'';if(d.textContent!==nr)d.textContent=nr;
    }
    const schluessel=analyse.hinweise.map(h=>h.zeile+':'+h.spalte+':'+h.meldung).join('|');
    if(schluessel!==hinweisSchluessel){hinweisSchluessel=schluessel;hinweiseZeigen();}
    letzteMarke='';
    scrollAngleichen();
    markeZeigen();
  }
  function hinweiseZeigen(){
    const h=analyse.hinweise,f=h.filter(x=>x.art==='fehler').length,w=h.length-f;
    byId('pruefungTitel').textContent=h.length?'Prüfung: '+[f&&(f+(f===1?' Fehler':' Fehler')),w&&(w+(w===1?' Hinweis':' Hinweise'))].filter(Boolean).join(', '):'Prüfung: keine Fehler';
    const ul=byId('hinweise');ul.replaceChildren();
    for(const x of h.slice(0,300)){
      const li=document.createElement('li'),b=document.createElement('button');
      b.type='button';b.className=x.art;b.textContent='Zeile '+(x.zeile+1)+': '+x.meldung;
      b.onclick=()=>springen(x);li.append(b);ul.append(li);
    }
  }
  function scrollAngleichen(){
    farben.scrollTop=ta.scrollTop;farben.scrollLeft=ta.scrollLeft;rand.scrollTop=ta.scrollTop;
    const zeile=aktuelleZeile();
    byId('aktuelleZeile').style.top=(8+zeile*zh-ta.scrollTop)+'px';
  }
  const aktuelleZeile=()=>ta.value.slice(0,ta.selectionStart).split('\n').length-1;
  function zeilenAnfang(n){let p=0;for(let i=0;i<n;i++){p=ta.value.indexOf('\n',p)+1;if(!p)return ta.value.length;}return p;}

  // Teil der Zeile an einer Stelle: das Zeichen, in oder direkt vor dem die Schreibmarke steht.
  function teilBei(pos){
    const zeile=ta.value.slice(0,pos).split('\n').length-1,spalte=pos-zeilenAnfang(zeile);
    const z=analyse.zeilen[zeile];if(!z)return {zeile,spalte,z:null,teil:null,i:-1};
    let treffer=-1;
    for(const [i,t] of z.teile.entries()){
      if(t.spalte<=spalte&&spalte<t.spalte+t.text.length){treffer=i;break;}
      if(t.spalte+t.text.length===spalte&&t.k)treffer=i;
    }
    if(treffer>=0&&!z.teile[treffer].zeichen){
      const vor=z.teile[treffer-1];
      if(z.teile[treffer].spalte===spalte&&vor&&vor.zeichen)treffer--;
    }
    return {zeile,spalte,z,teil:z.teile[treffer]||null,i:treffer};
  }

  // Kasten unter dem Text: Ort, die Zeile in Keilschrift, Erklärung zum Zeichen an der Schreibmarke.
  let letzteMarke='';
  function markeZeigen(){
    if(!analyse)return;
    const {zeile,spalte,z,teil,i}=teilBei(ta.selectionStart);
    const schluessel=zeile+':'+spalte+':'+ta.value.length+':'+analyse.hinweise.length;
    rand.querySelector('.aktuell')?.classList.remove('aktuell');
    rand.children[zeile]?.classList.add('aktuell');
    scrollAngleichen();
    vorschauMarke(zeile,teil&&teil.zeichen?i:-1);
    if(schluessel===letzteMarke)return;letzteMarke=schluessel;
    byId('markeOrt').textContent='Zeile '+(zeile+1)+', Spalte '+(spalte+1);
    const keil=byId('markeKeil');keil.replaceChildren();
    if(z&&z.art==='zeile'){
      let wort=-1;
      for(const [j,t] of z.teile.entries()){
        if(!t.zeichen)continue;
        if(wort>=0&&t.wort!==wort)keil.append(' ');wort=t.wort;
        const s=document.createElement('span');s.textContent=AtfSprache.keilVon(t)||(t.weg?'':'');
        if(j===i)s.className='hier';keil.append(s);
      }
    }
    const info=byId('markeInfo');info.replaceChildren();
    const e=AtfSprache.erklaere(teil,z);
    const eigene=analyse.hinweise.filter(h=>h.zeile===zeile&&(!teil||h.spalte<=spalte&&spalte<=h.spalte+h.laenge));
    // Das Zeichen steht schon hervorgehoben in der Zeile darüber, hier also nur sein Text.
    if(e)erklaerungAnfuegen(info,Object.assign({},e,{glyph:''}));
    for(const h of eigene){const p=document.createElement('p');p.className='fehler';p.textContent=h.meldung;info.append(p);}
    if(!e&&!eigene.length){const p=document.createElement('p');p.textContent=z&&z.art==='leer'?'Leere Zeile.':'';info.append(p);}
  }
  function erklaerungAnfuegen(ziel,e){
    const kopf=document.createElement('p'),b=document.createElement('strong');b.textContent=e.titel;kopf.append(b);
    if(e.glyph){const g=document.createElement('span');g.className='glyph';g.textContent=' '+e.glyph;kopf.append(g);}
    ziel.append(kopf);
    for(const z of e.zeilen){const p=document.createElement('p');p.textContent=z;if(e.fehler&&z===e.zeilen[e.zeilen.length-1])p.className='fehler';ziel.append(p);}
  }

  // ---- Tooltip beim Zeigen mit der Maus ----
  let tippTimer=0,tippZiel='';
  function tippAus(){clearTimeout(tippTimer);tipp.hidden=true;tippZiel='';}
  function unterMaus(x,y){
    ta.style.pointerEvents='none';
    const el=document.elementFromPoint(x,y);
    ta.style.pointerEvents='';
    return el&&el.closest?el.closest('#farben [data-i]'):null;
  }
  ta.addEventListener('mousemove',ev=>{
    if(ev.buttons)return tippAus();
    const el=unterMaus(ev.clientX,ev.clientY);
    const l=el?zeilenKnoten.indexOf(el.parentElement):-1;
    const ziel=el?l+':'+el.dataset.i:'';
    if(ziel===tippZiel){if(!tipp.hidden)tippSetzen(ev.clientX,ev.clientY);return;}
    tippAus();tippZiel=ziel;if(!el)return;
    tippTimer=setTimeout(()=>{
      const i=+el.dataset.i,z=analyse.zeilen[l],teil=z&&z.teile[i];
      const e=AtfSprache.erklaere(teil,z);
      const h=teil?analyse.hinweise.filter(x=>x.zeile===l&&x.spalte<teil.spalte+teil.text.length&&teil.spalte<x.spalte+x.laenge):[];
      if(!e&&!h.length)return;
      tipp.replaceChildren();if(e)erklaerungAnfuegen(tipp,e);
      for(const x of h)if(!e||!e.zeilen.includes(x.meldung)){const p=document.createElement('p');p.className='fehler';p.textContent=x.meldung;tipp.append(p);}
      tipp.hidden=false;tippSetzen(ev.clientX,ev.clientY);
    },250);
  });
  rand.addEventListener('mousemove',ev=>{
    const kinder=[...rand.children],n=kinder.indexOf(ev.target);
    const h=n>=0?analyse.hinweise.filter(x=>x.zeile===n):[];
    if(!h.length)return tippAus();
    tipp.replaceChildren();
    for(const x of h){const p=document.createElement('p');p.className='fehler';p.textContent=x.meldung;tipp.append(p);}
    tipp.hidden=false;tippSetzen(ev.clientX,ev.clientY);tippZiel='rand';
  });
  rand.addEventListener('mouseleave',tippAus);
  function tippSetzen(x,y){
    const r=tipp.getBoundingClientRect();
    let left=x+16,top=y+22;
    if(left+r.width>innerWidth-8)left=Math.max(8,innerWidth-8-r.width);
    if(top+r.height>innerHeight-8)top=Math.max(8,y-16-r.height);
    tipp.style.left=left+'px';tipp.style.top=top+'px';
  }
  ta.addEventListener('mouseleave',tippAus);

  // ---- Vorschläge ----
  let vorschlag=null,gewaehlt=0;
  const unicodeModus=()=>einstellungen.einfuegen==='unicode'||einstellungen.einfuegen==='auto'&&AtfSprache.nutztUnicode(ta.value);
  function vorschlaegeOeffnen(erzwingen){
    const v=ta.selectionStart===ta.selectionEnd?AtfSprache.vorschlaege(ta.value,ta.selectionStart,{unicode:unicodeModus()}):null;
    // Eine einzige Lesung, die schon genau dasteht, braucht keine Liste.
    if(!v||(!erzwingen&&v.liste.length===1&&ta.value.slice(v.von,v.bis)===v.liste[0].einfuegen))return vorschlaegeZu();
    vorschlag=v;gewaehlt=0;
    liste.replaceChildren(...v.liste.map((e,i)=>{
      const li=document.createElement('li');li.id='vorschlag-'+i;li.setAttribute('role','option');
      const g=document.createElement('span');g.className='glyph';g.textContent=e.glyph||'';
      const w=document.createElement('span');w.className='wort';w.textContent=e.anzeige;
      const info=document.createElement('span');info.className='info';info.textContent=e.info||'';
      li.append(g,w,info);
      li.addEventListener('mousedown',ev=>{ev.preventDefault();gewaehlt=i;uebernehmen();});
      return li;
    }));
    liste.hidden=false;ta.setAttribute('aria-expanded','true');
    markieren();
    const r=stelle(ta.selectionStart),f=flaeche.getBoundingClientRect();
    if(r){
      liste.style.left=Math.max(0,Math.min(r.left-f.left,f.width-liste.offsetWidth))+'px';
      const unten=r.bottom-f.top+4;
      liste.style.top=(unten+liste.offsetHeight>f.height&&r.top-f.top>liste.offsetHeight?r.top-f.top-liste.offsetHeight-4:unten)+'px';
    }
  }
  function vorschlaegeZu(){vorschlag=null;liste.hidden=true;ta.setAttribute('aria-expanded','false');ta.removeAttribute('aria-activedescendant');}
  function markieren(){
    for(const [i,li] of [...liste.children].entries())li.setAttribute('aria-selected',i===gewaehlt);
    const li=liste.children[gewaehlt];
    if(li){li.scrollIntoView({block:'nearest'});ta.setAttribute('aria-activedescendant',li.id);}
  }
  function uebernehmen(){
    if(!vorschlag)return;
    const e=vorschlag.liste[gewaehlt];
    // Deutezeichen: die geschweifte Klammer gleich mit schließen, die Schreibmarke steht dahinter.
    const zu=vorschlag.art==='det'&&ta.value[vorschlag.bis]!=='}'?'}':'';
    ersetzen(vorschlag.von,vorschlag.bis,e.einfuegen+zu);
    vorschlaegeZu();
  }
  // Text ersetzen, so dass Strg+Z es wieder rückgängig macht.
  function ersetzen(von,bis,text){
    ta.focus();ta.setSelectionRange(von,bis);
    if(!document.execCommand||!document.execCommand('insertText',false,text)){
      ta.setRangeText(text,von,bis,'end');ta.dispatchEvent(new Event('input'));
    }
  }
  // Bildschirmlage einer Textstelle über die Farbschicht.
  function stelle(pos){
    const zeile=ta.value.slice(0,pos).split('\n').length-1,knoten=zeilenKnoten[zeile];
    if(!knoten)return null;
    const gang=document.createTreeWalker(knoten,NodeFilter.SHOW_TEXT);let rest=pos-zeilenAnfang(zeile),text;
    while((text=gang.nextNode())){
      if(rest<=text.length){
        const r=document.createRange();r.setStart(text,rest);r.setEnd(text,rest);
        const rr=r.getClientRects()[0]||r.getBoundingClientRect();
        if(rr&&(rr.height||rr.top))return rr;
        break;
      }
      rest-=text.length;
    }
    const r=knoten.getBoundingClientRect();
    return {left:r.left,top:r.top,bottom:r.bottom};
  }

  // ---- Vorschau ----
  const stilCache=new Map();
  function stilLaden(stil){
    if(!stilCache.has(stil))stilCache.set(stil,KeilSchriften.waehlen(stil));
    return stilCache.get(stil);
  }
  let vorschauTimer=0,vorschauZeilen=new Map();
  function vorschauBald(){clearTimeout(vorschauTimer);vorschauTimer=setTimeout(vorschauZeichnen,180);}
  function vorschauZeichnen(){
    if(!analyse)return;
    const scroll=inhalt.scrollTop;
    inhalt.replaceChildren();vorschauZeilen=new Map();
    const infos=[];
    if(!analyse.tafeln.length){const p=document.createElement('p');p.className='vLeer';p.textContent='Noch kein Text. Eine Zeile beginnt mit Nummer und Punkt, etwa „1. udu“.';inhalt.append(p);}
    for(const t of analyse.tafeln){
      const art=document.createElement('article');art.className='vTafel';
      const h=document.createElement('h3');h.textContent=t.name||t.nummer||'Text ohne Namen';
      const meta=document.createElement('p');meta.className='vMeta';
      meta.textContent=[t.nummer,Atf.SPRACHE[t.sprache]||t.sprache].filter(Boolean).join(' · ');
      art.append(h,meta);
      const epoche=einstellungen.schrift==='auto'?KeilSchriften.epochenWahl(t,()=>{
        byId('schriftInfo').textContent='';vorschauZeichnen();
        inhalt.querySelector('[data-text="'+t.zeile+'"] .epoche select')?.focus();
      }):null;
      art.dataset.text=t.zeile;if(epoche)art.append(epoche);
      const stil=einstellungen.schrift==='auto'?KeilSchriften.stilFuerTafel(t):einstellungen.schrift;
      stilLaden(stil).then(s=>{art.style.setProperty('--keil',s.stapel);infos.push(KeilSchriften.STILE[stil].label+': '+s.hinweis);byId('schriftInfo').textContent=[...new Set(infos)].join(' ');});
      for(const teil of t.teile){
        if(teil.art==='seite'){const d=document.createElement('h4');d.className='vSeite';d.textContent=teil.text;art.append(d);continue;}
        if(teil.art==='ueberschrift'){const d=document.createElement('p');d.className='vUeberschrift';d.textContent=teil.text;art.append(d);continue;}
        if(teil.art==='zustand'){const d=document.createElement('p');d.className='vZustand';d.textContent=teil.text;art.append(d);continue;}
        art.append(vorschauZeile(teil));
      }
      inhalt.append(art);
    }
    inhalt.scrollTop=scroll;
    // Vorschläge, Tooltips und der Kasten an der Schreibmarke nutzen die Schrift des Textes, in dem die Marke steht.
    const zeile=aktuelleZeile(),hier=[...analyse.tafeln].reverse().find(t=>t.zeile<=zeile)||analyse.tafeln[0];
    const stil=einstellungen.schrift==='auto'?KeilSchriften.stilFuerTafel(hier):einstellungen.schrift;
    stilLaden(stil).then(s=>document.documentElement.style.setProperty('--keil',s.stapel));
    letzteVorschauMarke='';markeZeigen();
  }
  function vorschauZeile(zeile){
    const d=document.createElement('div');d.className='vZeile';d.dataset.zeile=zeile.zeile;
    const nr=document.createElement('span');nr.className='vNr';nr.textContent=zeile.nr+'.';
    const box=document.createElement('div');
    const keil=document.createElement('div');keil.className='vKeil';
    const namen=[];let wort=-1;
    for(const [i,t] of zeile.teile.entries()){
      if(!t.zeichen||t.getilgt)continue;
      if(wort>=0&&t.wort!==wort){keil.append(' ');namen.push(' ');}
      wort=t.wort;
      const s=document.createElement('span');s.dataset.i=i;
      const k=t.k.split(' ')[0],e=t.eintrag||AtfSprache.nachschlagen(t);
      if(t.weg||k==='bruch'){s.className='vWeg';s.title='weggebrochen';}
      else if(k==='unlesbar'){s.className='vWeg';s.title='unlesbar';}
      else if(!e.uni){s.className='vFehlt';s.textContent='?';s.title=t.roh+': nicht in der Zeichenliste';}
      else s.textContent=e.uni;
      keil.append(s);
      namen.push(e.treffer?Atf.anzeige(e.treffer.name):t.k.startsWith('bruch')?'…':'x');
    }
    const um=document.createElement('div');um.className='vUmschrift';um.textContent=AtfSprache.umschriftAnzeige(zeile.teile.slice(zeile.zeichenAb));
    const nm=document.createElement('div');nm.className='vNamen';nm.textContent=namenText(namen);
    const ub=document.createElement('div');ub.className='vUebersetzung';ub.textContent=zeile.uebersetzung;
    box.append(keil,um,nm);if(zeile.uebersetzung)box.append(ub);
    d.append(nr,box);
    d.addEventListener('click',()=>{
      const p=zeilenAnfang(zeile.zeile),z=ta.value.slice(p).match(/^\s*[^\s.]+\.\s*/);
      ta.focus();ta.setSelectionRange(p+(z?z[0].length:0),p+(z?z[0].length:0));zurZeile(zeile.zeile);markeZeigen();
    });
    vorschauZeilen.set(zeile.zeile,d);
    return d;
  }
  // Zeichennamen einer Zeile: innerhalb eines Wortes mit Punkt, Wörter mit Leerzeichen.
  function namenText(namen){
    const woerter=[[]];
    for(const n of namen){if(n===' ')woerter.push([]);else woerter[woerter.length-1].push(n);}
    return woerter.map(w=>w.join('.')).join('  ');
  }
  let letzteVorschauMarke='';
  function vorschauMarke(zeile,i){
    const k=zeile+':'+i;if(k===letzteVorschauMarke)return;letzteVorschauMarke=k;
    inhalt.querySelector('.vZeile.aktuell')?.classList.remove('aktuell');
    inhalt.querySelector('.vKeil .hier')?.classList.remove('hier');
    const d=vorschauZeilen.get(zeile);if(!d)return;
    d.classList.add('aktuell');
    if(i>=0)d.querySelector('.vKeil [data-i="'+i+'"]')?.classList.add('hier');
    const r=d.getBoundingClientRect(),b=inhalt.getBoundingClientRect();
    if(r.top<b.top||r.bottom>b.bottom)inhalt.scrollTop+=r.top-b.top-b.height/3;
  }
  function zurZeile(n){
    const oben=n*zh,unten=oben+zh+16;
    if(oben<ta.scrollTop)ta.scrollTop=oben;else if(unten>ta.scrollTop+ta.clientHeight)ta.scrollTop=unten-ta.clientHeight+zh;
    scrollAngleichen();
  }
  function springen(h){
    const p=zeilenAnfang(h.zeile)+h.spalte;
    ta.focus();ta.setSelectionRange(p,p+h.laenge);zurZeile(h.zeile);markeZeigen();
  }
  function naechsterHinweis(zurueck){
    const h=analyse.hinweise;if(!h.length){meldung('Keine Fehler oder Hinweise.');return;}
    const {zeile,spalte}=teilBei(ta.selectionStart);
    const nach=x=>x.zeile>zeile||x.zeile===zeile&&x.spalte>spalte,vor=x=>x.zeile<zeile||x.zeile===zeile&&x.spalte<spalte;
    const ziel=zurueck?[...h].reverse().find(vor)||h[h.length-1]:h.find(nach)||h[0];
    springen(ziel);meldung('Zeile '+(ziel.zeile+1)+': '+ziel.meldung);
  }

  // ---- Eingabe ----
  let zeichnenGeplant=false;
  function geaendertSetzen(){
    if(!geaendert){geaendert=true;titelSetzen();}
    merken();
  }
  ta.addEventListener('input',ev=>{
    zeichnen();geaendertSetzen();vorschauBald();
    const neu=ev.inputType==='insertText'&&ev.data&&!/\s$/.test(ev.data);
    if(neu||(vorschlag&&/^delete/.test(ev.inputType||'')))vorschlaegeOeffnen(false);
    else if(vorschlag)vorschlaegeZu();
  });
  ta.addEventListener('scroll',()=>{scrollAngleichen();tippAus();});
  const markeBald=()=>{if(zeichnenGeplant)return;zeichnenGeplant=true;requestAnimationFrame(()=>{zeichnenGeplant=false;markeZeigen();merken();});};
  for(const e of ['keyup','click','select','focus'])ta.addEventListener(e,markeBald);
  document.addEventListener('selectionchange',()=>{if(document.activeElement===ta)markeBald();});
  ta.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==ta)vorschlaegeZu();},0));
  ta.addEventListener('keydown',ev=>{
    tippAus();
    if(vorschlag){
      const n=vorschlag.liste.length;
      if(ev.key==='ArrowDown'){gewaehlt=(gewaehlt+1)%n;markieren();ev.preventDefault();return;}
      if(ev.key==='ArrowUp'){gewaehlt=(gewaehlt-1+n)%n;markieren();ev.preventDefault();return;}
      if(ev.key==='PageDown'){gewaehlt=Math.min(n-1,gewaehlt+8);markieren();ev.preventDefault();return;}
      if(ev.key==='PageUp'){gewaehlt=Math.max(0,gewaehlt-8);markieren();ev.preventDefault();return;}
      if(ev.key==='Enter'||ev.key==='Tab'){uebernehmen();ev.preventDefault();return;}
      if(ev.key==='Escape'){vorschlaegeZu();ev.preventDefault();ev.stopPropagation();return;}
      if(['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))vorschlaegeZu();
    }
    if(ev.key===' '&&ev.ctrlKey){vorschlaegeOeffnen(true);if(!vorschlag)meldung('Hier gibt es keine Vorschläge.');ev.preventDefault();}
  });

  // ---- Dateien ----
  const typen=[{description:'ATF-Datei',accept:{'text/plain':['.atf','.txt']}}];
  function laden(text,{name='',handle=null}={}){
    text=String(text).replace(/^\uFEFF/,'');
    datei={name,handle,kennung:'',zeilenende:/\r\n/.test(text)?'\r\n':'\n'};handleMerken();
    ta.value=text.replace(/\r\n?/g,'\n');
    geaendert=false;titelSetzen();
    ta.setSelectionRange(0,0);ta.scrollTop=0;ta.scrollLeft=0;
    zeichnen();vorschauZeichnen();merken();
  }
  function verwerfenOk(){return !geaendert||confirm('Der Text hat Änderungen, die noch nicht in einer Datei gespeichert sind. Trotzdem fortfahren?');}
  async function dateiLesen(f,handle=null){
    if(f.size>5e6){meldung('Die Datei ist größer als 5 MB. Ist es eine ATF-Textdatei?');return;}
    const text=await f.text();
    if(/\u0000/.test(text)){meldung(f.name+' ist keine Textdatei.');return;}
    laden(text,{name:f.name,handle});
    const n=analyse.tafeln.length;
    meldung(f.name+' geöffnet: '+n+(n===1?' Text':' Texte')+', '+analyse.zeilen.length+' Zeilen.');
  }
  async function oeffnen(){
    if(!verwerfenOk())return;
    if(window.showOpenFilePicker){
      try{const [h]=await showOpenFilePicker({types:typen,multiple:false});await dateiLesen(await h.getFile(),h);return;}
      catch(e){if(e.name==='AbortError')return;}
    }
    byId('dateiWahl').click();
  }
  byId('dateiWahl').addEventListener('change',async ev=>{const f=ev.target.files[0];ev.target.value='';if(f)await dateiLesen(f);});
  const ausgabe=()=>ta.value.replace(/\n/g,datei.zeilenende);
  // Schreibt den Stand beim Aufruf und gibt ihn zurück. Was danach getippt wird, bleibt „nicht gespeichert“.
  async function schreibenIn(handle){
    const stand=ta.value,w=await handle.createWritable();await w.write(stand.replace(/\n/g,datei.zeilenende));await w.close();
    return stand;
  }
  function gespeichert(name,stand){
    datei.name=name;geaendert=ta.value!==stand;titelSetzen();merken();
    meldung('Gespeichert: '+name+(analyse.hinweise.some(h=>h.art==='fehler')?'. Die Prüfung meldet noch Fehler.':'.'));
  }
  async function speichern(){
    if(datei.handle){
      try{
        if(datei.handle.requestPermission&&await datei.handle.requestPermission({mode:'readwrite'})!=='granted')throw Error('keine Erlaubnis');
        const stand=await schreibenIn(datei.handle);gespeichert(datei.handle.name,stand);return;
      }catch(e){if(e.name==='AbortError')return;meldung('Speichern in die geöffnete Datei ging nicht ('+e.message+'). Bitte einen Ort wählen.');}
    }
    await speichernUnter();
  }
  function vorgeschlagenerName(){
    if(datei.name)return datei.name;
    const t=analyse&&analyse.tafeln[0];
    return ((t&&(t.nummer||t.name))||'text').replace(/[^\wäöüÄÖÜß-]+/g,'_').slice(0,60)+'.atf';
  }
  async function speichernUnter(){
    const name=vorgeschlagenerName();
    if(window.showSaveFilePicker){
      try{
        const h=await showSaveFilePicker({suggestedName:name,types:typen});
        const stand=await schreibenIn(h);datei.handle=h;handleMerken();gespeichert(h.name,stand);return;
      }catch(e){if(e.name==='AbortError')return;}
    }
    // Ohne Dateizugriff: als Download.
    const stand=ta.value;
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ausgabe()],{type:'text/plain;charset=utf-8'}));
    a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    datei.handle=null;handleMerken();gespeichert(name,stand);meldung('Als Download gespeichert: '+name+'. Der Browser legt sie im Download-Ordner ab.');
  }
  byId('oeffnen').onclick=oeffnen;byId('speichern').onclick=speichern;byId('speichernUnter').onclick=speichernUnter;
  byId('neu').onclick=()=>{if(!verwerfenOk())return;laden(neuerText());ta.focus();ta.setSelectionRange(ta.value.length-1,ta.value.length-1);meldung('Neuer Text. Zeilen beginnen mit Nummer und Punkt.');};
  byId('beispiel').onchange=ev=>{
    const id=ev.target.value;ev.target.value='';
    if(!id||!atfBeispiele[id]||!verwerfenOk())return;
    laden(atfBeispiele[id]);meldung('Beispiel geladen. Speichern legt es als neue Datei ab.');
  };
  byId('drucken').onclick=()=>{vorschauZeichnen();print();};
  // Datei auf den Text ziehen.
  flaeche.addEventListener('dragover',ev=>{if([...ev.dataTransfer.types].includes('Files')){ev.preventDefault();flaeche.classList.add('ziehen');}});
  flaeche.addEventListener('dragleave',()=>flaeche.classList.remove('ziehen'));
  flaeche.addEventListener('drop',async ev=>{
    flaeche.classList.remove('ziehen');const f=ev.dataTransfer.files[0];if(!f)return;
    ev.preventDefault();if(!verwerfenOk())return;
    let h=null;try{const item=[...ev.dataTransfer.items].find(i=>i.kind==='file');h=item&&item.getAsFileSystemHandle?await item.getAsFileSystemHandle():null;}catch{}
    await dateiLesen(f,h&&h.kind==='file'?h:null);
  });
  // Beim Wechsel zu einer anderen Seite der App bleibt der Text gemerkt, dann ist keine Rückfrage nötig.
  let wechsel=false;
  document.querySelector('.startLink').addEventListener('click',ev=>{if(!ev.ctrlKey&&!ev.shiftKey)wechsel=sofortMerken();});
  addEventListener('beforeunload',ev=>{if(geaendert&&!wechsel){ev.preventDefault();ev.returnValue='';}});
  addEventListener('pageshow',()=>{wechsel=false;});

  // In der Schreib-App üben: Text und Stelle an die ATF-Vorlage der App übergeben.
  byId('ueben').onclick=()=>{
    const zeile=aktuelleZeile();
    let tafel=0,nr=0;
    for(const [ti,t] of analyse.tafeln.entries()){
      if(t.zeile>zeile&&ti>0)break;
      tafel=ti;nr=0;
      const zeilen=t.teile.filter(x=>x.art==='zeile');
      for(const [i,z] of zeilen.entries())if(z.zeile<=zeile)nr=i;
    }
    if(!analyse.tafeln.length){meldung('Zum Üben braucht der Text mindestens eine nummerierte Zeile.');return;}
    const alt=lesen(appSpeicher)||{};
    if(!schreiben(appSpeicher,{text:ta.value,tafel,zeile:nr,schrift:alt.schrift||'auto',groesse:alt.groesse||1})){meldung('Der Browser-Speicher ist gesperrt, die Übergabe ging nicht.');return;}
    wechsel=sofortMerken();
    const ziel='index.html?von=editor#atf';
    // seiteOeffnen gibt es nur, wenn die Einzeldatei in einer Vorschau steht (tools/einbettung.mjs).
    if(window.seiteOeffnen)seiteOeffnen(ziel);else location.href=ziel;
  };

  // ---- Einstellungen ----
  byId('einfuegen').onchange=ev=>{einstellungen.einfuegen=ev.target.value;merken();};
  const textGroessen=[14,16,18,20,22,24,28,32];
  function textSchritt(d){
    const i=textGroessen.indexOf(einstellungen.textGroesse);
    einstellungen.textGroesse=textGroessen[Math.max(0,Math.min(textGroessen.length-1,(i<0?2:i)+d))];
    groesseSetzen();zeichnen();merken();
  }
  byId('textKleiner').onclick=()=>textSchritt(-1);byId('textGroesser').onclick=()=>textSchritt(1);
  function keilSchritt(d){einstellungen.keilGroesse=Math.round(Math.max(.6,Math.min(2.5,einstellungen.keilGroesse+d))*10)/10;groesseSetzen();merken();}
  byId('keilKleiner').onclick=()=>keilSchritt(-.1);byId('keilGroesser').onclick=()=>keilSchritt(.1);
  for(const [k,id] of [['keil','zeigKeil'],['umschrift','zeigUmschrift'],['namen','zeigNamen'],['uebersetzung','zeigUebersetzung']])
    byId(id).onchange=ev=>{einstellungen.zeig[k]=ev.target.checked;zeigSetzen();merken();};
  const schrift=byId('schrift');
  for(const [id,s] of Object.entries(KeilSchriften.STILE))schrift.append(new Option(s.label,id));
  schrift.onchange=()=>{einstellungen.schrift=schrift.value;byId('schriftInfo').textContent='';vorschauZeichnen();merken();};
  byId('eigeneSchrift').onchange=async ev=>{
    const namen=[];
    for(const f of ev.target.files){try{namen.push(await KeilSchriften.eigeneDatei(f));}catch{meldung(f.name+' ist keine gültige Schriftdatei.');}}
    ev.target.value='';
    if(namen.length){stilCache.clear();vorschauZeichnen();meldung('Geladen: '+namen.join(', ')+'. Die Schrift bleibt in diesem Browser.');}
  };
  // Große Bedienung gilt wie in der Schreib-App (gemeinsame Einstellung ansicht-v1).
  function grossSetzen(an){document.documentElement.classList.toggle('gross',an);byId('bigUi').setAttribute('aria-pressed',an);}
  byId('bigUi').onclick=()=>{
    const an=byId('bigUi').getAttribute('aria-pressed')!=='true';grossSetzen(an);
    schreiben(ansicht,Object.assign(lesen(ansicht)||{},{gross:an}));
  };
  // Hilfe und Tastenkürzel der Seite.
  const hilfe=byId('hilfe');
  byId('hilfeAuf').onclick=()=>hilfe.showModal();byId('hilfeZu').onclick=()=>hilfe.close();
  addEventListener('keydown',ev=>{
    const k=ev.key.toLowerCase();
    if(ev.key==='F1'){ev.preventDefault();hilfe.open?hilfe.close():hilfe.showModal();return;}
    if(ev.key==='F8'){ev.preventDefault();naechsterHinweis(ev.shiftKey);return;}
    if((ev.ctrlKey||ev.metaKey)&&k==='s'){ev.preventDefault();ev.shiftKey?speichernUnter():speichern();return;}
    if((ev.ctrlKey||ev.metaKey)&&k==='o'){ev.preventDefault();oeffnen();return;}
    if((ev.ctrlKey||ev.metaKey)&&k==='p'){ev.preventDefault();vorschauZeichnen();print();}
  });
  addEventListener('resize',()=>{vorschlaegeZu();scrollAngleichen();});
  byId('ofl').textContent=OflText;

  // ---- Start ----
  const gemerkt=lesen(speicher);
  if(gemerkt&&gemerkt.einstellungen)einstellungen=Object.assign(einstellungen,gemerkt.einstellungen,{zeig:Object.assign(einstellungen.zeig,gemerkt.einstellungen.zeig||{})});
  if(!textGroessen.includes(einstellungen.textGroesse))einstellungen.textGroesse=18;
  byId('einfuegen').value=einstellungen.einfuegen;schrift.value=einstellungen.schrift in KeilSchriften.STILE?einstellungen.schrift:'auto';einstellungen.schrift=schrift.value;
  grossSetzen((lesen(ansicht)||{}).gross===true);
  groesseSetzen();zeigSetzen();
  KeilSchriften.eigeneWiederholen().then(()=>{stilCache.clear();vorschauZeichnen();});
  if(gemerkt&&typeof gemerkt.text==='string'){
    laden(gemerkt.text,{name:gemerkt.name||''});
    datei.zeilenende=gemerkt.zeilenende==='\r\n'?'\r\n':'\n';geaendert=!!gemerkt.geaendert;titelSetzen();
    const p=Math.min(+gemerkt.marke||0,ta.value.length);ta.setSelectionRange(p,p);zurZeile(aktuelleZeile());markeZeigen();
    if(gemerkt.name)meldung('Weiter mit '+gemerkt.name+'. Zum Speichern in die Datei einmal Speichern wählen.');
    if(gemerkt.kennung){
      const hier=datei;
      dateiablage('readonly',s=>s.get('offen')).then(a=>{
        if(a?.kennung!==gemerkt.kennung||datei!==hier||hier.handle)return;
        hier.handle=a.handle;hier.kennung=a.kennung;merken();
      }).catch(()=>{});
    }
  }else laden(atfBeispiele.haustiere);
  return {get analyse(){return analyse;},laden,vorschlaegeOeffnen,get vorschlag(){return vorschlag;},ersetzen,speichern,speichernUnter,
    get datei(){return datei;},get geaendert(){return geaendert;},teilBei,vorschauZeichnen};
})();
