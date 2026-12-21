'use strict';
// Bedienung des Satzbaukastens: Satz eintippen oder aus Feldern wählen, Keilschrift mit Belegen zeigen,
// als ATF speichern, kopieren oder an die Schreib-App übergeben. Die Satzlogik steckt in web/atf/satzbau.js.
const satzbaukasten=(()=>{
  const byId=id=>document.getElementById(id);
  const speicher='satzbaukasten-v1',ansicht='ansicht-v1',appSpeicher='atf-vorlage-v1';
  // In der Einzeldatei ersetzt tools/einzeldatei.mjs diesen Pfad durch '' (keine Nachbardatei).
  const appSeite='index.html#atf';
  function lesen(key){try{const v=JSON.parse(localStorage.getItem(key));return v&&typeof v==='object'?v:null;}catch{return null;}}
  function schreiben(key,wert){try{localStorage.setItem(key,JSON.stringify(wert));return true;}catch{return false;}}
  const knoten=(tag,text,klasse)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(klasse)e.className=klasse;return e;};
  const meldung=t=>{byId('meldung').textContent=t;};

  let satz=Satzbau.deute(Satzbau.beispiel('liste','sux'),'sux'),keilGroesse=1;
  const W=()=>SatzWoerter[satz.sprache];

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
    const {sprache:s,muster}=satz,M=Satzbau.MUSTER[muster],ziel=byId('felder');
    // Fokus nach dem Neuaufbau an dieselbe Stelle setzen.
    const nr=[...ziel.querySelectorAll('select,input,button')].indexOf(document.activeElement);
    const teile=[];
    for(const f of M.felder){
      if(f==='posten'){satz.posten.forEach((p,i)=>teile.push(postenFeld(p,i,s)));continue;}
      const reihe=knoten('div',undefined,'feld');
      const liste=f==='gott'?W().goetter:f==='herrscher'?W().herrscher:W().namen;
      const name=f==='gott'?'Für welche Gottheit':f==='herrscher'?'Wer baut':Satzbau.text(M[f],s);
      reihe.append(auswahl(name,Object.entries(liste).map(([k,e])=>[k,e.de]),satz[f],v=>{satz[f]=v;}));teile.push(reihe);
    }
    if(M.felder.includes('posten')&&satz.posten.length<12){
      const b=knoten('button','Weiterer Posten');b.type='button';
      b.onclick=()=>{satz.posten.push({n:1,nomen:Object.keys(W().nomen).find(k=>!satz.posten.some(p=>p.nomen===k))||Object.keys(W().nomen)[0],eig:''});neu();};
      teile.push(b);
    }
    ziel.replaceChildren(...teile);
    if(nr>=0){const alle=ziel.querySelectorAll('select,input,button');(alle[nr]||alle[alle.length-1])?.focus();}
  }
  function postenFeld(p,i,s){
    const reihe=knoten('div',undefined,'feld');reihe.setAttribute('role','group');reihe.setAttribute('aria-label','Posten '+(i+1));
    const l=knoten('label','Anzahl '),z=document.createElement('input');z.type='number';z.min=1;z.max=359999;z.value=p.n;
    z.onchange=()=>{const n=Math.floor(+z.value);p.n=n>=1&&n<=359999?n:1;neu();};
    l.append(z);reihe.append(l,auswahl('Wort',Object.entries(W().nomen).map(([k,e])=>[k,p.n===1?e.sg:e.pl]),p.nomen,v=>{
      p.nomen=v;if(!Satzbau.eigenschaftenZu(s,v).includes(p.eig))p.eig='';}));
    const eig=Satzbau.eigenschaftenZu(s,p.nomen);if(p.eig&&!eig.includes(p.eig))eig.push(p.eig);
    if(eig.length)reihe.append(auswahl('Eigenschaft',[['','–'],...eig.map(k=>[k,W().eigenschaften[k].stamm])],p.eig||'',v=>{p.eig=v;}));
    if(satz.posten.length>1){
      const b=knoten('button','Entfernen');b.type='button';b.setAttribute('aria-label','Posten '+(i+1)+' entfernen');
      b.onclick=()=>{satz.posten.splice(i,1);neu();};reihe.append(b);
    }
    return reihe;
  }

  // ---- Ergebnis ----
  function belegText(b){
    const li=document.createDocumentFragment();
    if(b.stufe==='keine'){li.append(' in der Sammlung nicht gefunden');return li;}
    li.append(' '+b.n.toLocaleString('de-DE')+(b.n===1?' Zeile':' Zeilen')+', zum Beispiel ');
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
    byId('zeilen').replaceChildren(...Satzbau.zeilen(satz).map((z,i)=>{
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
          knoten('strong',Satzbau.anzeige(t.atf)),': '+t.de+' ·',belegText(b));
        belege.append(e);
      }
      li.append(keil,knoten('p',(i+1)+'. '+Satzbau.anzeige(z.atf),'umschrift'),knoten('p',z.de,'deutsch'),belege);
      return li;
    }));
    byId('hinweise').replaceChildren(...Satzbau.hinweise(satz).map(h=>knoten('li',h)));
    byId('atf').value=Satzbau.atf(satz);
    KeilSchriften.waehlen(Atf.stilFuerSprache(W().lang)).then(f=>byId('zeilen').style.setProperty('--keil',f.stapel));
  }
  // Nach jeder Wahl alles neu zeigen. Der deutsche Satz oben folgt der Auswahl.
  function neu({satzfeld=true}={}){
    knopfReihe(byId('sprachen'),Object.entries(SatzWoerter).map(([k,e])=>[k,e.name]),satz.sprache,spracheWaehlen);
    knopfReihe(byId('muster'),Satzbau.musterFuer(satz.sprache).map(m=>[m,Satzbau.MUSTER[m].name]),satz.muster,m=>beispielLaden(satz.sprache,m));
    byId('fehler').textContent='';meldung('');
    if(satzfeld)byId('satz').value=Satzbau.deutsch(satz);
    felderZeigen();ergebnisZeigen();
    schreiben(speicher,{satz:Satzbau.deutsch(satz),sprache:satz.sprache,keilGroesse});
  }
  function beispielLaden(sprache,muster){satz=Satzbau.deute(Satzbau.beispiel(muster,sprache),sprache);neu();}
  // Beim Sprachwechsel denselben Satz behalten, wenn es ihn dort gibt, sonst das Beispiel des Musters.
  function spracheWaehlen(sprache){
    if(sprache===satz.sprache)return;
    try{satz=Satzbau.deute(byId('satz').value,sprache);neu();}
    catch(e){if(!e.satz)throw e;beispielLaden(sprache,Satzbau.musterFuer(sprache).includes(satz.muster)?satz.muster:'liste');}
  }
  byId('eingabe').addEventListener('submit',ev=>{
    ev.preventDefault();
    try{satz=Satzbau.deute(byId('satz').value,satz.sprache);neu({satzfeld:false});meldung('Übertragen.');}
    catch(e){if(!e.satz)throw e;byId('fehler').textContent=e.message;meldung('Unten steht noch der vorige Satz.');}
  });

  // ---- Weitergeben ----
  byId('ueben').onclick=()=>{
    const alt=lesen(appSpeicher)||{};
    if(!schreiben(appSpeicher,{text:byId('atf').value,tafel:0,zeile:0,schrift:alt.schrift||'auto',groesse:alt.groesse||1})){meldung('Der Browser-Speicher ist gesperrt, die Übergabe ging nicht.');return;}
    if(appSeite){open(appSeite.replace('#','?uebergabe='+Date.now()+'#'),'keilschrift-app');meldung('Die Schreib-App zeigt den Text als ATF-Vorlage.');}
    else meldung('Übergeben. Jetzt die Datei der Schreib-App im selben Browser öffnen (oder neu laden) und als Vorlage „Eigene Vorlage · ATF-Datei“ wählen.');
  };
  byId('speichern').onclick=()=>{
    const text=byId('atf').value,name=text.match(/^&(\S+)/)[1]+'.atf';
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    meldung('Als Download gespeichert: '+name+'. ATF-Editor und Schreib-App können die Datei öffnen.');
  };
  byId('kopieren').onclick=async()=>{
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
    try{satz=Satzbau.deute(alt.satz,alt.sprache);}catch{}
  }
  groesse(0);neu();
  return {get satz(){return satz;},neu};
})();
