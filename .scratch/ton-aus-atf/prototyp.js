'use strict';
// Ablauf: ATF-Text → Plan (plan.js) → Keil für Keil mit den Tonmodellen der App in das Feld drücken.
(()=>{
  const $=id=>document.getElementById(id),ansicht=tonAnsicht($('ton'));
  let sprache='',plan=null,feld=null,naechster=0,laeuft=false,lauf=null,zeilen=[],start=0,dauer=0,pfade=[],gpu=null;
  const warte=ms=>new Promise(r=>setTimeout(r,ms)),bildRate=()=>new Promise(r=>requestAnimationFrame(r));
  const zahl=(v,n=0)=>v.toFixed(n).replace('.',',');
  const TEMPO={langsam:900,normal:260,sofort:0};
  const stand=t=>{if($('stand').textContent!==t)$('stand').textContent=t;};

  function lesen(){
    let tafeln=[];try{tafeln=Atf.liesATF($('atf').value);}catch{}
    sprache=tafeln[0]?.sprache||'';zeilen=(tafeln[0]?.teile||[]).filter(t=>t.art==='zeile');
    const alt=$('zeile').value;
    $('zeile').replaceChildren(...(zeilen.length>1?[new Option('alle '+zeilen.length+' Zeilen','alle')]:[]),...zeilen.map((z,i)=>new Option('Zeile '+z.nr+': '+z.umschrift,i)));
    if([...$('zeile').options].some(o=>o.value===alt))$('zeile').value=alt;
  }
  async function vorbereiten(){
    await anhalten();
    const wahl=$('zeile').value,teil=!zeilen.length?[]:wahl==='alle'?zeilen:[zeilen[+wahl||0]];
    pfade=[];$('vorschau').replaceChildren();$('hinweis').textContent='';naechster=0;dauer=0;
    if(!teil.length){plan=null;stand('Im Text steht keine nummerierte Zeile, zum Beispiel: 1. a-na LUGAL');knoepfe();return;}
    plan=TafelPlan.planen(teil,$('stil').value);
    if(plan.nx>8000||plan.nx*plan.ny>9e6){stand('Dieser Text ist für den Prototyp zu groß. Bitte eine einzelne Zeile wählen.');plan=null;knoepfe();return;}
    feld=new Float32Array(plan.nx*plan.ny);ansicht.tafel(plan.breite,plan.hoehe,plan.nx,plan.ny,feld);ansicht.griffel(null);
    vorschau();
    $('hinweis').textContent=[plan.fehlend.length&&'Ohne Keildaten, bleibt frei: '+[...new Set(plan.fehlend)].join(', ')+'.',
      plan.unsicher.length&&'Automatisch erkannt, hier fehlt wahrscheinlich ein Keil: '+[...new Set(plan.unsicher)].join(', ')+'.'].filter(Boolean).join(' ');
    stand(plan.keile.length?plan.zeichen.length+' Zeichen, '+plan.keile.length+' Keile. „Schreiben“ startet.':'Für diese Zeile gibt es in dieser Zeichenform keine Keile.');
    knoepfe();
  }
  function vorschau(){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 '+plan.breite+' '+plan.hoehe);
    pfade=plan.keile.map(k=>{const p=document.createElementNS(ns,'path');p.setAttribute('d',umriss(k));svg.append(p);return p;});
    $('vorschau').replaceChildren(svg);
  }
  function umriss(k){
    const key=TafelPlan.aktion(k)[0];
    return 'M'+Griffel.umriss(key,k.winkel).map(([x,y])=>(k.x+x).toFixed(3)+' '+(plan.hoehe-k.y-y).toFixed(3)).join('L')+'Z';
  }
  function knoepfe(){
    const n=plan?.keile.length||0,fertig=naechster>=n;
    $('los').textContent=laeuft?'Pause':naechster&&!fertig?'Weiter schreiben':'Schreiben';
    $('los').disabled=!n||(fertig&&!laeuft);$('einzeln').disabled=laeuft||fertig;$('neu').disabled=!naechster&&!laeuft;$('bild').disabled=laeuft||!plan;
    $('fortschritt').max=n||1;$('fortschritt').value=naechster;
  }
  async function genau(){
    if($('modell').value!=='genau')return false;
    if(gpu===null){stand('Die Grafikkarte wird vorbereitet.');gpu=Boolean(MpmGpu)&&await MpmGpu.verfuegbar();
      if(!gpu){$('modell').value='einfach';$('modell').options[0].disabled=true;$('hinweis').textContent='Die genaue Simulation braucht WebGPU. Es schreibt die einfache Berechnung.';}}
    return gpu;
  }
  async function druecken(k,mitGpu){
    const ms=TEMPO[$('tempo').value],a=TafelPlan.aktion(k),{nx,ny}=plan;
    if(mitGpu){
      try{
        const szene=Mpm.vorbereiten(feld,nx,ny,a);
        await MpmGpu.rechnen(szene,ms?(n,_,haut)=>{const f=Float32Array.from(feld);Mpm.anwenden(f,nx,ny,szene,haut);ansicht.griffel(k,Mpm.tipAt(szene,n));ansicht.neu(f);}:undefined);
        Mpm.anwenden(feld,nx,ny,szene);ansicht.neu(feld);if(ms>500)await warte(ms-500);return;
      }catch(e){gpu=false;$('modell').value='einfach';$('hinweis').textContent='Die Grafikkarte ist ausgefallen. Es geht mit der einfachen Berechnung weiter.';}
    }
    const bewegen=async(von,bis,t)=>{const t0=performance.now();for(;;){const u=Math.min(1,(performance.now()-t0)/t);ansicht.griffel(k,von+(bis-von)*(.5-.5*Math.cos(Math.PI*u)));if(u>=1)break;await bildRate();}};
    if(ms)await bewegen(1.2,-k.tiefe,ms*.55);
    Hoehenfeld.eindruecken(feld,nx,ny,a);ansicht.neu(feld);
    if(ms)await bewegen(-k.tiefe,1.2,ms*.45);
  }
  function ansage(k){
    const z=plan.zeichen[k.zeichen];
    return 'Zeichen '+(k.zeichen+1)+' von '+plan.zeichen.length+': '+z.text+(z.name&&z.name.toLowerCase()!==z.text.toLowerCase()?' ('+z.name+')':'')+', '+z.keile.length+(z.keile.length===1?' Keil':' Keile');
  }
  async function schreiben(anzahl=Infinity){
    if(laeuft||!plan)return;
    laeuft=true;knoepfe();
    lauf=(async()=>{
      const mitGpu=await genau();ansicht.frei=false;let zeit=performance.now();
      while(laeuft&&naechster<plan.keile.length&&anzahl-->0){
        const k=plan.keile[naechster],z=plan.zeichen[k.zeichen];
        stand(ansage(k));pfade[naechster].classList.add('jetzt');
        if($('folgen').checked&&TEMPO[$('tempo').value])ansicht.nah(z.x+z.breite/2,z.y+1.5);
        await druecken(k,mitGpu&&gpu);
        pfade[naechster].classList.replace('jetzt','fertig');naechster++;$('fortschritt').value=naechster;
        // Ohne Zusehen: Seite etwa alle 50 ms atmen lassen.
        if(!TEMPO[$('tempo').value]&&performance.now()-zeit>50){dauer+=performance.now()-zeit;zeit=performance.now();await bildRate();}
      }
      dauer+=performance.now()-zeit;laeuft=false;ansicht.griffel(null);
      if(naechster>=plan.keile.length){ansicht.ganz();stand('Fertig: '+plan.zeichen.length+' Zeichen, '+plan.keile.length+' Keile in '+zahl(dauer/1000,1)+' Sekunden.');}
      else if(anzahl===Infinity)stand('Pause nach Keil '+naechster+' von '+plan.keile.length+'.');
      knoepfe();
    })();
    return lauf;
  }
  async function anhalten(){laeuft=false;await lauf;}
  $('los').onclick=()=>{if(laeuft){laeuft=false;$('los').disabled=true;}else schreiben();};
  $('einzeln').onclick=()=>schreiben(1);$('neu').onclick=vorbereiten;
  $('zeile').onchange=$('stil').onchange=vorbereiten;
  $('licht').oninput=()=>ansicht.licht(+$('licht').value);
  $('folgen').onchange=()=>{if(!$('folgen').checked)ansicht.ganz();};
  $('beispiel').onchange=()=>{
    const id=$('beispiel').value;if(id!=='eigen')$('atf').value=atfBeispiele[id];
    $('zeile').replaceChildren();lesen();
    $('stil').value=TafelPlan.stilFuer(sprache,zeilen);if(id==='brief')$('zeile').value='0';
    vorbereiten();if(id==='eigen')$('atf').focus();
  };
  let tipp=0;$('atf').oninput=()=>{$('beispiel').value='eigen';clearTimeout(tipp);tipp=setTimeout(()=>{const alt=sprache;lesen();if(sprache!==alt)$('stil').value=TafelPlan.stilFuer(sprache,zeilen);vorbereiten();},500);};
  $('bild').onclick=()=>{const a=document.createElement('a');a.href=ansicht.bild();a.download='Tafel-aus-ATF.png';a.click();};
  ansicht.licht(+$('licht').value);$('beispiel').onchange();
  window.prototyp={schreiben,vorbereiten,get plan(){return plan;},get feld(){return feld;},get gpu(){return gpu;},bild:()=>ansicht.bild(1600)};
})();
