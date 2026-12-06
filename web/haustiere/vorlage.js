'use strict';
function openSheepReference(){
  const {words,signs,occurrences,types}=sheepLesson;
  const directions={a:'waagerecht',s:'senkrecht',d:'Winkelhaken',f:'rechts abwärts',e:'rechts aufwärts'};
  const el=id=>document.getElementById(id);
  const svgNode=(tag,attrs={})=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  };
  function button(parent,text,callback){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=callback;
    parent.append(b);return b;
  }
  document.title='Haustiere · UM 29-16-294';
  el('exerciseLink').href='index.html';el('exerciseLink').textContent='Zur Tafel N5147';
  el('referenceTitle').textContent='Haustiere · UM 29-16-294';
  el('clay').setAttribute('aria-label','Schreibtafel. A waagerecht, S senkrecht, D Winkelhaken, F rechts abwärts, E rechts aufwärts. Erneut drücken für die nächste Größe. Klick setzt den Abdruck.');
  const note=document.createElement('p');note.id='variant';note.setAttribute('role','status');
  el('tools').insertAdjacentElement('afterend',note);
  const f=button(el('tools'),'F · Rechts abwärts',()=>{});f.dataset.tool='f';
  f.innerHTML='<kbd>F</kbd>Rechts abwärts ↘';f.setAttribute('aria-pressed','false');
  const e=button(el('tools'),'E · Rechts aufwärts',()=>{});e.dataset.tool='e';
  e.innerHTML='<kbd>E</kbd>Rechts aufwärts ↗';e.setAttribute('aria-pressed','false');
  el('tools').insertAdjacentHTML('afterend','<small>Gleiche Taste erneut drücken, um die Größe zu wechseln.</small>');
  const nav=document.createElement('div');nav.className='lessonNav';
  nav.innerHTML='<div class="choices" id="words" role="group" aria-label="Wörter der Übung"></div><details id="signMenu" open><summary>Einzelzeichen</summary><div class="choices" id="signs" role="group" aria-label="Sechs Einzelzeichen"></div></details>';
  refView.before(nav);
  const title=document.createElement('h3');title.id='entry';nav.append(title);
  const witnesses=document.createElement('details');
  const witnessSummary=document.createElement('summary');witnessSummary.textContent='Weitere Belege';
  const witnessChoices=document.createElement('div');witnessChoices.className='choices';
  witnesses.append(witnessSummary,witnessChoices);nav.append(witnesses);
  const picture=svgNode('svg',{id:'referenceImage',role:'img',preserveAspectRatio:'xMidYMid meet'});
  photo.replaceWith(picture);
  const body=el('reference').querySelector('.body');
  const controls=document.createElement('div');controls.className='cutControls';
  controls.innerHTML='<label class="toggle"><input id="showCuts" type="checkbox"> Einzelnen Keil hervorheben</label><label id="chooseCut">Keil <select id="cutNumber"></select></label>';
  body.querySelector('.switch').after(controls);
  body.querySelector('a').href='https://cdli.earth/artifacts/228735/reader/126063';
  body.querySelector('a').textContent='Originalfoto und Umschrift · CDLI / Penn Museum';
  body.insertAdjacentHTML('beforeend',' · <a href="haustiere/Auswertung.html">Befund und Stempelmaße</a>');
  let line=3,sign=null,witness=0,draw=false,focusCut=0;
  const wordButtons=new Map(),signButtons=new Map();
  function entry(){
    const word=words.find(item=>item.line===line);
    return sign?{box:occurrences[signs[sign][witness]].box,ids:[signs[sign][witness]]}:word;
  }
  function switchEntry(newLine,newSign,newWitness=0){
    line=newLine;sign=newSign;witness=newWitness;focusCut=0;
    update();refView.scrollTo((refView.scrollWidth-refView.clientWidth)/2,(refView.scrollHeight-refView.clientHeight)/2);
  }
  for(const w of words){
    const b=button(el('words'),'Zeile '+w.line+' · '+w.text,()=>switchEntry(w.line,null));
    const gloss=document.createElement('small');gloss.textContent=w.meaning;b.append(gloss);
    wordButtons.set(w.line,b);
  }
  for(const name of Object.keys(signs))signButtons.set(name,button(el('signs'),name,()=>{
    draw=true;
    witnesses.open=false;
    switchEntry(line,name);
  }));
  el('original').onclick=()=>{draw=false;update();};
  el('drawing').onclick=()=>{draw=true;update();};
  el('showCuts').onchange=()=>{focusCut=0;update();};
  el('cutNumber').onchange=()=>{focusCut=el('cutNumber').selectedIndex;paint();};
  function strokes(){
    return entry().ids.flatMap(id=>occurrences[id].cuts.map(c=>({id,cut:c})));
  }
  function update(){
    const w=words.find(item=>item.line===line);
    for(const [n,b] of wordButtons)b.setAttribute('aria-pressed',!sign&&n===line);
    for(const [n,b] of signButtons)b.setAttribute('aria-pressed',n===sign);
    const witnessLabel=id=>{
      const word=words.find(item=>item.line===occurrences[id].line);
      return 'Zeile '+word.line+' · Zeichen '+(word.ids.indexOf(id)+1);
    };
    el('entry').textContent=sign?sign+' · '+witnessLabel(signs[sign][witness]):w.text+' · '+w.meaning;
    refView.classList.toggle('singleSign',Boolean(sign));
    // Keep the current button in the DOM while its witness is being compared by keyboard.
    if(witnessChoices.dataset.sign!==(sign||'')){
      witnessChoices.dataset.sign=sign||'';witnessChoices.replaceChildren();
      witnesses.hidden=!sign||signs[sign].length<2;
      if(!witnesses.hidden)for(const [i,id] of signs[sign].entries()){
        button(witnessChoices,(i===0?'Hauptbeleg':'Beleg '+(i+1))+' · '+witnessLabel(id),()=>switchEntry(line,sign,i));
      }
    }
    [...witnessChoices.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===witness));
    el('original').setAttribute('aria-pressed',!draw);el('drawing').setAttribute('aria-pressed',draw);
    controls.hidden=!draw;el('chooseCut').hidden=!el('showCuts').checked;
    const select=el('cutNumber');select.replaceChildren();
    for(const [i,{id,cut}] of strokes().entries()){
      const t=types[cut.type];select.add(new Option((i+1)+' · '+occurrences[id].sign+' · '+directions[t.key]+' '+t.label,i));
    }
    select.selectedIndex=focusCut;
    el('caption').textContent=draw?'Umzeichnung nach dem Foto. Gestrichelt sind verdeckte oder unsichere Konturen.':'Foto der Vorderseite © Penn Museum. Nachbarzeilen können in den Ausschnitt hineinragen.';
    if(el('original').disabled)el('caption').textContent+=' Für das lokale Originalfoto siehe README, Abschnitt „Originalfotos lokal ergänzen“.';
    paint();
  }
  function paint(){
    const box=entry().box,[x,y,w,h]=box;
    picture.replaceChildren();picture.setAttribute('viewBox',box.join(' '));
    picture.setAttribute('aria-label',(draw?'Umzeichnung':'Originalfoto')+' · '+el('entry').textContent);
    const defs=svgNode('defs'),clip=svgNode('clipPath',{id:'sampleCrop'});clip.append(svgNode('rect',{x,y,width:w,height:h}));defs.append(clip);
    const g=svgNode('g',{'clip-path':'url(#sampleCrop)'});picture.append(defs,g);
    if(!draw){g.append(svgNode('image',{href:'haustiere/zeilen.png',x:100,y:200,width:1070,height:610}));return;}
    g.append(svgNode('rect',{x,y,width:w,height:h,fill:'#fffbee'}));
    const highlight=el('showCuts').checked;
    let selected;
    for(const [i,{id,cut}] of strokes().entries()){
      const active=highlight&&i===focusCut;
      const p=cut.points, node=svgNode('g');
      const fill=active?'#ffd043':highlight?'#c9c4b9':'#514d43';
      node.append(svgNode('polygon',{points:p.map(v=>v.join(',')).join(' '),fill:cut.dashed.length===3&&!active?'#f2eee3':fill}));
      for(let j=0;j<3;j++){
        const a=p[j],b=p[(j+1)%3],dashed=cut.dashed.includes(j);
        const segment=(start,end,uncertain)=>{
          const props={x1:a[0]+(b[0]-a[0])*start,y1:a[1]+(b[1]-a[1])*start,
            x2:a[0]+(b[0]-a[0])*end,y2:a[1]+(b[1]-a[1])*end,
            stroke:active?'#151c18':highlight?'#68685f':'#242821','stroke-width':active?4:2.8};
          if(uncertain)props['stroke-dasharray']='6 5';
          node.append(svgNode('line',props));
        };
        if(id.startsWith('u')&&types[cut.type].key==='a'&&j!==0){
          const axis=occurrences[id].cuts.find(wedge=>wedge.type==='sL').points[2][0];
          const t=(axis-a[0])/(b[0]-a[0]),half=17/Math.abs(b[0]-a[0]);
          segment(0,t-half,dashed);segment(t-half,t+half,true);segment(t+half,1,dashed);
        }else segment(0,1,dashed);
      }
      if(highlight)node.onclick=()=>{focusCut=i;el('cutNumber').selectedIndex=i;paint();};
      g.append(node);
      if(active)selected=node;
    }
    if(selected)g.append(selected);
  }
  update();
  const referencePhoto=new Image();
  referencePhoto.onerror=()=>{
    el('original').disabled=true;
    draw=true;
    update();
  };
  referencePhoto.src='haustiere/zeilen.png';
}
