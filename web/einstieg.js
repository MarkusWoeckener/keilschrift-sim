'use strict';
// Erste Schritte: geführte Übung für Anfänger. Erst einzelne Keile, dann zwei Zeichen, dann ein Wort.
// Der Umriss liegt fest auf der Tafel, nach jedem Keil kommt eine Rückmeldung. Jeder Schritt hat seine eigene Tafel.
// Maße in mm auf einem Feld von 12,6 × 9 mm: So groß liegt die Umzeichnung bei 100 % auf der kleinen Tafel.
const Einstieg=(()=>{
  const speicher='einstieg-v1',breite=12.6,hoehe=9;
  // Ein Keil in der Tafelmitte, genau so groß, wie der Griffel ihn mit mittlerer Tiefe drückt.
  function einKeil(key){
    const p=Griffel.umriss(key,Griffel.posen[key].winkel),m=k=>(p[0][k]+p[1][k]+p[2][k])/3;
    return [{stellung:Griffel.posen[key].stellung,punkte:p.map(([x,y])=>[breite/2+x-m(0),hoehe/2-(y-m(1))])}];
  }
  // Zeichen der Haustierübung in die Tafelmitte legen. massstab: Bildpunkte des Fotos je mm.
  function vomFoto(ids,massstab){
    const keile=ids.flatMap(id=>sheepLesson.occurrences[id].cuts.map(c=>({stellung:sheepLesson.types[c.type].key,punkte:c.points})));
    const xs=keile.flatMap(k=>k.punkte.map(p=>p[0])),ys=keile.flatMap(k=>k.punkte.map(p=>p[1]));
    const mx=(Math.min(...xs)+Math.max(...xs))/2,my=(Math.min(...ys)+Math.max(...ys))/2;
    return keile.map(k=>({stellung:k.stellung,punkte:k.punkte.map(([x,y])=>[breite/2+(x-mx)/massstab,hoehe/2+(y-my)/massstab])}));
  }
  const SCHRITTE=[
    {id:'waagerecht',titel:'Ein waagerechter Keil',tasten:['A'],keile:()=>einKeil('a2'),
      text:'Drücke die Taste A. Zeige auf den dunklen Umriss auf der Tafel und klicke einmal.',
      wissen:'Der dicke Kopf liegt links, die Spitze zeigt nach rechts.'},
    {id:'senkrecht',titel:'Ein senkrechter Keil',tasten:['S'],keile:()=>einKeil('s2'),
      text:'Drücke die Taste S und setze den Keil auf den Umriss.',
      wissen:'Ein einzelner senkrechter Keil ist die Zahl 1.'},
    {id:'winkelhaken',titel:'Ein Winkelhaken',tasten:['D'],keile:()=>einKeil('d2'),
      text:'Drücke die Taste D und setze den Winkelhaken auf den Umriss.',
      wissen:'Ein einzelner Winkelhaken ist die Zahl 10.'},
    {id:'ad4',titel:'Dein erstes Zeichen: ad₄',tasten:['F'],keile:()=>vomFoto(['ad'],50),
      text:'Drücke die Taste F. Setze drei Keile, einen auf jeden Umriss.',
      wissen:'Das sumerische Zeichen ad₄ bedeutet hier „lahm“.'},
    {id:'udu',titel:'Das Zeichen udu',tasten:['A','S'],keile:()=>vomFoto(['u2'],85),
      text:'Setze mit A drei waagerechte Keile und mit S zwei senkrechte. Der kleine senkrechte Keil ist flach: Drücke S so oft, bis unter den Tasten „flach“ steht.',
      wissen:'udu heißt „Schaf“.'},
    {id:'wort',titel:'Dein erstes Wort: udu ad₄',tasten:['A','S','F'],keile:()=>vomFoto(['u2','ad'],85),
      text:'Schreibe links udu mit A und S, rechts ad₄ mit F. Kleine Keile schreibst du flach: Dieselbe Taste noch einmal ändert die Tiefe.',
      wissen:'udu ad₄ heißt „lahmes Schaf“. So steht es auf einer etwa 3700 Jahre alten Schultafel aus Nippur.'}
  ];
  const name={a:'waagerecht (A)',s:'senkrecht (S)',d:'als Winkelhaken (D)',f:'schräg abwärts (F)',e:'schräg aufwärts (E)'};
  // Rückmeldung aus dem Ergebnis von keilVergleich: {fertig, text}. Genannt wird immer nur ein nächster Schritt.
  function rueckmeldung(ergebnis,keile,geschrieben){
    if(!geschrieben)return {fertig:false,text:''};
    const n=ergebnis.passend.length,zuviel=ergebnis.ueberzaehlig.length;
    if(n===keile.length)return {fertig:true,text:zuviel?'Geschafft! '+(zuviel===1?'Ein Keil ist':zuviel+' Keile sind')+' zu viel, das macht hier nichts.':'Geschafft! '+(n===1?'Der Keil sitzt.':'Alle '+n+' Keile sitzen.')};
    const stand=keile.length>1?n+' von '+keile.length+' Keilen sitzen. ':'';
    const zurueck='Drücke Rückgängig';
    if(ergebnis.andereStellung.length)return {fertig:false,text:stand+'Ein Keil liegt richtig, zeigt aber in die falsche Richtung. '+zurueck+' und schreibe ihn '+name[keile[ergebnis.andereStellung[0].vorlage].stellung]+'.'};
    if(ergebnis.andereLaenge.length){
      const kurz=ergebnis.andereLaenge[0].kurz;
      return {fertig:false,text:stand+'Ein Keil ist zu '+(kurz?'kurz':'lang')+'. '+zurueck+'. Drücke seine Taste noch einmal, bis eine '+(kurz?'größere':'kleinere')+' Tiefe dasteht.'};
    }
    if(zuviel)return {fertig:false,text:stand+'Ein Keil liegt neben dem Umriss. '+zurueck+' und versuche es noch einmal.'};
    return {fertig:false,text:stand+'Weiter so.'};
  }
  // Neu hier: noch auf keiner Tafel außerhalb der ersten Schritte geschrieben und den Kurs nicht beendet.
  function neuHier(){
    try{
      for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.endsWith('-schreiben-v1')&&!k.startsWith('einstieg-'))return false;}
      return !SCHRITTE.every(s=>gemerkt().geschafft.includes(s.id));
    }catch{return false;}
  }
  function gemerkt(){
    let v;try{v=JSON.parse(localStorage.getItem(speicher));}catch{}
    return {schritt:Math.max(0,SCHRITTE.findIndex(s=>s.id===v?.schritt)),geschafft:Array.isArray(v?.geschafft)?v.geschafft:[]};
  }

  function oeffnen(reference,{onTafelWechsel=()=>{},onFertig=()=>{}}={}){
    reference.innerHTML=`<div class="head"><h2 id="referenceTitle">Erste Schritte</h2><p id="kursStand"></p></div>
<div class="body kurs"><h3 id="kursTitel" tabindex="-1"></h3><p id="kursText"></p>
<div class="row kursTasten" id="kursTasten" role="group" aria-label="Griffel für diesen Schritt"></div>
<svg id="kursBild" role="img"></svg><p id="kursWissen"></p><p id="kursMeldung" role="status"></p>
<div class="row atfNav"><button id="kursRueck" type="button" disabled>Rückgängig</button></div>
<div class="row atfNav"><button id="kursZurueck" type="button">◀ Zurück</button><button id="kursWeiter" type="button">Weiter ▶</button></div></div>`;
    const el=id=>reference.querySelector('#'+id),stand=gemerkt();
    let nr=stand.schritt,keile=[];
    const geschafft=new Set(stand.geschafft);
    function merken(){try{localStorage.setItem(speicher,JSON.stringify({schritt:SCHRITTE[nr].id,geschafft:[...geschafft]}));}catch{}}
    // Umriss zeichnen: neben der Tafel auf den Inhalt zugeschnitten, auf der Tafel das ganze Feld.
    function zeichne(svg,box,deckung=.8){
      svg.setAttribute('viewBox',box.join(' '));
      svg.replaceChildren(...keile.map(k=>{
        const p=document.createElementNS('http://www.w3.org/2000/svg','polygon');
        p.setAttribute('points',k.punkte.map(v=>v.join(',')).join(' '));
        p.setAttribute('fill','#514d43');p.setAttribute('fill-opacity',deckung);p.setAttribute('stroke','#1f1d18');p.setAttribute('stroke-width',box[2]/250);
        return p;
      }));
    }
    function zeige(neu,fokus){
      nr=neu;const s=SCHRITTE[nr];keile=s.keile();
      el('kursStand').textContent='Schritt '+(nr+1)+' von '+SCHRITTE.length;
      el('kursTitel').textContent=s.titel;el('kursText').textContent=s.text;el('kursWissen').textContent=s.wissen;
      // Dieselben Griffelknöpfe wie unter der Tafel, nur die für diesen Schritt.
      el('kursTasten').replaceChildren(...s.tasten.map(t=>{
        const vorbild=document.querySelector('#tools [data-tool='+t.toLowerCase()+']'),b=document.createElement('button');
        b.type='button';b.innerHTML=vorbild.innerHTML;b.onclick=()=>vorbild.click();return b;
      }));
      const xs=keile.flatMap(k=>k.punkte.map(p=>p[0])),ys=keile.flatMap(k=>k.punkte.map(p=>p[1])),rand=.4;
      const x=Math.min(...xs)-rand,y=Math.min(...ys)-rand;
      zeichne(el('kursBild'),[x,y,Math.max(...xs)+rand-x,Math.max(...ys)+rand-y]);
      el('kursBild').setAttribute('aria-label',s.titel+', '+keile.length+(keile.length===1?' Keil':' Keile'));
      el('kursZurueck').disabled=nr===0;
      el('kursWeiter').textContent=nr===SCHRITTE.length-1?'Zu den Haustieren ▶':'Weiter ▶';
      melde({fertig:false,text:''});merken();
      if(fokus)el('kursTitel').focus({preventScroll:true});
    }
    function melde({fertig,text}){
      el('kursMeldung').textContent=text;el('kursMeldung').classList.toggle('fertig',fertig);el('kursWeiter').classList.toggle('bereit',fertig);
      if(fertig&&!geschafft.has(SCHRITTE[nr].id)){geschafft.add(SCHRITTE[nr].id);merken();}
    }
    function gehe(d){
      const neu=nr+d;
      if(neu<0)return;
      if(neu>=SCHRITTE.length){onFertig();return;}
      zeige(neu,true);onTafelWechsel();
    }
    el('kursRueck').onclick=()=>document.getElementById('undo').click();
    el('kursZurueck').onclick=()=>gehe(-1);el('kursWeiter').onclick=()=>gehe(1);
    document.addEventListener('keydown',e=>{
      if(!reference.isConnected||e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('textarea,select,input:not([type=checkbox])'))return;
      if(e.key==='PageDown'&&nr<SCHRITTE.length-1||e.key==='PageUp'){e.preventDefault();gehe(e.key==='PageDown'?1:-1);}
    });
    zeige(nr);
    return {
      get storageKey(){return 'einstieg-'+SCHRITTE[nr].id+'-schreiben-v1';},
      get schritt(){return SCHRITTE[nr].id;},
      wedges(){return {box:[0,0,breite,hoehe],keile};},
      drawOverlay(svg){zeichne(svg,[0,0,breite,hoehe],.5);return breite/hoehe;},
      pruefen(ergebnis,geschrieben){el('kursRueck').disabled=!geschrieben;melde(rueckmeldung(ergebnis,keile,geschrieben));}
    };
  }
  return {SCHRITTE,rueckmeldung,neuHier,oeffnen};
})();
if(typeof module!=='undefined')module.exports=Einstieg;
