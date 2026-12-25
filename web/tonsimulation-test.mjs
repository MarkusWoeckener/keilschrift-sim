import assert from 'node:assert/strict';

// Tonsimulation auf der Grafikkarte (#34, Teilschritt 34c): Läuft mit node web/pruefen.mjs --ton.
// In der Cloud rechnet WebGPU auf SwiftShader (CPU-Emulation): richtig, aber langsam. Die Zeiten je Abdruck
// sagen nur in Edge auf einer echten Grafikkarte etwas aus (Ziel dort: unter 200 ms je Keil).
export async function checkTone({call,evaluate,ready,events,url}){
  const storageKey='n5147-schreiben-v1';
  const loaded=()=>ready('typeof board!=="undefined" && !!board');
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const click=id=>evaluate('byId('+JSON.stringify(id)+').click()');
  const journal=()=>evaluate(`JSON.parse(localStorage.getItem('${storageKey}')||'{"actions":[],"cursor":0}')`);
  const tone=()=>evaluate("byId('ton').textContent");
  const fingerprint=()=>evaluate('board.fields.reduce((h,v)=>Math.imul(h^v,16777619)>>>0,2166136261)');
  const key=async(k,code,extra={})=>{for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:k,code,windowsVirtualKeyCode:extra.vk,modifiers:extra.modifiers||0});};
  const space=()=>key(' ','Space',{vk:32});
  const right=()=>key('ArrowRight','ArrowRight',{vk:39,modifiers:8});
  // Warten, bis die Tafel fertig gerechnet hat. Kurze Abfragen, weil ein Abdruck in SwiftShader lange dauert.
  async function idle(label,limit=15*60e3){
    const start=Date.now();
    while(await evaluate('board.engine.rechnet')){
      if(Date.now()-start>limit)throw Error(label+': Rechnung endet nicht');
      await delay(150);
    }
    await evaluate('board.idle().then(()=>true)');
    return evaluate('window.tonStart?performance.now()-window.tonStart:0');
  }
  const aimCentre=async()=>{
    await evaluate("byId('clay').scrollIntoView({block:'center'});byId('inspect').focus()");
    await key('Tab','Tab',{vk:9});
    assert(await evaluate("document.activeElement===byId('clay')"),'Tafel per Tab erreicht');
  };
  const mark=()=>evaluate('window.tonStart=performance.now();true');
  // Abweichung vom Höhenfeld-Abdruck derselben Aktion auf leerer Tafel, RMS über alle berührten Zellen in mm.
  const deviation=action=>evaluate(`(()=>{
    const n=1441*1521,ref=new Float32Array(n);
    Hoehenfeld.eindruecken(ref,1441,1521,Griffel.aufloesen(${JSON.stringify(action)}));
    let q=0,c=0;for(let i=0;i<n;i++){const z=Math.round(ref[i]/1e-4);if(!z&&!board.fields[i])continue;q+=((z-board.fields[i])*1e-4)**2;c++;}
    return Math.sqrt(q/c);
  })()`);
  await call('Page.enable');await call('Runtime.enable');await call('Log.enable');
  await call('Page.navigate',{url});await loaded();
  // Ohne natürlichen Ton: genaue Abdrücke, die sich mit dem Höhenfeld vergleichen lassen.
  await evaluate(`localStorage.removeItem('${storageKey}');localStorage.setItem('ansicht-v1','{"natuerlich":false}')`);
  await call('Page.reload');await loaded();
  for(let i=0;i<200&&await evaluate("MpmGpu.zustand==='pruefen'");i++)await delay(100);
  assert.equal(await evaluate('MpmGpu.zustand'),'bereit','WebGPU bereit: '+await evaluate('MpmGpu.grund()'));
  assert.match(await tone(),/^Ton: genaue Simulation auf der Grafikkarte$/);
  const gpu=await evaluate('MpmGpu.beschreibung');
  const times={};
  // Keil (A, 11°, tief) und Winkelhaken (D, 43°, tief) auf leerer Tafel, mit Einsinken, gegen das Höhenfeld.
  await aimCentre();
  for(const [tool,code,limit,deepest] of [['a','KeyA',.022,'a3'],['d','KeyD',.02,'d3']]){
    await click('clear');await evaluate("byId('clay').focus()");
    for(let i=0;i<6&&await evaluate('board.stylusKey()')!==deepest;i++)await key(tool,code);
    assert.equal(await evaluate('board.stylusKey()'),deepest);
    const frames=await evaluate('board.engine.statistik.bilder');
    await mark();await space();
    const action=(await journal()).actions.at(-1);
    assert.deepEqual(action.slice(3),[tool==='d'?43:11,'mpm-webgpu-v3'],'Neuer Abdruck als Simulation');
    assert(await evaluate('board.engine.rechnet'),'Abdruck rechnet asynchron');
    assert.match(await tone(),/rechnet/);
    times[tool+'Warten']=Math.round(await idle(tool));
    // Zeit im Rechner selbst (ohne die Abfragepausen dieser Prüfung), aufgeteilt in CPU-Vorbereitung, Grafikkarte, Übernahme.
    const z=await evaluate('board.engine.statistik.letzter');
    times[tool]=Math.round(z.gesamtMs);
    times[tool+'Teile']={vorbereiten:Math.round(z.vorbereitenMs),gpu:Math.round(z.gpuMs),rechnen:Math.round(z.rechnenMs),anwenden:Math.round(z.anwendenMs),bilder:z.bilder};
    assert(await evaluate('board.engine.statistik.bilder')>frames,'Einsinken mit Zwischenbildern');
    const rms=await deviation(action);
    assert(rms<=limit,`${tool.toUpperCase()}: RMS ${rms.toFixed(4)} mm über ${limit} mm`);
    times[tool+'Rms']=+rms.toFixed(4);
    assert.match(await tone(),/^Ton: genaue Simulation auf der Grafikkarte$/);
  }
  // Schnelle Klicks: alle in Reihenfolge im Verlauf, alle gerechnet.
  const computed=await evaluate("board.engine.statistik.modelle['mpm-webgpu-v3']");
  // Neben der Mitte: ein Keil in der Mitte nach „Tafel leeren“ läge schon als Stand vor.
  await click('clear');await evaluate("byId('clay').focus()");await key('a','KeyA');
  await right();await space();await right();await space();await right();await space();
  const quick=(await journal()).actions.slice(-3);
  assert.deepEqual(quick.map(a=>a[1]-quick[0][1]),[0,40,80],'Reihenfolge der schnellen Klicks');
  assert.equal(await evaluate("byId('count').value"),'3 Keile','Zähler sofort');
  await idle('schnelle Klicks');
  assert.equal(await evaluate("board.engine.statistik.modelle['mpm-webgpu-v3']")-computed,3);
  const three=await fingerprint();
  // Rückgängig während der Rechnung: danach entspricht die Tafel dem Verlauf.
  await right();await space();await click('undo');
  assert.equal(await evaluate("byId('count').value"),'3 Keile');
  await idle('Rückgängig');
  assert.equal(await fingerprint(),three,'Tafel wie vor dem zurückgenommenen Abdruck');
  // Neuladen mit gespeichertem Stand: kein Abdruck wird neu gerechnet.
  await call('Page.reload');await loaded();
  assert.equal(await evaluate('board.engine.statistik.abdruecke'),0,'Laden rechnet keinen Abdruck');
  assert.equal(await fingerprint(),three);
  await click('redo');await idle('Wiederholen nach Neuladen');
  assert.notEqual(await fingerprint(),three);
  await click('undo');assert.equal(await fingerprint(),three,'Zurück zum gespeicherten Stand');
  // Geräteverlust während der Rechnung: Rückfall auf das Höhenfeld, ohne Fehler im Protokoll.
  for(let i=0;i<200&&await evaluate("MpmGpu.zustand==='pruefen'");i++)await delay(100);
  events.length=0;
  await aimCentre();await space();
  await evaluate('MpmGpu.geraet.destroy();true');
  await idle('Geräteverlust');
  const lost=(await journal()).actions.at(-1);
  assert.equal(lost[4],'hoehenfeld-v2','Abdruck nach Geräteverlust als Höhenfeld gekennzeichnet');
  assert.match(await tone(),/^Ton: einfache Berechnung/);
  await space();
  assert.equal((await journal()).actions.at(-1)[4],'hoehenfeld-v2','Weitere Abdrücke mit dem Höhenfeld');
  assert.equal(await evaluate('board.engine.rechnet'),false,'Höhenfeld rechnet sofort');
  const errors=events.filter(e=>e.method==='Runtime.exceptionThrown'||
    e.method==='Runtime.consoleAPICalled'&&e.params.type==='error'||e.method==='Log.entryAdded'&&e.params.entry.level==='error');
  assert.deepEqual(errors.map(e=>JSON.stringify(e.params).slice(0,300)),[],'Keine Fehler im Konsolenprotokoll');
  await click('clear');
  // Ohne WebGPU: Abdruck mit dem Höhenfeld, Statuszeile nennt es.
  const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(Navigator.prototype,'gpu',{get:()=>undefined,configurable:true})"});
  await call('Page.reload');await loaded();
  for(let i=0;i<50&&await evaluate("MpmGpu.zustand==='pruefen'");i++)await delay(100);
  assert.match(await tone(),/^Ton: einfache Berechnung · keine Grafikkarte nutzbar/);
  await aimCentre();await key('a','KeyA');await space();
  const fallback=(await journal()).actions.at(-1);
  assert.equal(fallback[4],'hoehenfeld-v2');
  assert.equal(await evaluate('board.engine.rechnet'),false);
  const rms=await deviation(fallback);
  assert(rms<1e-6,'Höhenfeld ohne WebGPU wie das Höhenfeld selbst: RMS '+rms);
  await call('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  console.log('Tonsimulation: '+JSON.stringify({gpu,msJeAbdruck:{keil:times.a,winkelhaken:times.d},teile:{keil:times.aTeile,winkelhaken:times.dTeile},bisFertigGemeldet:{keil:times.aWarten,winkelhaken:times.dWarten},rms:{keil:times.aRms,winkelhaken:times.dRms},
    checks:['A und D auf leerer Tafel','Einsinken','schnelle Klicks','Rückgängig während der Rechnung','Laden ohne Rechnen','Geräteverlust','ohne WebGPU']}));
}
