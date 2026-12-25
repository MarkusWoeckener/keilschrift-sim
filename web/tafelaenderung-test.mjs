import assert from 'node:assert/strict';

// Tafel im Browser: Keile ändern, Tafelgröße, natürlicher Ton, Tafeldatei, Keile prüfen bei ATF.
// Läuft mit node web/pruefen.mjs --tafel.
export async function checkTablet({call,evaluate,ready,url}){
  const storageKey='n5147-schreiben-v1',loaded=()=>ready('typeof board!=="undefined" && !!board');
  const click=id=>evaluate('byId('+JSON.stringify(id)+').click()');
  const count=()=>evaluate("parseInt(byId('count').value,10)");
  const text=id=>evaluate('byId('+JSON.stringify(id)+').textContent');
  // Gespeicherte Stände kommen aus IndexedDB, also erst nach dem Rechnen vergleichen.
  const fingerprint=()=>evaluate('board.idle().then(()=>board.fields.reduce((h,v)=>Math.imul(h^v,16777619)>>>0,2166136261))');
  const journal=()=>evaluate(`JSON.parse(localStorage.getItem('${storageKey}'))`);
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const key=async(k,code,vk,modifiers=0)=>{for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:k,code,windowsVirtualKeyCode:vk,modifiers});};
  const until=async(condition,label)=>{for(let i=0;i<150;i++){if(await evaluate(condition))return;await delay(100);}throw Error(label+': '+await text('status'));};
  const size=value=>evaluate(`(()=>{const s=byId('size');s.value='${value}';s.dispatchEvent(new Event('change'));return board.idle().then(()=>true)})()`);
  const m='hoehenfeld-v2',wedges=[['a2',200,260,11,m],['a2',200,200,11,m],['s2',330,250,11,m],['d2',420,200,43,m]];
  await call('Page.navigate',{url});await loaded();
  await evaluate(`localStorage.clear();localStorage.setItem('${storageKey}',${JSON.stringify(JSON.stringify({actions:wedges,cursor:4}))})`);
  await call('Page.reload');await loaded();
  assert.equal(await count(),4);
  const start=await fingerprint();
  // Die frühere kleine Tafel (14 × 10 mm) liegt jetzt in der Mitte der kleinsten echten Tafel. Alle Keile sind da und im Bild.
  assert.equal(await evaluate('board.groesse'),'quittung');assert.equal(await evaluate('board.fields.length'),1441*1521);
  assert(await evaluate('board.fields[(200+560)*1441+220+440]<-1000'),'Keil an seiner Stelle um die Mitte');
  assert(await evaluate(`${JSON.stringify(wedges.map(w=>[w[1]+440,w[2]+560]))}.every(([x,y])=>{const v=new THREE.Vector3(x*.025-18,y*.025-19,0).project(board.camera);return Math.abs(v.x)<1&&Math.abs(v.y)<1})`),'Ausschnitt zeigt alle Keile');

  // Ändern mit der Tastatur: durchgehen, verschieben, löschen, alles rücknehmbar.
  await click('change');await evaluate("byId('clay').focus()");
  assert(await evaluate("byId('deleteWedge').disabled&&!byId('changeTools').hidden"));
  await key(' ','Space',32);await key(' ','Space',32);
  assert.match(await text('chosen'),/^Keil 2 von 4 · Mittel · waagerecht$/);
  await key('ArrowDown','ArrowDown',40,8);await key('ArrowRight','ArrowRight',39);
  await until(`JSON.parse(localStorage.getItem('${storageKey}')).cursor===5`,'Verschieben eingetragen');
  assert.deepEqual((await journal()).actions.at(-1),['verschoben',1,644,720],'Mehrere Pfeiltasten ergeben eine Änderung');
  assert.equal(await count(),4);assert.notEqual(await fingerprint(),start);
  await key('Delete','Delete',46);
  assert.equal(await count(),3);assert.deepEqual((await journal()).actions.at(-1),['weg',1]);
  await click('undo');await click('undo');
  assert.equal(await count(),4);assert.equal(await fingerprint(),start,'Rückgängig stellt die Tafel her');
  // Mit der Maus: anklicken und ziehen. Ein Klick daneben hebt die Auswahl auf und setzt keinen Keil.
  const at=([gx,gy])=>evaluate(`(()=>{byId('clay').scrollIntoView({block:'center'});board.render();const r=byId('clay').getBoundingClientRect(),
    v=new THREE.Vector3(${gx}*.025-18,${gy}*.025-19,0).project(board.camera);return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]})()`);
  const mouse=(type,[x,y])=>call('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
  const from=await at([780,795]),to=await at([780,715]);
  await mouse('mousePressed',from);assert.match(await text('chosen'),/^Keil 3 von 4/);
  await mouse('mouseMoved',[from[0],(from[1]+to[1])/2]);await mouse('mouseMoved',to);await mouse('mouseReleased',to);
  const moved=(await journal()).actions.at(-1);
  assert.equal(moved[0],'verschoben');assert(Math.abs(moved[2]-770)<=2&&Math.abs(moved[3]-730)<=2,'Gezogen: '+moved);
  const empty=await at([500,620]);await mouse('mousePressed',empty);await mouse('mouseReleased',empty);
  assert.equal(await count(),4);assert.match(await text('chosen'),/Noch kein Keil gewählt/);
  await click('undo');await click('write');

  // Tafelgröße: Die Keile bleiben um die Mitte stehen, zurück ergibt dieselbe Tafel.
  await size('brief');assert.equal(await evaluate('board.groesse'),'brief');assert.equal(await count(),4);
  assert.equal(await evaluate('board.fields.length'),2081*3681);
  const middle=await evaluate('board.fields[(260+1640)*2081+220+760]');
  await call('Page.reload');await loaded();
  assert.equal(await evaluate("byId('size').value"),'brief','Größe nach Neuladen');
  assert.equal(await evaluate('board.fields[(260+1640)*2081+220+760]'),middle);
  await size('quittung');assert.equal(await fingerprint(),start);
  assert.equal(await evaluate('board.fields[(260+560)*1441+220+440]'),middle);

  // Natürlicher Ton: neuer Keil mit Handzahl, ohne Häkchen ohne.
  await evaluate("byId('clay').focus()");await key('ArrowUp','ArrowUp',38);await key(' ','Space',32);
  assert(Number.isInteger((await journal()).actions.at(-1)[5]),'Handzahl');
  await click('natural');await key(' ','Space',32);
  assert.equal((await journal()).actions.at(-1).length,5);await click('natural');
  await click('undo');await click('undo');

  // Tafel sichern, leeren, öffnen. Vor dem Ersetzen fragt die App.
  await evaluate("window.gesichert=null;const anlegen=URL.createObjectURL;URL.createObjectURL=b=>{if(b.type==='application/json')window.gesichert=b.text();return anlegen.call(URL,b);};byId('saveTablet').click()");
  await until('window.gesichert!==null','Sichern');
  const file=await evaluate('window.gesichert');
  assert.equal(JSON.parse(file).vorlage,'n5147');
  await call('Page.navigate',{url:'about:blank'});await call('Page.navigate',{url});await loaded();
  await evaluate('localStorage.clear()');await evaluate("indexedDB.deleteDatabase('keilschrift-tafelstaende');true");
  await call('Page.reload');await loaded();
  assert.equal(await count(),0);
  assert.equal(await evaluate(`board.openTablet(${JSON.stringify(file)})`),true,'Leere Tafel ohne Rückfrage');
  assert.equal(await count(),4);assert.equal(await fingerprint(),start);
  assert.equal(await evaluate('board.engine.statistik.abdruecke'),0,'Gesicherter Stand erspart das Rechnen');
  for(const [answer,expected] of [['nein',5],['ja',4]]){
    if(answer==='nein'){await evaluate("byId('clay').focus()");await key('ArrowUp','ArrowUp',38);await key(' ','Space',32);}
    await evaluate(`window.offen=board.openTablet(${JSON.stringify(file)});true`);
    await until("byId('ask').open",'Rückfrage');assert.match(await text('askText'),/stehen schon 5 Keile/);
    await evaluate(`document.querySelector('#ask button[value=${answer}]').click()`);
    assert.equal(await evaluate('window.offen'),answer==='ja');assert.equal(await count(),expected);
  }
  for(const bad of ['kein json','{"format":"anders"}',file.replace('"fassung":1','"fassung":99'),file.replace('"a2",640','"a2",9999')]){
    assert.equal(await evaluate(`board.openTablet(${JSON.stringify(bad)})`),false);
    assert.match(await text('status'),/keine Tafeldatei|neueren Version|beschädigt/);assert.equal(await count(),4);
  }

  // Keile prüfen bei ATF: Vorlagenkeile verkleinert auf die große Tafel schreiben, die Umzeichnung legt sich selbst darüber.
  await evaluate("template.value='atf';template.onchange()");
  await until('!!atfReference?.wedges()','Keildaten der ATF-Vorlage');
  const atf=await evaluate(`(()=>{
    const w=atfReference.wedges(),f=16/w.box[2],actions=w.keile.map(k=>{
      const mitte=p=>[(p[0][0]+p[1][0]+p[2][0])/3,(p[0][1]+p[1][1]+p[2][1])/3],[x,y]=mitte(k.punkte);
      // Tiefe und Winkel so wählen, dass der Keil so lang wird wie in der Vorlage.
      const lang=p=>Math.hypot(p[2][0]-(p[0][0]+p[1][0])/2,p[2][1]-(p[0][1]+p[1][1])/2),ziel=lang(k.punkte)*f;
      let id,winkel,u,rest=Infinity;
      for(const stufe of [1,2,3])for(let grad=Griffel.bereich[0];grad<=Griffel.bereich[1];grad++){
        const umriss=Griffel.umriss(k.stellung+stufe,grad),weit=Math.abs(Math.log(lang(umriss)/ziel));
        if(weit<rest){rest=weit;id=k.stellung+stufe;winkel=grad;u=mitte(umriss);}
      }
      return [id,Math.round(((x-w.box[2]/2)*f+3-u[0])/.025+640),Math.round(((80-y)*f+8-u[1])/.025+720),winkel,'${m}'];});
    return JSON.stringify({format:'keilschrift-tafel',fassung:1,vorlage:'atf',atf:atfReference.sichern(),journal:{actions,cursor:actions.length,groesse:'gross'}});
  })()`),n=JSON.parse(atf).journal.cursor;
  assert(n>5);assert.equal(await evaluate(`board.openTablet(${JSON.stringify(atf)})`),true);assert.equal(await count(),n);
  await click('compare');
  assert.equal(await text('compareResult'),n+' Keile von '+n+' passen.');
  // Abbrechen bei gleicher Tafelnummer, aber anderem Text: Der bisherige Text bleibt, auch gespeichert, und die Vorlage davor kommt zurück.
  const changed=JSON.stringify({...JSON.parse(atf),atf:{text:JSON.parse(atf).atf.text+'\n99. udu',tafel:0,zeile:0}});
  const texts=()=>evaluate("[atfReference.sichern().text,JSON.parse(localStorage.getItem('atf-vorlage-v1')).text,template.value]");
  const original=JSON.parse(atf).atf.text;
  for(const from of ['atf','n5147']){
    await evaluate(`template.value='${from}';template.onchange()`);await loaded();
    await evaluate(`window.offen=board.openTablet(${JSON.stringify(changed)});true`);
    await until("byId('ask').open",'Rückfrage ATF');
    assert.deepEqual((await texts()).slice(0,1),[JSON.parse(changed).atf.text]);
    await evaluate("document.querySelector('#ask button[value=nein]').click()");
    assert.equal(await evaluate('window.offen'),false);
    assert.deepEqual(await texts(),[original,original,from],'Abbrechen aus '+from);
  }
  await evaluate("template.value='atf';template.onchange()");await loaded();assert.equal(await count(),n);
  await click('compare');
  await click('undo');await evaluate("byId('clay').focus()");await key('Home','Home',36);
  await click('compare');assert.match(await text('compareResult'),/Es fehlt 1 Keil/);
  await evaluate('localStorage.clear()');
  console.log('Tafel: Keile ändern mit Tastatur und Maus, Tafelgröße, natürlicher Ton, Sichern und Öffnen, Keile prüfen bei ATF geprüft.');
}
