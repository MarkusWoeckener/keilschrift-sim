import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function checkWriting({url,proof,call,evaluate,ready}){
  // Die Tafel öffnet sich mit einem Ausschnitt. Diese Prüfung rechnet von der ganzen Tafel aus.
  const loaded=async()=>{await ready('typeof board!=="undefined" && !!board');await evaluate("while(!byId('out').disabled)byId('out').click();true");};
  const click=id=>evaluate('byId('+JSON.stringify(id)+').click()');
  const count=()=>evaluate("byId('count').value");
  const state=()=>evaluate("JSON.parse(localStorage.getItem('n5147-schreiben-v1'))");
  const fingerprint=()=>evaluate('board.fields.reduce((h,v)=>Math.imul(h^v,16777619)>>>0,2166136261)');
  const key=async value=>{for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:value,code:'Key'+value.toUpperCase()});};
  const mouse=(type,x,y)=>call('Input.dispatchMouseEvent',{type,x,y,...(type==='mouseMoved'?{}:{button:'left',clickCount:1})});
  const point=async(px,py)=>evaluate(`(()=>{
    const v=new THREE.Vector3((${px}-198.5)/31.5,(196.5-${py})/31.5,0).project(board.camera);
    const box=byId('clay').getBoundingClientRect();return [box.left+box.width*(1+v.x)/2,box.top+box.height*(1-v.y)/2];
  })()`);
  const draw=async(x,y)=>{await mouse('mouseMoved',x,y);await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
  const screenshot=async name=>{
    await evaluate('board.render()');
    const {data}=await call('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(path.join(proof,name+'.png'),Buffer.from(data,'base64'));
  };
  await call('Page.navigate',{url});await loaded();
  assert.equal(await count(),'0 Keile');const blank=await fingerprint();
  const depths=[];
  for(const [tool,x,y] of [['a',138,135],['s',95,162],['a',149,218],['d',306,222]]){
    await key(tool);const p=await point(x,y);await mouse('mouseMoved',...p);
    assert.equal(await evaluate(`board.render();document.querySelector('[data-tool="${tool}"]').getAttribute('aria-pressed')`),'true');
    assert(await evaluate("!!document.querySelector('#preview path').getAttribute('d') && document.querySelector('#preview g').style.display!=='none'"));
    await draw(...p);
    const last=(await state()).actions.at(-1);assert.equal(last[0],tool+'2','Anfangstiefe „mittel“ der Stellung');
    assert(Math.abs((last[1]-720)*.025-(x-198.5)/31.5)<.06);
    assert(Math.abs((last[2]-760)*.025-(196.5-y)/31.5)<.06);
    const depth=await evaluate(`(()=>{
      let lowest=0;
      for(let y=-8;y<=8;y++)for(let x=-8;x<=8;x++)
        lowest=Math.min(lowest,board.fields[(${last[2]}+y)*1441+${last[1]}+x]);
      return -lowest*1e-4;
    })()`);
    // Der Grund federt im Höhenfeld um 8 % der Eindrucktiefe zurück (Hoehenfeld.standard.rueck).
    // Mit natürlichem Ton fällt jeder Keil zufällig bis 7 % tiefer oder flacher aus.
    const wanted=.92*(tool==='d'?.5:.35);
    assert(Math.abs(depth-wanted)<.07*wanted+.01,'Tiefe am Kopf der gewählten Tiefenstufe');
    depths.push(+depth.toFixed(4));
  }
  assert.equal(await count(),'4 Keile');const four=await fingerprint();assert.notEqual(four,blank);
  await evaluate("byId('outline').click();board.render()");assert.equal(await evaluate("document.querySelector('#preview g').style.display"),'none');
  await click('outline');
  await click('refIn');await click('drawing');
  assert.equal(await evaluate("byId('refZoom').value+' '+byId('zoom').value"),'125 % 100 %');
  await evaluate("byId('photo').decode()");assert.equal(await evaluate("byId('photo').naturalWidth"),333);
  await click('original');await click('refOut');await click('showRef');assert(await evaluate("byId('reference').hidden"));
  await click('showRef');await click('in');assert.equal(await evaluate("byId('refZoom').value+' '+byId('zoom').value"),'100 % 125 %');
  await click('redo');await click('undo');const three=await fingerprint();assert.notEqual(three,four);
  await call('Page.reload');await loaded();assert.equal(await count(),'3 Keile');assert.equal(await fingerprint(),three);
  await click('redo');assert.equal(await fingerprint(),four);await click('clear');assert.equal(await fingerprint(),blank);
  await call('Page.reload');await loaded();await click('undo');assert.equal(await fingerprint(),four);
  await mouse('mouseMoved',1,1);await screenshot('Schreibtafel');
  await click('inspect');await evaluate('board.render()');const camera=await evaluate('board.ansicht()');
  const p=await point(150,200);await mouse('mousePressed',...p);await mouse('mouseMoved',p[0]+35,p[1]+12);await mouse('mouseReleased',p[0]+35,p[1]+12);
  await evaluate('board.render()');assert.notDeepEqual(await evaluate('board.ansicht()'),camera);
  await draw(...p);assert.equal(await fingerprint(),four);assert.equal(await count(),'4 Keile');
  await screenshot('Schreibtafel-Streiflicht');
  await click('write');await click('undo');await key('d');await draw(...await point(220,190));
  assert(await evaluate("byId('redo').disabled"));assert.equal(await count(),'4 Keile');
  await click('undo');assert.equal(await count(),'3 Keile');
  console.log(JSON.stringify({browser:(await call('Browser.getVersion')).product,count:4,depthsMm:depths,blank,three,four,
    checks:['A/S/D','four positions','outline switch','independent zoom','reference switch','undo/redo after reload','clear + undo after reload','orbit without editing','new history branch']}));
}
