import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export async function checkSheep({call,evaluate,ready,proof,root}){
  const readyBoard=()=>ready('typeof board!=="undefined" && !!board && animalExercise');
  const button=id=>evaluate('byId('+JSON.stringify(id)+').click()');
  const key=async k=>{
    for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:k,code:'Key'+k.toUpperCase()});
  };
  const active=()=>evaluate("byId('variant').textContent");
  const move=(type,x,y)=>call('Input.dispatchMouseEvent',{type,x,y,...(type==='mouseMoved'?{}:{button:'left',clickCount:1})});
  const fingerprint=()=>evaluate('board.fields.reduce((h,z)=>Math.imul(h^z,16777619)>>>0,2166136261)');
  const capture=async(name,clip)=>{
    const {data}=await call('Page.captureScreenshot',{format:'png',...(clip?{clip}: {})});
    await fs.writeFile(path.join(proof,name+'.png'),Buffer.from(data,'base64'));
  };
  await call('Page.navigate',{url:pathToFileURL(path.join(root,'haustiere.html')).href});await readyBoard();
  assert.equal(await evaluate("byId('words').children.length"),3);assert.equal(await evaluate("byId('signs').children.length"),6);
  assert.match(await evaluate("byId('entry').textContent"),/ku₅-ku₅/);
  for(const [i,n] of [3,1,2,1,2,1].entries()){
    await evaluate(`byId('signs').children[${i}].click()`);await button('drawing');await button('showCuts');
    assert(await evaluate("byId('cutNumber').length>0 && document.querySelector('#referenceImage polygon')!==null"));
    const others=await evaluate("byId('entry').nextElementSibling.querySelectorAll('button').length");assert.equal(others,n===1?0:n);
    if(n>1)await evaluate("byId('entry').nextElementSibling.querySelector('button:last-of-type').click()");
    await button('showCuts');
  }
  await evaluate("byId('words').children[1].click()");await button('original');
  await button('refIn');assert.equal(await evaluate("byId('refZoom').value"),'125 %');await button('refOut');
  await key('f');await key('f');assert.match(await active(),/mittel/);
  await key('s');await key('f');assert.match(await active(),/mittel/);
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'f',code:'KeyF',autoRepeat:true});
  assert.match(await active(),/mittel/);
  const actions=await evaluate(`sheepLesson.words[1].ids.flatMap(id=>sheepLesson.occurrences[id].cuts.map(c=>{
    const t=sheepLesson.types[c.type],p=c.points;
    const x=(p[0][0]+p[1][0])/2,y=(p[0][1]+p[1][1])/2;
    return {type:c.type,key:t.key,label:t.label,x:(x+.11*(p[2][0]-x)-635)/84,y:(501-y-.11*(p[2][1]-y))/84};
  }))`);
  for(const act of actions){
    const isKey=await evaluate("document.querySelector('[data-tool][aria-pressed=true]').dataset.tool");
    if(isKey!==act.key)await key(act.key);
    for(let n=0;n<4&&!(await active()).includes('· '+act.label+' (');n++)await key(act.key);
    assert((await active()).includes('· '+act.label+' ('));
    const [x,y]=await evaluate(`(()=>{const r=byId('clay').getBoundingClientRect(),p=new THREE.Vector3(${act.x},${act.y},0).project(board.camera);return [r.left+(1+p.x)*r.width/2,r.top+(1-p.y)*r.height/2]})()`);
    await move('mousePressed',x,y);await move('mouseReleased',x,y);
    assert.equal(await evaluate("JSON.parse(localStorage.getItem('um-29-16-294-schreiben-v1')).actions.at(-1)[0]"),act.type);
  }
  const count=await evaluate("byId('count').value");assert.equal(count,actions.length+' Keile');const hash=await fingerprint();
  const savedF=await evaluate("sheepLesson.types[JSON.parse(localStorage.getItem('um-29-16-294-schreiben-v1')).variants.f].label");
  await move('mouseMoved',1,1);await evaluate("board.render()");
  const strip=await evaluate(`(()=>{const r=byId('clay').getBoundingClientRect(),p=(px,py)=>{
    const v=new THREE.Vector3((px-635)/84,(501-py)/84,0).project(board.camera);
    return [r.x+(1+v.x)*r.width/2,r.y+(1-v.y)*r.height/2];};
    const [x,y]=p(125,391),[right,bottom]=p(1145,613);return {x,y,width:right-x,height:bottom-y,scale:2};})()`);
  await capture('UM-Z3-Relief',strip);
  await capture('UM-Z3-Schreiben');await button('inspect');await evaluate('board.render()');await capture('UM-Z3-Streiflicht');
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
  console.log(JSON.stringify({count,hash,placed:actions.map(a=>a.type),distinctStamps:fingerprints.size,words:3,signs:6,witnesses:10,zoom:true,highlight:true,variantRecall:true,reloadRedo:true}));
}
