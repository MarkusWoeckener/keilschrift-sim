import assert from 'node:assert/strict';

// Ein vorübergehender Speicherfehler, danach Vorlagenwechsel, Rückkehr und ein weiterer Abdruck.
export async function checkSaveRecovery({call,evaluate,ready,url}){
  const key='um-29-16-294-schreiben-v1';
  const loaded=()=>ready('typeof board!=="undefined" && !!board');
  const saved=()=>evaluate(`JSON.parse(localStorage.getItem('${key}'))`);
  const status=()=>evaluate("byId('status').textContent");
  const count=()=>evaluate("byId('count').value");
  async function waitFor(condition,message){
    for(let i=0;i<100;i++){if(await evaluate(condition))return;await new Promise(r=>setTimeout(r,100));}
    assert.fail(message);
  }
  const editing="byId('write').textContent==='Schreiben'";
  async function stamp(position){
    const [x,y]=await evaluate(`(()=>{
      const c=byId('clay');c.scrollIntoView({block:'center'});board.render();
      const r=c.getBoundingClientRect();return [r.x+r.width*${position},r.y+r.height/2];
    })()`);
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
    for(const type of ['mousePressed','mouseReleased'])
      await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  }
  async function choose(value){
    await evaluate(`byId('template').value='${value}';byId('template').dispatchEvent(new Event('change'))`);
    await waitFor(editing,'Schreibzugriff nach Vorlagenwechsel fehlt');
  }
  await call('Page.navigate',{url});await loaded();
  await evaluate(`localStorage.removeItem('${key}')`);
  await call('Page.reload');await loaded();
  await waitFor(editing,'Schreibzugriff fehlt');
  await evaluate(`(()=>{
    const setItem=Storage.prototype.setItem;
    Storage.prototype.setItem=function(...args){
      if(window.failSaving)throw new DOMException('Speicher voll','QuotaExceededError');
      return setItem.apply(this,args);
    };
  })()`);
  await stamp(.3);
  assert.equal((await saved()).cursor,1);
  await evaluate('window.failSaving=true');
  await stamp(.4);
  assert.equal(await count(),'2 Keile');
  assert.match(await status(),/Eigene Änderungen liegen nur in dieser Sitzung vor/);
  assert.equal((await saved()).actions.length,1);
  await evaluate('window.failSaving=false');
  await choose('n5147');
  await choose('haustiere');
  assert.equal(await count(),'2 Keile');
  await stamp(.5);
  assert.equal(await status(),'');
  const full=await saved();
  assert.equal(full.actions.length,3);assert.equal(full.cursor,3);
  await evaluate("byId('undo').click()");
  assert.equal((await saved()).cursor,2);
  await call('Page.reload');await loaded();
  await waitFor(editing,'Schreibzugriff nach Neuladen fehlt');
  assert.equal(await count(),'2 Keile');
  assert(await evaluate("!byId('undo').disabled && !byId('redo').disabled"));
  await evaluate("byId('redo').click()");assert.equal(await count(),'3 Keile');
  assert(await evaluate("byId('redo').disabled"));
  await evaluate("byId('undo').click();byId('undo').click()");assert.equal(await count(),'1 Keil');
  assert.deepEqual((await saved()).actions,full.actions);
  // Gesperrter Speicher: schon der Zugriff auf localStorage und IndexedDB wirft (#34: gespeicherte Tafelstände).
  // Die Tafel startet trotzdem, rechnet aus dem Verlauf und schreibt in der Sitzung.
  await call('Page.enable');
  const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:
    "for(const name of ['localStorage','indexedDB'])Object.defineProperty(window,name,{get(){throw new DOMException('Speicher gesperrt','SecurityError')}})"});
  await call('Page.navigate',{url});
  await waitFor("typeof board!=='undefined' && !!board && "+editing,'Tafel startet bei gesperrtem Speicher nicht');
  assert.match(await status(),/nicht lesbar/);
  await stamp(.5);
  assert.equal(await count(),'1 Keil');
  assert.match(await status(),/Eigene Änderungen liegen nur in dieser Sitzung vor/);
  await evaluate('board.idle().then(()=>true)');
  assert(await evaluate('board.fields.some(v=>v<0)'),'Abdruck ohne IndexedDB gerechnet');
  await call('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  console.log('Speicherfehler: nach Vorlagenwechsel, Rückkehr und weiterem Abdruck vollständig gespeichert, Rückgängig und Wiederholen nach Neuladen an derselben Stelle. Gesperrter Speicher: Tafel startet und schreibt in der Sitzung.');
}
