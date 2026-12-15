import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export async function checkSheep({call,evaluate,ready,proof,root,restartAtDoubleZoom}){
  const release=Boolean(restartAtDoubleZoom);
  const readyBoard=()=>ready('typeof board!=="undefined" && !!board && animalExercise');
  const button=id=>evaluate('byId('+JSON.stringify(id)+').click()');
  const key=async k=>{
    for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:k,code:'Key'+k.toUpperCase()});
  };
  const active=()=>evaluate("byId('variant').textContent");
  const move=(type,x,y)=>call('Input.dispatchMouseEvent',{type,x,y,...(type==='mouseMoved'?{}:{button:'left',clickCount:1})});
  const pressAt=async(wx,wy)=>{
    const [x,y]=await evaluate(`(()=>{const r=byId('clay').getBoundingClientRect(),p=new THREE.Vector3(${wx},${wy},0).project(board.camera);
      return [r.left+(1+p.x)*r.width/2,r.top+(1-p.y)*r.height/2]})()`);
    await move('mouseMoved',x,y);
    await move('mousePressed',x,y);
    await move('mouseReleased',x,y);
    const action=await evaluate("JSON.parse(localStorage.getItem('um-29-16-294-schreiben-v1')).actions.at(-1)");
    assert(action && Math.abs((action[1]-280)*.025-wx)<.055 && Math.abs((action[2]-200)*.025-wy)<.055,
      'Keil an angezeigter Stelle: '+JSON.stringify({action,wx,wy}));
    return action[0];
  };
  const fingerprint=()=>evaluate('board.fields.reduce((h,z)=>Math.imul(h^z,16777619)>>>0,2166136261)');
  const capture=async(name,clip)=>{
    const {data}=await call('Page.captureScreenshot',{format:'png',...(clip?{clip}: {})});
    await fs.writeFile(path.join(proof,name+'.png'),Buffer.from(data,'base64'));
  };
  const url=pathToFileURL(release?path.resolve(root,'../Keilschrift.html'):path.join(root,'haustiere.html')).href;
  const openOffline=async()=>{
    await call('Network.enable');
    await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await call('Page.navigate',{url});
    await readyBoard();
    assert.equal(await evaluate('navigator.onLine'),false);
  };
  if(release)await openOffline();else{await call('Page.navigate',{url});await readyBoard();}
  const viewport=()=>evaluate('({width:innerWidth,dpr:devicePixelRatio,outer:outerWidth})');
  const baseline=await viewport(),blank=await fingerprint();
  assert.equal(await evaluate("byId('count').value"),'0 Keile');
  if(release){
    for(const [k,label] of [['a','lang'],['a','mittel'],['s','lang'],['s','kurz'],
      ['a','mittel'],['a','kurz'],['a','lang'],['s','kurz']]){
      await key(k);assert((await active()).includes('· '+label+' ('),'Richtung/Größe '+k+' '+label);
    }
    await key('a');await button('in');await evaluate("byId('clay').scrollIntoView({block:'center'});board.render()");
    await pressAt(0,0);
    await evaluate('window.soloA=board.fields.slice();true');
    await button('undo');await pressAt(.2,0);await evaluate('window.soloB=board.fields.slice();true');const second=await fingerprint();
    await pressAt(0,0);const pair=await fingerprint();
    // Live-Abdruck (#34): Wo beide Keile schneiden, ist die Tafel mindestens so tief wie der flachere Einzelabdruck.
    // Die frühere Regel „tieferer Schnitt gewinnt“ gilt nur für Stempeltafeln, die Verdrängung ändert die Nachbarschaft.
    const overlap=await evaluate(`(()=>{let deep=0,wrong=0;board.fields.forEach((z,i)=>{
      if(soloA[i]<0&&soloB[i]<0){deep++;if(z>Math.max(soloA[i],soloB[i]))wrong++;}
    });return {deep,wrong}})()`);
    assert(overlap.deep>0);assert.equal(overlap.wrong,0);
    // Mit Verdrängung zählt die Reihenfolge: derselbe Verlauf ergibt dieselbe Tafel.
    await button('undo');await button('undo');await pressAt(.2,0);await pressAt(0,0);
    assert.equal(await fingerprint(),pair);
    await button('undo');assert.equal(await fingerprint(),second);await button('redo');assert.equal(await fingerprint(),pair);
    await button('undo');await button('undo');assert.equal(await fingerprint(),blank);await button('out');
  }
  assert.equal(await evaluate("byId('words').children.length"),3);assert.equal(await evaluate("byId('signs').children.length"),6);
  assert.match(await evaluate("byId('entry').textContent"),/ku₅-ku₅/);
  for(const [i,n] of [3,1,2,1,2,1].entries()){
    await evaluate(`byId('signs').children[${i}].click()`);
    if(release)assert.equal(await evaluate("byId('drawing').getAttribute('aria-pressed')"),'true');
    await button('drawing');await button('showCuts');
    assert(await evaluate("byId('cutNumber').length>0 && document.querySelector('#referenceImage polygon')!==null"));
    const container="byId('entry').nextElementSibling";
    const others=await evaluate(container+".querySelectorAll('button').length");assert.equal(others,n===1?0:n);
    if(n>1){
      await evaluate(container+".querySelector('summary')?.click()");
      await evaluate(container+".querySelector('button:last-of-type').click()");
    }
    await button('showCuts');
  }
  // Verdeckte Kanten der udu-Belege: Wort, Einzelzeichen und Hervorhebung zeichnen dieselben
  // gestrichelten Abschnitte, und zwar genau die aus den Angaben des Belegs.
  await button('drawing');
  for(const [k,id] of ['u2','u3','u4'].entries()){
    const dashes=`JSON.stringify([...document.querySelectorAll('#referenceImage g[data-cut^="${id}/"]')].map(g=>
      [g.dataset.cut,[...g.querySelectorAll('line[stroke-dasharray]')].map(l=>['x1','y1','x2','y2'].map(a=>+(+l.getAttribute(a)).toFixed(2)))])
      .sort((p,q)=>p[0].split('/')[1]-q[0].split('/')[1]))`;// Der hervorgehobene Keil liegt zuoberst.
    const expected=await evaluate(`JSON.stringify(sheepLesson.occurrences.${id}.cuts.map((c,index)=>['${id}/'+index,
      sheepLesson.outline('${id}',index).flatMap((segments,j)=>{const a=c.points[j],b=c.points[(j+1)%3];
        return segments.filter(s=>s.dashed).map(s=>[a[0]+(b[0]-a[0])*s.start,a[1]+(b[1]-a[1])*s.start,
          a[0]+(b[0]-a[0])*s.end,a[1]+(b[1]-a[1])*s.end].map(v=>+v.toFixed(2)));})]))`);
    const highlighted=async view=>{
      await button('showCuts');
      for(let i=0;i<await evaluate("byId('cutNumber').length");i++){
        await evaluate(`(()=>{const s=byId('cutNumber');s.selectedIndex=${i};s.dispatchEvent(new Event('change'));})()`);
        assert.equal(await evaluate(dashes),expected,view+' mit Keil '+(i+1)+' hervorgehoben · '+id);
      }
      await button('showCuts');
    };
    await evaluate(`byId('words').children[${k}].click()`);
    assert.equal(await evaluate(dashes),expected,'Wortansicht · '+id);
    await highlighted('Wortansicht');
    await evaluate("byId('signs').children[0].click()");
    await evaluate(`byId('entry').nextElementSibling.querySelectorAll('button')[${k}].click()`);
    assert.match(await evaluate("byId('entry').textContent"),new RegExp('^udu · Zeile '+(k+2)));
    assert.equal(await evaluate(dashes),expected,'Einzelzeichen · '+id);
    await highlighted('Einzelzeichen');
  }
  await evaluate("byId('words').children[1].click()");await button('original');
  await button('refIn');assert.equal(await evaluate("byId('refZoom').value"),'125 %');await button('refOut');
  await key('f');await key('f');assert.match(await active(),/mittel/);
  await key('s');await key('f');assert.match(await active(),/mittel/);
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'f',code:'KeyF',autoRepeat:true});
  assert.match(await active(),/mittel/);
  const actions=[];
  for(const i of release?[0,1,2]:[1]){
    await evaluate(`byId('words').children[${i}].click()`);
    if(release){
      await button('original');
      await evaluate(`(async()=>{const element=document.querySelector('#referenceImage image');
        if(!element)throw Error('Foto der gewählten Zeile fehlt');
        const image=new Image();image.src=element.getAttribute('href');await image.decode();
        if(image.naturalWidth!==1070||image.naturalHeight!==610)throw Error('Unerwarteter Fotoausschnitt');
      })()`);
      await button('drawing');
      await evaluate("byId('clay').scrollIntoView({block:'center'})");
    }
    const row=await evaluate(`sheepLesson.words[${i}].ids.flatMap(id=>sheepLesson.occurrences[id].cuts.map(c=>{
      const t=sheepLesson.types[c.type],p=c.points;
      const x=(p[0][0]+p[1][0])/2,y=(p[0][1]+p[1][1])/2;
      return {type:c.type,key:t.key,label:t.label,x:(x+.11*(p[2][0]-x)-635)/84,y:(501-y-.11*(p[2][1]-y))/84};
    }))`);
    actions.push(...row);
    for(const act of row){
      const isKey=await evaluate("document.querySelector('[data-tool][aria-pressed=true]').dataset.tool");
      if(isKey!==act.key)await key(act.key);
      for(let n=0;n<4&&!(await active()).includes('· '+act.label+' (');n++)await key(act.key);
      assert((await active()).includes('· '+act.label+' ('));
      assert.equal(await pressAt(act.x,act.y),act.type);
    }
    assert.equal(await evaluate("byId('count').value"),actions.length+' Keile');
    if(release)console.log('Zeile '+(i+2)+' gesetzt, '+actions.length+' Keile auf der Tafel.');
  }
  const count=await evaluate("byId('count').value");assert.equal(count,actions.length+' Keile');const hash=await fingerprint();
  const savedF=await evaluate("sheepLesson.types[JSON.parse(localStorage.getItem('um-29-16-294-schreiben-v1')).variants.f].label");
  await move('mouseMoved',1,1);await evaluate("board.render()");
  const strip=await evaluate(`(()=>{const r=byId('clay').getBoundingClientRect(),p=(px,py)=>{
    const v=new THREE.Vector3((px-635)/84,(501-py)/84,0).project(board.camera);
    return [r.x+(1+v.x)*r.width/2,r.y+(1-v.y)*r.height/2];};
    const [x,y]=p(125,391),[right,bottom]=p(1145,613);return {x,y,width:right-x,height:bottom-y,scale:2};})()`);
  if(!release)await capture('UM-Z3-Relief',strip);
  const imagePrefix=release?'Haustieruebung':'UM-Z3';
  await capture(imagePrefix+'-Schreiben');await button('inspect');await evaluate('board.render()');await capture(imagePrefix+'-Streiflicht');
  await button('clear');await button('undo');assert.equal(await fingerprint(),hash);
  await button('undo');await call('Page.reload');await readyBoard();await button('redo');assert.equal(await fingerprint(),hash);
  await key('f');assert((await active()).includes('· '+savedF+' ('));
  await key('e');assert.match(await active(),/E · mittel/);
  const all=await evaluate('Object.entries(sheepLesson.types).map(([id,t])=>({id,...t}))');
  const fingerprints=new Set();
  for(const t of all){
    if(!(await active()).startsWith(t.key.toUpperCase()+' ·'))await key(t.key);
    for(let i=0;i<4&&!(await active()).includes('· '+t.label+' (');i++)await key(t.key);
    const [x,y]=await evaluate("(()=>{const r=byId('clay').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height*.78]})()");
    await move('mousePressed',x,y);await move('mouseReleased',x,y);
    assert.equal(await evaluate("JSON.parse(localStorage.getItem('um-29-16-294-schreiben-v1')).actions.at(-1)[0]"),t.id);
    fingerprints.add(await fingerprint());await button('undo');assert.equal(await fingerprint(),hash);
  }
  assert.equal(fingerprints.size,all.length,'Alle Varianten ergeben unterscheidbare Reliefs');
  assert.equal(await evaluate("localStorage.getItem('n5147-schreiben-v1')"),null);
  if(release){
    await button('clear');assert.equal(await fingerprint(),blank);
    await button('undo');assert.equal(await fingerprint(),hash);
    await restartAtDoubleZoom();
    await openOffline();
    const doubled=await viewport();
    assert.equal(doubled.outer,baseline.outer);
    assert(Math.abs(doubled.dpr/baseline.dpr-2)<.02,'200 % Pixeldichte: '+JSON.stringify({baseline,doubled}));
    assert(Math.abs(2*doubled.width-baseline.width)<=2,'Halbierte CSS-Breite: '+JSON.stringify({baseline,doubled}));
    assert.equal(await fingerprint(),hash);
    assert.equal(await evaluate("byId('count').value"),count);
    assert(await evaluate("!byId('redo').disabled && !byId('undo').disabled"));
    await button('redo');assert.equal(await fingerprint(),blank);
    await button('undo');assert.equal(await fingerprint(),hash);
    const selectors=['#template','#write','#inspect','#undo','#redo','#clear','#outline','#in','#showRef',
      '[data-tool=a]','[data-tool=s]','[data-tool=d]','[data-tool=f]','[data-tool=e]',
      '#words button','#signs button','#original','#drawing','#refIn'];
    for(const selector of selectors){
      assert(await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});
        e.scrollIntoView({block:'center'});e.focus();const r=e.getBoundingClientRect();
        const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return document.activeElement===e && e.contains(hit) && r.left>=0 && r.right<=innerWidth+1;
      })()`),'Bedienelement bei 200 % erreichbar: '+selector);
    }
    await evaluate("byId('write').focus()");
    for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    assert(await evaluate("document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle!=='none'"));
    await evaluate("byId('clay').scrollIntoView({block:'center'});board.render()");
    await pressAt(0,-3.5);
    assert.equal(await evaluate("byId('count').value"),(actions.length+1)+' Keile');await button('undo');
    assert.equal(await fingerprint(),hash);
    await button('refIn');assert.equal(await evaluate("byId('zoom').value"),'100 %');
    await button('inspect');await evaluate("board.render()");
    const camera=await evaluate('board.camera.position.toArray()');
    await evaluate("byId('clay').focus()");
    for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight'});
    await evaluate("board.render()");
    assert.notDeepEqual(await evaluate('board.camera.position.toArray()'),camera);
    await button('write');assert.equal(await fingerprint(),hash);
    const checkState=()=>evaluate("({tablet:byId('zoom').value,reference:byId('refZoom').value,hidden:byId('reference').hidden})");
    await button('in');
    assert.deepEqual(await checkState(),{tablet:'125 %',reference:'125 %',hidden:false});
    await button('showRef');
    assert.deepEqual(await checkState(),{tablet:'125 %',reference:'125 %',hidden:true});
    await button('showRef');await button('refIn');
    assert.deepEqual(await checkState(),{tablet:'125 %',reference:'150 %',hidden:false});
    assert.equal(await fingerprint(),hash);
    await button('out');
    await evaluate("byId('clay').scrollIntoView({block:'center'});board.render()");
    assert(await evaluate("!byId('redo').disabled"));
    await pressAt(1,-3.5);
    const branched=await fingerprint();
    assert.notEqual(branched,hash);
    await call('Page.reload');await readyBoard();
    assert.equal(await fingerprint(),branched);
    assert(await evaluate("byId('redo').disabled"),'Verworfener Redo-Zweig bleibt nach Neuladen verworfen');
    await button('undo');assert.equal(await fingerprint(),hash);
    console.log(JSON.stringify({browser:(await call('Browser.getVersion')).product,entry:path.basename(new URL(url).pathname),
      rows:[2,3,4],offline:true,baseline,doubled,coldRestart:true,restored:hash,cleared:blank,controls:selectors.length}));
  }
  console.log(JSON.stringify({count,hash,placed:actions.map(a=>a.type),distinctStamps:fingerprints.size,words:3,signs:6,witnesses:10,zoom:true,highlight:true,variantRecall:true,reloadRedo:true}));
}
