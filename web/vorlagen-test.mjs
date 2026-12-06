import assert from 'node:assert/strict';

export async function checkTemplates({call,evaluate,ready,url}){
  await call('Page.navigate',{url});
  const loaded=()=>ready('typeof board!=="undefined" && !!board');
  await loaded();
  assert.deepEqual(await evaluate("Array.from(byId('template')?.options||[],o=>o.text)"),
    ['Keilgruppe · N5147','Haustiere · drei Wörter']);
  const click=id=>evaluate('byId('+JSON.stringify(id)+').click()');
  const count=()=>evaluate("parseInt(byId('count').value,10)");
  async function switchTo(key,code){
    await evaluate("byId('template').focus()");
    for(const type of ['keyDown','keyUp'])
      await call('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code});
    await loaded();
    assert(await evaluate("document.activeElement===byId('template') && window.sameCanvas===byId('clay')"));
  }
  async function stamp(withOutline=true,position=0.5){
    const [x,y]=await evaluate(`(()=>{
      const canvas=byId('clay');canvas.scrollIntoView({block:'center'});
      const r=canvas.getBoundingClientRect();return [r.x+r.width*${position},r.y+r.height/2];
    })()`);
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
    assert.equal(await evaluate(`getComputedStyle(document.elementFromPoint(${x},${y})).cursor`),'none');
    assert.equal(await evaluate("board.render(); getComputedStyle(document.querySelector('#preview g')).display !== 'none'"),withOutline);
    for(const type of ['mousePressed','mouseReleased'])
      await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  }
  const variant=()=>evaluate("byId('variant').innerText");
  async function checkButtonCycle(tool,labels){
    for(const [index,label] of [...labels,labels[0]].entries()){
      await evaluate(`document.querySelector('[data-tool=${tool}]').click()`);
      assert.equal(await variant(),`${tool.toUpperCase()} · ${label} (${index%labels.length+1} von ${labels.length})`);
    }
  }
  await evaluate("window.sameCanvas=byId('clay');true");
  const animals=await count();
  await checkButtonCycle('a',['lang','mittel','kurz']);
  await checkButtonCycle('f',['lang','mittel','kurz']);
  await checkButtonCycle('s',['lang','kurz']);
  await evaluate("document.querySelector('[data-tool=f]').click()");
  await stamp();await click('undo');
  await click('showRef');
  await switchTo('Home',36);
  assert(await evaluate("byId('reference').hidden && byId('template').value==='n5147'"));
  assert(await evaluate("document.querySelector('[data-tool=f]').hidden"));
  await click('showRef');await click('drawing');
  assert(await evaluate("byId('photo').src.endsWith('/umzeichnung.svg')"));
  await click('original');
  assert(await evaluate("byId('photo').src.endsWith('/Original.png')"));
  const group=await count();
  await checkButtonCycle('s',['Vorlagengröße','lang','kurz']);
  await checkButtonCycle('d',['Vorlagengröße','kompakt']);
  await checkButtonCycle('a',['Vorlagengröße','lang','mittel','kurz']);
  const keyA=async()=>{
    for(const type of ['keyDown','keyUp'])
      await call('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA'});
  };
  await evaluate("byId('clay').focus()");
  const original=await variant();
  assert.match(original,/Vorlagengröße/);
  const cutArea=()=>evaluate('board.fields.reduce((area,height)=>area+(height<0),0)');
  const before=await cutArea();
  await stamp(true,0.3);
  const afterFirst=await cutArea();
  for(const [label,id] of [['lang','aL'],['mittel','aM']]){
    await keyA();
    assert((await variant()).includes('· '+label+' ('));
    await stamp(true,0.65);
    assert.equal(await evaluate("JSON.parse(localStorage.getItem('n5147-schreiben-v1')).actions.at(-1)[0]"),id);
    await click('undo');
  }
  await keyA();
  const smaller=await variant();
  assert.match(smaller,/kurz/);
  await stamp(true,0.65);
  const originalArea=afterFirst-before,shortArea=(await cutArea())-afterFirst;
  assert(shortArea>0 && originalArea>shortArea*2,'Zwei unterschiedlich große Vertiefungen nebeneinander');
  console.log(`N5147 waagerecht: Vorlagengröße ${originalArea}, kurz ${shortArea} vertiefte Rasterpunkte.`);
  await keyA();
  assert.equal(await variant(),original);
  await keyA();
  const remembered=await variant();
  await click('undo');await click('undo');
  await switchTo('End',35);
  assert.match(await variant(),/A · lang/);
  await switchTo('Home',36);
  assert.equal(await variant(),remembered);
  await evaluate("document.querySelector('[data-tool=s]').click();document.querySelector('[data-tool=a]').click()");
  assert.equal(await variant(),remembered,'Nach dem Haltungswechsel bleibt die Größe von A erhalten');
  await evaluate("document.querySelector('[data-tool=d]').click()");
  await click('outline');await stamp(false);
  assert.equal(await count(),group+1);
  await click('outline');await stamp();await click('undo');
  assert.equal(await count(),group+1);
  await switchTo('End',35);
  assert.equal(await count(),animals);
  await click('redo');assert.equal(await count(),animals+1);
  await evaluate("byId('words').firstElementChild.click();byId('signs').firstElementChild.click()");
  assert.equal(await count(),animals+1);
  await switchTo('Home',36);
  await call('Page.reload');await loaded();
  assert.equal(await evaluate("byId('template').value"),'n5147');
  await evaluate("document.querySelector('[data-tool=a]').click()");
  assert.equal(await variant(),remembered,'Nach dem Neuladen bleibt die Größe von A erhalten');
  assert.equal(await count(),group+1);
  await click('redo');assert.equal(await count(),group+2);
  await evaluate("window.sameCanvas=byId('clay');true");
  await switchTo('End',35);
  assert.equal(await count(),animals+1);
  await click('undo');assert.equal(await count(),animals);
  console.log('Vorlagenwechsel per Tastatur, gemeinsame Tafelansicht und beide Schreibverläufe nach Neuladen geprüft.');
}
