'use strict';
// Bedienung des Satzbaukastens: Satz eintippen oder aus Feldern wählen, Keilschrift mit Belegen zeigen,
// als ATF speichern, kopieren oder an die Schreib-App übergeben. Die Satzlogik steckt in web/atf/satzbau.js.
const satzbaukasten=(()=>{
  const byId=id=>document.getElementById(id);
  const speicher='satzbaukasten-v1',ansicht='ansicht-v1',appSpeicher='atf-vorlage-v1';
  function lesen(key){try{const v=JSON.parse(localStorage.getItem(key));return v&&typeof v==='object'?v:null;}catch{return null;}}
  function schreiben(key,wert){try{localStorage.setItem(key,JSON.stringify(wert));return true;}catch{return false;}}
  const knoten=(tag,text,klasse)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(klasse)e.className=klasse;return e;};
  const meldung=t=>{byId('meldung').textContent=t;};

  // Die Tafel mit ihren Sätzen. Oben bearbeitet wird der Satz Nummer aktiv.
  const neueTafel=satz=>({sprache:satz.sprache,saetze:[satz],summe:false,tag:0,monat:'',jahr:''});
  let satz=Satzbau.deute(Satzbau.beispiel('liste','sux'),'sux'),tafel=neueTafel(satz),aktiv=0,keilGroesse=1;
  const W=()=>SatzWoerter[tafel.sprache];
  const ALLEIN='Briefe und Bauinschriften stehen allein auf ihrer Tafel. Dafür bitte erst die anderen Sätze entfernen.';
  function setzeSatz(z){satz=tafel.saetze[aktiv]=z;}
  // Text im Satzfeld, der schon auf der Tafel steht. Weicht das Feld davon ab, ist noch etwas zu übertragen.
  let uebertragen='';
  const offen=()=>byId('satz').value!==uebertragen;

  // ---- Auswahl ----
  function knopfReihe(ziel,eintraege,gewaehlt,klick){
    // Vorhandene Knöpfe behalten, damit der Tastaturfokus beim Wechsel stehen bleibt.
    const alt=[...ziel.children];
    if(alt.map(b=>b.dataset.wert).join()!==eintraege.map(e=>e[0]).join())
      ziel.replaceChildren(...eintraege.map(([wert,name])=>{const b=knoten('button',name);b.type='button';b.dataset.wert=wert;b.onclick=()=>klick(wert);return b;}));
    for(const b of ziel.children)b.setAttribute('aria-pressed',b.dataset.wert===gewaehlt);
  }
  function auswahl(name,eintraege,wert,aendern){
    const l=knoten('label',name+' '),s=document.createElement('select');
    s.append(...eintraege.map(([k,t])=>{const o=knoten('option',t);o.value=k;return o;}));
    s.value=wert;s.onchange=()=>{aendern(s.value);neu();};
    l.append(s);return l;
  }
  function felderZeigen(){
    const {sprache:s,muster}=satz,M=Satzbau.MUSTER[muster],F=Satzbau.felder(muster,s),ziel=byId('felder');
    // Fokus nach dem Neuaufbau an dieselbe Stelle setzen.
    const nr=[...ziel.querySelectorAll('select,input,button')].indexOf(document.activeElement);
    const teile=[];
    for(const f of F){
      if(f==='posten'){satz.posten.forEach((p,i)=>teile.push(postenFeld(p,i,s)));continue;}
      const reihe=knoten('div',undefined,'feld');teile.push(reihe);
      if(Satzbau.HOECHST[f]){
        reihe.append(zahlFeld({preis:'Preis in Sekel Silber',leute:'Mietarbeiter',tage:'Tage',satz:'Lohn am Tag in Sila Gerste'}[f],satz[f],Satzbau.HOECHST[f],n=>{satz[f]=n;}));continue;
      }
      if(f==='zins'){reihe.append(auswahl('Zins',[['mit','mit Zins'],['ohne','ohne Zins']],satz.zins,v=>{satz.zins=v;}));continue;}
      const liste=f==='gott'?W().goetter:f==='herrscher'?W().herrscher:W().namen;
      const name=f==='gott'?'Für welche Gottheit':f==='herrscher'?'Wer baut':Satzbau.text(M[f],s);
      reihe.append(auswahl(name,Object.entries(liste).map(([k,e])=>[k,e.de]),satz[f],v=>{satz[f]=v;}));
    }
    if(F.includes('posten')&&!M.einPosten&&satz.posten.length<12){
      const b=knoten('button','Weiterer Posten');b.type='button';
      b.onclick=()=>{satz.posten.push({n:1,nomen:Object.keys(W().nomen).find(k=>!satz.posten.some(p=>p.nomen===k))||Object.keys(W().nomen)[0],eig:''});neu();};
      teile.push(b);
    }
    ziel.replaceChildren(...teile);
    if(nr>=0){const alle=ziel.querySelectorAll('select,input,button');(alle[nr]||alle[alle.length-1])?.focus();}
  }
  function zahlFeld(name,wert,max,aendern){
    const l=knoten('label',name+' '),z=document.createElement('input');z.type='number';z.min=1;z.max=max;z.value=wert;
    z.onchange=()=>{
      const n=+z.value;
      if(Number.isInteger(n)&&n>=1&&n<=max){aendern(n);neu();return;}
      z.setAttribute('aria-invalid','true');
      byId('fehler').textContent=name+(z.value?' „'+z.value+'“ geht hier nicht.':': Hier fehlt eine Zahl.')+' Möglich ist eine ganze Zahl von 1 bis '+max+'. Bis dahin gilt weiter '+wert+'.';
    };
    l.append(z);return l;
  }
  function postenFeld(p,i,s){
    const reihe=knoten('div',undefined,'feld');reihe.setAttribute('role','group');reihe.setAttribute('aria-label','Posten '+(i+1));
    reihe.append(zahlFeld('Anzahl',p.n,359999,n=>{p.n=n;}),auswahl('Wort',Satzbau.nomenFuer(satz.muster,s).map(k=>[k,W().nomen[k]]).map(([k,e])=>[k,p.n===1?e.sg:e.pl]),p.nomen,v=>{
      p.nomen=v;if(!Satzbau.eigenschaftenZu(s,v).includes(p.eig))p.eig='';}));
    const eig=Satzbau.eigenschaftenZu(s,p.nomen);if(p.eig&&!eig.includes(p.eig))eig.push(p.eig);
    if(eig.length)reihe.append(auswahl('Eigenschaft',[['','–'],...eig.map(k=>[k,W().eigenschaften[k].stamm])],p.eig||'',v=>{p.eig=v;}));
    if(satz.posten.length>1){
      const b=knoten('button','Entfernen');b.type='button';b.setAttribute('aria-label','Posten '+(i+1)+' entfernen');
      b.onclick=()=>{satz.posten.splice(i,1);neu();};reihe.append(b);
    }
    return reihe;
  }

  // Sätze der Tafel und ihr Schluss (Summe, Tag, Monat, Jahr).
  function tafelZeigen(){
    const alle=tafel.saetze,voll=alle.length>=8;
    byId('saetze').replaceChildren(...alle.length<2?[]:alle.map((z,i)=>{
      const li=knoten('li'),b=knoten('button',Satzbau.deutsch(z),'satzWahl'),weg=knoten('button','Entfernen');
      b.type=weg.type='button';b.setAttribute('aria-pressed',i===aktiv);
      b.onclick=()=>{if(!uebernehmen())return;aktiv=i;satz=alle[i];neu();byId('saetze').children[i].firstChild.focus();};
      weg.setAttribute('aria-label','Satz '+(i+1)+' entfernen');
      weg.onclick=()=>{if(i!==aktiv&&!uebernehmen())return;alle.splice(i,1);if(aktiv>i||aktiv>=alle.length)aktiv--;satz=alle[aktiv];neu();byId('weitererSatz').focus();meldung('Satz entfernt.');};
      li.append(b,weg);return li;
    }));
    const urkunde=Satzbau.urkunde(tafel);
    byId('weitererSatz').hidden=!urkunde||voll;byId('schluss').hidden=!urkunde;
    byId('tafelHinweis').textContent=!urkunde?'Briefe und Bauinschriften stehen allein auf ihrer Tafel.':voll?'Mehr als 8 Sätze passen hier nicht auf eine Tafel.':'';
    byId('summe').checked=tafel.summe;
    waehlbar('tag',[['0','–'],...Array.from({length:30},(_,i)=>[String(i+1),String(i+1)])]);
    waehlbar('monat',[['','–'],...Object.entries(W().monate).map(([k,m])=>[k,m.de,m.gruppe])]);
    waehlbar('jahr',[['','–'],...Object.entries(W().jahre).map(([k,j])=>[k,j.de])]);
  }
  function waehlbar(id,eintraege){
    const s=byId(id);
    if(s.dataset.sprache!==tafel.sprache){
      s.dataset.sprache=tafel.sprache;s.replaceChildren();
      for(const [wert,name,gruppe] of eintraege){
        const o=knoten('option',name);o.value=wert;
        if(!gruppe){s.append(o);continue;}
        let g=s.lastElementChild;if(g.label!==gruppe||g.tagName!=='OPTGROUP'){g=document.createElement('optgroup');g.label=gruppe;s.append(g);}
        g.append(o);
      }
    }
    s.value=String(tafel[id]);
  }
  byId('tag').onchange=()=>{tafel.tag=+byId('tag').value;neu({satzfeld:!offen()});};
  for(const id of ['monat','jahr'])byId(id).onchange=()=>{tafel[id]=byId(id).value;neu({satzfeld:!offen()});};
  byId('summe').onchange=()=>{
    tafel.summe=byId('summe').checked;
    neu({satzfeld:!offen()});if(tafel.summe&&!tafel.saetze.some(z=>z.posten))meldung('Hier gibt es keine Posten zum Zusammenzählen.');
  };
  byId('weitererSatz').onclick=()=>{
    if(!uebernehmen())return;
    tafel.saetze.push(Satzbau.deute(Satzbau.beispiel('liste',tafel.sprache),tafel.sprache));
    aktiv=tafel.saetze.length-1;satz=tafel.saetze[aktiv];neu();
    byId('satz').focus();byId('satz').select();meldung('Satz '+(aktiv+1)+' ist neu auf der Tafel und lässt sich jetzt oben ändern.');
  };

  // ---- Ergebnis ----
  function belegText(b,t){
    const li=document.createDocumentFragment();
    if(b.stufe==='keine'){li.append(' in der Sammlung nicht gefunden');return li;}
    li.append(' '+b.n.toLocaleString('de-DE')+(b.n===1?' Zeile':' Zeilen')+(t.key===t.atf?'':' mit „'+Satzbau.anzeige(t.key)+'“')+', zum Beispiel ');
    const [nr,...ort]=b.stelle.split(' '),name=nr+', '+stelleDeutsch(ort.join(' '));
    if(/^P\d+$/.test(nr)){const a=knoten('a',name);a.href='https://cdli.earth/artifacts/'+(+nr.slice(1));a.target='_blank';a.rel='noopener';li.append(a);}
    else li.append(name);
    return li;
  }
  const stelleDeutsch=o=>o.replace(/^o\b/,'Vorderseite').replace(/^r\b/,'Rückseite').replace(/^seal\b/,'Siegel').replace(/^env\b/,'Hülle')
    .replace(/^l\.e\./,'linker Rand').replace(/^b\.e\./,'unterer Rand').replace(/^t\.e\./,'oberer Rand').replace(/^(?=\d)/,'Zeile ');
  function ergebnisZeigen(){
    const s=satz.sprache;
    byId('quelle').textContent=W().name+', Schreibweise wie in: '+W().zeit;
    byId('zeilen').replaceChildren(...Satzbau.tafelZeilen(tafel).map((z,i)=>{
      const li=knoten('li',undefined,'satzZeile'),keil=knoten('div',undefined,'keil');
      keil.setAttribute('aria-hidden','true');
      Atf.liesZeile(z.atf).forEach((wort,k)=>{
        if(k)keil.append(' ');
        for(const x of wort){const uni=Atf.eintrag(x).uni;keil.append(uni||knoten('span','['+x.text+' fehlt in der Zeichenliste]','fehlt'));}
      });
      const belege=knoten('ul',undefined,'belege');
      for(const t of z.teile){
        const b=Satzbau.beleg(s,t);if(!b)continue;
        const e=knoten('li');
        e.append(knoten('span',{belegt:'belegt',selten:'selten',keine:'nicht belegt'}[b.stufe],'stufe '+b.stufe),
          knoten('strong',Satzbau.anzeige(t.atf)),': '+t.de+' ·',belegText(b,t));
        belege.append(e);
      }
      li.append(keil,knoten('p',(i+1)+'. '+Satzbau.anzeige(z.atf),'umschrift'),knoten('p',z.de,'deutsch'),belege);
      return li;
    }));
    byId('hinweise').replaceChildren(...Satzbau.hinweise(tafel).map(h=>knoten('li',h)));
    byId('atf').value=Satzbau.atf(tafel);
    KeilSchriften.waehlen(Atf.stilFuerSprache(W().lang)).then(f=>byId('zeilen').style.setProperty('--keil',f.stapel));
  }
  // Nach jeder Wahl alles neu zeigen. Der deutsche Satz oben folgt der Auswahl.
  function neu({satzfeld=true}={}){
    // Eine zu große Summe entfernen, statt eine falsche zu schreiben.
    let zuGross='';
    try{Satzbau.pruefeTafel(tafel);}catch(e){if(!e.satz)throw e;tafel.summe=false;zuGross=e.message;}
    knopfReihe(byId('sprachen'),Object.entries(SatzWoerter).map(([k,e])=>[k,e.name]),satz.sprache,spracheWaehlen);
    knopfReihe(byId('muster'),Satzbau.musterFuer(satz.sprache).filter(m=>tafel.saetze.length<2||Satzbau.MUSTER[m].urkunde).map(m=>[m,Satzbau.MUSTER[m].name]),satz.muster,m=>beispielLaden(satz.sprache,m));
    byId('fehler').textContent='';meldung(zuGross);
    if(satzfeld)byId('satz').value=uebertragen=Satzbau.deutsch(satz);
    byId('satzTitel').textContent=tafel.saetze.length>1?'Deutscher Satz '+(aktiv+1)+' von '+tafel.saetze.length:'Deutscher Satz';
    felderZeigen();tafelZeigen();ergebnisZeigen();
    schreiben(speicher,Object.assign({},tafel,{saetze:tafel.saetze.map(Satzbau.deutsch),aktiv,keilGroesse}));
  }
  function beispielLaden(sprache,muster){setzeSatz(Satzbau.deute(Satzbau.beispiel(muster,sprache),sprache));neu();}
  // Beim Sprachwechsel denselben Satz behalten, wenn es ihn dort gibt, sonst das Beispiel des Musters. Mehrere Sätze
  // wechseln nur zusammen, damit keiner verloren geht. Monat und Jahr gehören zur Sprache und beginnen neu.
  function spracheWaehlen(sprache){
    if(sprache===tafel.sprache)return;
    const datum=tafel.monat||tafel.jahr;
    let saetze;
    try{saetze=tafel.saetze.map((z,i)=>Satzbau.deute(i===aktiv?byId('satz').value:Satzbau.deutsch(z),sprache));}
    catch(e){
      if(!e.satz)throw e;
      if(tafel.saetze.length>1){meldung('Nicht alle Sätze dieser Tafel gibt es auf '+SatzWoerter[sprache].name+'. '+e.message);byId('fehler').textContent=byId('meldung').textContent;return;}
      saetze=[Satzbau.deute(Satzbau.beispiel(Satzbau.musterFuer(sprache).includes(satz.muster)?satz.muster:'liste',sprache),sprache)];
    }
    if(saetze.length>1&&!Satzbau.urkunde({saetze})){byId('fehler').textContent=ALLEIN;return;}
    tafel=Object.assign(tafel,{sprache,saetze,monat:'',jahr:''});satz=saetze[aktiv];neu();
    if(datum)meldung('Monat und Jahr bitte neu wählen, die Kalender sind verschieden.');
  }
  // Getippten Satz auf die Tafel übertragen. Geht das nicht, steht der Grund da und der Text bleibt im Feld.
  function uebertrage(){
    try{
      const z=Satzbau.deute(byId('satz').value,satz.sprache);
      if(tafel.saetze.length>1&&!Satzbau.MUSTER[z.muster].urkunde){byId('fehler').textContent=ALLEIN;return false;}
      setzeSatz(z);uebertragen=byId('satz').value;neu({satzfeld:false});return true;
    }
    catch(e){if(!e.satz)throw e;byId('fehler').textContent=e.message;meldung('Unten steht noch der vorige Satz.');return false;}
  }
  // Vor jedem Schritt, der weitergeht: noch nicht Übertragenes nachholen, bei einer ungültigen Zahl oder einem Fehler anhalten.
  function uebernehmen(){
    const falsch=byId('felder').querySelector('[aria-invalid=true]');
    if(falsch){falsch.focus();return false;}
    if(!offen()||uebertrage())return true;
    byId('satz').focus();return false;
  }
  byId('eingabe').addEventListener('submit',ev=>{
    ev.preventDefault();
    if(uebertrage()&&!byId('meldung').textContent)meldung('Übertragen.');
  });

  // ---- Weitergeben ----
  byId('ueben').onclick=()=>{
    if(!uebernehmen())return;
    const alt=lesen(appSpeicher)||{};
    if(!schreiben(appSpeicher,{text:byId('atf').value,tafel:0,zeile:0,schrift:alt.schrift||'auto',groesse:alt.groesse||1})){meldung('Der Browser-Speicher ist gesperrt, die Übergabe ging nicht.');return;}
    const ziel='index.html?von=satzbaukasten#atf';
    // seiteOeffnen gibt es nur, wenn die Einzeldatei in einer Vorschau steht (tools/einbettung.mjs).
    if(window.seiteOeffnen)seiteOeffnen(ziel);else location.href=ziel;
  };
  // Auch auf dem Weg zur Startseite geht ein getippter Satz nicht verloren.
  // Lässt er sich nicht übertragen, hält der erste Klick an. Der zweite mit demselben Stand verlässt die Seite ohne ihn.
  let gewarnt=null;
  document.querySelector('.startLink').addEventListener('click',ev=>{
    if(uebernehmen())return;
    const stand=[byId('satz').value,...[...byId('felder').querySelectorAll('input')].map(e=>e.value)].join('\n');
    if(gewarnt===stand)return;
    gewarnt=stand;ev.preventDefault();
    byId('fehler').textContent=(byId('fehler').textContent+' Diese Eingabe ist noch nicht übertragen. Noch einmal „Startseite“ drücken verlässt die Seite ohne sie.').trim();
  });
  byId('speichern').onclick=()=>{
    if(!uebernehmen())return;
    const text=byId('atf').value,name=text.match(/^&(\S+)/)[1]+'.atf';
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    meldung('Als Download gespeichert: '+name+'. ATF-Editor und Schreib-App können die Datei öffnen.');
  };
  byId('kopieren').onclick=async()=>{
    if(!uebernehmen())return;
    const t=byId('atf');
    try{await navigator.clipboard.writeText(t.value);}
    catch{byId('atfText').open=true;t.focus();t.select();if(!document.execCommand('copy')){meldung('Kopieren ging nicht. Der Text ist markiert, Strg+C kopiert ihn.');return;}}
    meldung('ATF-Text kopiert.');
  };

  // ---- Ansicht ----
  function groesse(d){
    keilGroesse=Math.max(.6,Math.min(3,Math.round((keilGroesse+d)*10)/10));
    byId('zeilen').style.setProperty('--keilGroesse',keilGroesse);byId('keilGroesse').value=Math.round(keilGroesse*100)+' %';
    const v=lesen(speicher);if(v)schreiben(speicher,Object.assign(v,{keilGroesse}));
  }
  byId('keilKleiner').onclick=()=>groesse(-.2);byId('keilGroesser').onclick=()=>groesse(.2);
  function grossSetzen(an){document.documentElement.classList.toggle('gross',an);byId('bigUi').setAttribute('aria-pressed',an);}
  byId('bigUi').onclick=()=>{
    const an=byId('bigUi').getAttribute('aria-pressed')!=='true';grossSetzen(an);
    schreiben(ansicht,Object.assign(lesen(ansicht)||{},{gross:an}));
  };
  grossSetzen(!!(lesen(ansicht)||{}).gross);
  byId('ofl').textContent=OflText;

  const alt=lesen(speicher);
  if(alt&&SatzWoerter[alt.sprache]){
    if(alt.keilGroesse>0)keilGroesse=alt.keilGroesse;
    // Stände vor den ganzen Tafeln haben nur einen Satz.
    try{
      const saetze=(alt.saetze||[alt.satz]).map(t=>Satzbau.deute(t,alt.sprache)),W=SatzWoerter[alt.sprache];
      if(saetze.length>1&&!Satzbau.urkunde({saetze}))throw Error('Gespeicherte Tafel passt nicht zusammen');
      aktiv=saetze[alt.aktiv]?alt.aktiv:0;satz=saetze[aktiv];
      tafel=Object.assign(neueTafel(satz),{saetze,summe:alt.summe===true,tag:alt.tag>=1&&alt.tag<=30?Math.floor(alt.tag):0,
        monat:W.monate[alt.monat]?alt.monat:'',jahr:W.jahre[alt.jahr]?alt.jahr:''});
    }catch{}
  }
  groesse(0);neu();
  return {get satz(){return satz;},get tafel(){return tafel;},neu};
})();
