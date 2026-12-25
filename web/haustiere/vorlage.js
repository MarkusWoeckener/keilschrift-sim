'use strict';
function openSheepReference(reference,photo){
  const refView=photo.parentElement;
  const {words,signs,occurrences,types,outline}=sheepLesson;
  const directions={a:'waagerecht',s:'senkrecht',d:'Winkelhaken',f:'rechts abwärts',e:'rechts aufwärts'};
  const el=id=>reference.querySelector('#'+id);
  const svgNode=(tag,attrs={})=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  };
  function button(parent,text,callback){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=callback;
    parent.append(b);return b;
  }
  el('referenceTitle').textContent='Haustiere · UM 29-16-294';
  const nav=document.createElement('div');nav.className='lessonNav';
  nav.innerHTML='<div class="choices" id="words" role="group" aria-label="Wörter der Übung"></div><details id="signMenu" open><summary>Einzelzeichen</summary><div class="choices" id="signs" role="group" aria-label="Sechs Einzelzeichen"></div></details>';
  refView.before(nav);
  const title=document.createElement('h3');title.id='entry';nav.append(title);
  // Wie bei der ATF-Vorlage: Zeile in Keilschrift und Zeilenwechsel mit Knöpfen oder Bild↑/Bild↓.
  const glyphs=document.createElement('div');glyphs.id='sheepKeil';glyphs.className='keilZeile';glyphs.setAttribute('aria-hidden','true');
  const lineNav=document.createElement('div');lineNav.className='row atfNav';
  lineNav.innerHTML='<button id="sheepBack" type="button">◀ Vorige Zeile</button><button id="sheepNext" type="button">Nächste Zeile ▶</button><span><kbd>Bild↑</kbd> <kbd>Bild↓</kbd></span>';
  const witnesses=document.createElement('details');
  const witnessSummary=document.createElement('summary');witnessSummary.textContent='Weitere Belege';
  const witnessChoices=document.createElement('div');witnessChoices.className='choices';
  witnesses.append(witnessSummary,witnessChoices);nav.append(witnesses);nav.append(glyphs,lineNav);
  const picture=svgNode('svg',{id:'referenceImage',role:'img',preserveAspectRatio:'xMidYMid meet'});
  photo.replaceWith(picture);
  const body=reference.querySelector('.body');
  const controls=document.createElement('div');controls.className='cutControls';
  controls.innerHTML='<label class="toggle"><input id="showCuts" type="checkbox"> Einzelnen Keil hervorheben</label><label id="chooseCut">Keil <select id="cutNumber"></select></label>';
  body.querySelector('.switch').after(controls);
  body.insertAdjacentHTML('beforeend','<a href="https://cdli.earth/artifacts/228735/reader/126063">Originalfoto und Umschrift · CDLI / Penn Museum</a> · <a href="haustiere/Auswertung.html">Befund und Quellen</a>');
  let line=2,sign=null,witness=0,focusCut=0,shownView,pictureSwitch;
  // shownView wird schon beim ersten Zeichnen gebraucht, bevor bindPictureChoice zurückkehrt.
  const drawn=()=>shownView==='drawing';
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
    pictureSwitch.choose('drawing');
    witnesses.open=false;
    switchEntry(line,name);
  }));
  const lineNumbers=words.map(w=>w.line);
  function stepLine(delta){
    const i=lineNumbers.indexOf(line)+delta;
    if(i>=0&&i<lineNumbers.length)switchEntry(lineNumbers[i],null);
  }
  el('sheepBack').onclick=()=>stepLine(-1);el('sheepNext').onclick=()=>stepLine(1);
  document.addEventListener('keydown',e=>{
    if(!reference.isConnected||e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('textarea,select,input:not([type=checkbox])'))return;
    if(e.key==='PageDown'||e.key==='PageUp'){e.preventDefault();stepLine(e.key==='PageDown'?1:-1);}
  });
  // Altbabylonische Schrift erst laden, wenn die Übung gezeigt wird.
  const glyphText=()=>{
    if(typeof Atf==='undefined')return '';
    const text=sign||words.find(item=>item.line===line).text;
    return Atf.zeichenText({woerter:Atf.liesZeile(text)});
  };
  if(typeof KeilSchriften!=='undefined')KeilSchriften.waehlen('ob').then(({stapel})=>reference.style.setProperty('--keil',stapel));
  el('showCuts').onchange=()=>{focusCut=0;update();};
  el('cutNumber').onchange=()=>{focusCut=el('cutNumber').selectedIndex;paint();};
  function strokes(){
    return entry().ids.flatMap(id=>occurrences[id].cuts.map((cut,index)=>({id,cut,index})));
  }
  function update(){
    const w=words.find(item=>item.line===line);
    for(const [n,b] of wordButtons)b.setAttribute('aria-pressed',!sign&&n===line);
    for(const [n,b] of signButtons)b.setAttribute('aria-pressed',n===sign);
    const witnessLabel=id=>{
      const word=words.find(item=>item.line===occurrences[id].line);
      return 'Zeile '+word.line+' · Zeichen '+(word.ids.indexOf(id)+1);
    };
    el('sheepKeil').textContent=glyphText();
    el('sheepBack').disabled=Boolean(!sign&&line===lineNumbers[0]);el('sheepNext').disabled=Boolean(!sign&&line===lineNumbers.at(-1));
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
    controls.hidden=!drawn();el('chooseCut').hidden=!el('showCuts').checked;
    const select=el('cutNumber');select.replaceChildren();
    for(const [i,{id,cut}] of strokes().entries()){
      const t=types[cut.type];select.add(new Option((i+1)+' · '+occurrences[id].sign+' · '+directions[t.key]+' '+t.label,i));
    }
    select.selectedIndex=focusCut;
    el('caption').textContent=drawn()?'Umzeichnung nach dem Foto. Gestrichelt sind verdeckte oder unsichere Konturen.':'Foto der Vorderseite © Penn Museum. Nachbarzeilen können in den Ausschnitt hineinragen.';
    paint();
  }
  // Bild des gewählten Worts oder Zeichens in ein SVG zeichnen. Die Vorlage nutzt dafür Foto oder Umzeichnung samt
  // Hervorhebung, die Überlagerung auf der Tafel immer die schlichte Umzeichnung.
  function draw(target,{photo=false,highlight=false,clipId='sampleCrop',deckung=1}={}){
    const box=entry().box,[x,y,w,h]=box;
    target.replaceChildren();target.setAttribute('viewBox',box.join(' '));
    const defs=svgNode('defs'),clip=svgNode('clipPath',{id:clipId});clip.append(svgNode('rect',{x,y,width:w,height:h}));defs.append(clip);
    const g=svgNode('g',{'clip-path':'url(#'+clipId+')'});target.append(defs,g);
    if(photo){g.append(svgNode('image',{href:'haustiere/zeilen.png',x:100,y:200,width:1070,height:610}));return;}
    g.append(svgNode('rect',{x,y,width:w,height:h,fill:'#fffbee'}));
    let selected;
    for(const [i,{id,cut,index}] of strokes().entries()){
      const active=highlight&&i===focusCut;
      const p=cut.points, node=svgNode('g',{'data-cut':id+'/'+index});
      const fill=active?'#ffd043':highlight?'#c9c4b9':'#514d43';
      node.append(svgNode('polygon',{points:p.map(v=>v.join(',')).join(' '),fill:cut.dashed.length===3&&!active?'#f2eee3':fill,'fill-opacity':deckung}));
      for(const [j,segments] of outline(id,index).entries()){
        const a=p[j],b=p[(j+1)%3];
        for(const {start,end,dashed} of segments){
          const props={x1:a[0]+(b[0]-a[0])*start,y1:a[1]+(b[1]-a[1])*start,
            x2:a[0]+(b[0]-a[0])*end,y2:a[1]+(b[1]-a[1])*end,
            stroke:active?'#151c18':highlight?'#68685f':'#242821','stroke-width':active?4:2.8};
          if(dashed)props['stroke-dasharray']='6 5';
          node.append(svgNode('line',props));
        }
      }
      if(highlight)node.onclick=()=>{focusCut=i;el('cutNumber').selectedIndex=i;paint();};
      g.append(node);
      if(active)selected=node;
    }
    if(selected)g.append(selected);
  }
  let onEntryChange=()=>{};
  function paint(){
    const [,,w,h]=entry().box;
    // Die Wortansicht übernimmt das Seitenverhältnis ihres Ausschnitts, damit keine leeren Streifen bleiben.
    const ratio=sign?'':w+' / '+h;
    picture.style.aspectRatio=ratio;refView.style.aspectRatio=ratio;
    draw(picture,{photo:!drawn(),highlight:el('showCuts').checked});
    picture.setAttribute('aria-label',(drawn()?'Umzeichnung':'Originalfoto')+' · '+el('entry').textContent);
    onEntryChange();
  }
  pictureSwitch=bindPictureChoice(reference,'haustiere/zeilen.png',view=>{shownView=view;update();});
  // Für die Umzeichnung auf der Tafel: aktuelles Wort oder Zeichen zeichnen und über Wechsel informieren.
  return {
    // Keile des gewählten Worts oder Zeichens für den Vergleich mit der eigenen Schrift (Fotokoordinaten).
    wedges(){return {box:entry().box,keile:strokes().map(({cut})=>({stellung:types[cut.type].key,punkte:cut.points}))};},
    drawOverlay(target){draw(target,{clipId:'overlayCrop',deckung:.6});const [,,w,h]=entry().box;return w/h;},
    set onChange(callback){onEntryChange=callback;}
  };
}
