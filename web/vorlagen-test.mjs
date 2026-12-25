import assert from 'node:assert/strict';

export async function checkTemplates({call,evaluate,ready,url}){
  await call('Page.navigate',{url});
  const loaded=()=>ready('typeof board!=="undefined" && !!board');
  await loaded();
  assert.deepEqual(await evaluate("Array.from(byId('template')?.options||[],o=>o.text)"),
    ['Erste Schritte · für Anfänger','Keilgruppe · N5147','Haustiere · drei Wörter','Eigene Vorlage · ATF-Datei']);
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
  async function waitFor(condition,message){
    for(let i=0;i<40;i++){if(await evaluate(condition))return;await new Promise(r=>setTimeout(r,100));}
    assert.fail(message);
  }
  // Vorlagenbild: ohne lokales Foto nur die Umzeichnung mit Hinweis, sonst beide Ansichten.
  // Der Wechsel lässt Tafel und Schreibverlauf unberührt.
  async function checkPicture(photoFile,shownExpression){
    const shown=()=>evaluate(shownExpression);
    const installed=await evaluate(`new Promise(done=>{const image=new Image();
      image.onload=()=>done(true);image.onerror=()=>done(false);image.src=${JSON.stringify(photoFile)};})`);
    const tablet=()=>evaluate(`JSON.stringify([byId('count').value,byId('undo').disabled,byId('redo').disabled,
      board.fields.reduce((area,height)=>area+(height<0),0)])`);
    const before=await tablet();
    const pressed=async view=>assert.deepEqual(
      await evaluate("['original','drawing'].map(id=>byId(id).getAttribute('aria-pressed'))"),
      view==='original'?['true','false']:['false','true']);
    if(installed){
      assert(await evaluate("byId('photoHint').hidden && !byId('original').disabled"));
      for(const view of ['drawing','original','drawing','original']){
        await click(view);assert.equal(await shown(),view);await pressed(view);
      }
    }else{
      await waitFor("byId('original').disabled",'Ohne Foto ist „Originalfoto“ deaktiviert');
      assert.equal(await shown(),'drawing');await pressed('drawing');
      assert(await evaluate("!byId('photoHint').hidden && byId('photoHint').innerText.includes('tools\\\\Vorlagen.ps1')"),
        'Lesbarer Hinweis auf die lokale Fotoeinrichtung');
      await click('original');assert.equal(await shown(),'drawing');await pressed('drawing');
    }
    assert.equal(await tablet(),before,'Der Ansichtswechsel erhält Tafel und Schreibverlauf');
    console.log(photoFile+': '+(installed?'Foto eingerichtet, beide Ansichten wählbar.':'Foto fehlt, Umzeichnung mit Hinweis.'));
  }
  const groupPicture="byId('photo').src.endsWith('/umzeichnung.svg')?'drawing':byId('photo').src.endsWith('/Original.png')?'original':byId('photo').src";
  const animalPicture="byId('referenceImage').querySelector('image')?'original':'drawing'";
  async function checkButtonCycle(tool,labels){
    // Ohne gespeicherte Wahl beginnt jede Stellung mit „mittel“, der zweiten Tiefe.
    for(let i=0;i<=labels.length;i++){
      const index=(i+1)%labels.length;
      await evaluate(`document.querySelector('[data-tool=${tool}]').click()`);
      const text=await variant(),prefix=`${tool.toUpperCase()} · ${labels[index]} (${index+1} von ${labels.length}) · `;
      assert(text.startsWith(prefix)&&/^\d+°$/.test(text.slice(prefix.length)),text);
    }
  }
  await evaluate("window.sameCanvas=byId('clay');true");
  const animals=await count();
  // Beide Vorlagen schreiben mit demselben Griffel: fünf Stellungen mit je einigen Tiefen (#43).
  const wedge=['flach 0,2 mm','mittel 0,35 mm','tief 0,55 mm'];
  await checkButtonCycle('a',wedge);
  await checkButtonCycle('f',wedge);
  await checkButtonCycle('s',wedge);
  await evaluate("document.querySelector('[data-tool=f]').click()");
  await stamp();await click('undo');
  await checkPicture('haustiere/zeilen.png',animalPicture);
  await click('showRef');
  await switchTo('ArrowUp',38);
  assert(await evaluate("byId('reference').hidden && byId('template').value==='n5147'"));
  assert(await evaluate("!document.querySelector('[data-tool=f]').hidden && !document.querySelector('[data-tool=e]').hidden"));
  await click('showRef');
  await checkPicture('../gruppe/Original.png',groupPicture);
  const group=await count();
  await checkButtonCycle('s',wedge);
  await checkButtonCycle('d',['flach 0,35 mm','mittel 0,5 mm','tief 0,65 mm']);
  await checkButtonCycle('e',wedge);
  await checkButtonCycle('a',wedge);
  const keyA=async()=>{
    for(const type of ['keyDown','keyUp'])
      await call('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA'});
  };
  await evaluate("byId('clay').focus()");
  await keyA();await keyA();
  const original=await variant();
  assert.match(original,/flach/);
  const cutArea=()=>evaluate('board.fields.reduce((area,height)=>area+(height<0),0)');
  const before=await cutArea();
  await stamp(true,0.3);
  const afterFirst=await cutArea();
  for(const [label,id] of [['mittel','a2']]){
    await keyA();
    assert((await variant()).includes('· '+label+' 0,'));
    await stamp(true,0.65);
    assert.equal(await evaluate("JSON.parse(localStorage.getItem('n5147-schreiben-v1')).actions.at(-1)[0]"),id);
    await click('undo');
  }
  await keyA();
  const deeper=await variant();
  assert.match(deeper,/· tief/);
  await stamp(true,0.65);
  const flatArea=afterFirst-before,deepArea=(await cutArea())-afterFirst;
  assert(flatArea>0 && deepArea>flatArea*2,'Zwei unterschiedlich große Vertiefungen nebeneinander');
  console.log(`N5147 waagerecht: flach ${flatArea}, tief ${deepArea} vertiefte Rasterpunkte.`);
  await keyA();
  assert.equal(await variant(),original);
  await keyA();await keyA();
  const remembered=await variant();
  await click('undo');await click('undo');
  await switchTo('ArrowDown',40);
  assert.match(await variant(),/A · mittel/);
  await switchTo('ArrowUp',38);
  assert.equal(await variant(),remembered);
  await evaluate("document.querySelector('[data-tool=s]').click();document.querySelector('[data-tool=a]').click()");
  assert.equal(await variant(),remembered,'Nach dem Stellungswechsel bleibt die Tiefe von A erhalten');
  await evaluate("document.querySelector('[data-tool=d]').click()");
  await click('outline');await stamp(false);
  assert.equal(await count(),group+1);
  await click('outline');await stamp();await click('undo');
  assert.equal(await count(),group+1);
  await switchTo('ArrowDown',40);
  assert.equal(await count(),animals);
  await click('redo');assert.equal(await count(),animals+1);
  await evaluate("byId('words').firstElementChild.click();byId('signs').firstElementChild.click()");
  assert.equal(await count(),animals+1);
  await switchTo('ArrowUp',38);
  await call('Page.reload');await loaded();
  assert.equal(await evaluate("byId('template').value"),'n5147');
  await evaluate("document.querySelector('[data-tool=a]').click()");
  assert.equal(await variant(),remembered,'Nach dem Neuladen bleibt die Tiefe von A erhalten');
  assert.equal(await count(),group+1);
  await checkPicture('../gruppe/Original.png',groupPicture);
  await click('redo');assert.equal(await count(),group+2);
  await evaluate("window.sameCanvas=byId('clay');true");
  await switchTo('ArrowDown',40);
  assert.equal(await count(),animals+1);
  await click('undo');assert.equal(await count(),animals);
  // Verschobener Ausschnitt: Eine leere Tafel öffnet sich trotzdem in ihrer Mitte.
  await click('in');await click('in');
  const [px,py]=await evaluate("(()=>{byId('clay').scrollIntoView({block:'center'});const r=byId('clay').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
  for(const [type,dy] of [['mousePressed',0],['mouseMoved',80],['mouseMoved',160],['mouseReleased',160]])
    await call('Input.dispatchMouseEvent',{type,x:px,y:py+dy,modifiers:8,button:'left',buttons:1,clickCount:1});
  const centre=()=>evaluate('board.render(),[board.camera.position.x,board.camera.position.y]');
  assert.notDeepEqual(await centre(),[0,0],'Umschalt + Ziehen verschiebt den Ausschnitt');
  await evaluate("byId('template').value='einstieg';byId('template').onchange()");await loaded();
  assert.equal(await count(),0);
  assert.deepEqual(await centre(),[0,0],'Leere Tafel öffnet sich in der Mitte');
  console.log('Vorlagenwechsel per Tastatur, gemeinsame Tafelansicht und beide Schreibverläufe nach Neuladen geprüft.');
}
