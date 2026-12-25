import assert from 'node:assert/strict';

// Tafelbedienung im Browser: Tastatur (#24), Mausrad (#27, ab #34 Griffelwinkel und Umschalt-Zoom),
// Ansicht zurücksetzen (#28), Bildexport (#25), Umzeichnung auf der Tafel (#26), Anordnung von Tafel und Vorlage. Läuft mit node web/pruefen.mjs --bedienung.
export async function checkControls({call,evaluate,ready,url}){
  // Die Tafel öffnet sich mit einem Ausschnitt. Diese Prüfung rechnet von der ganzen Tafel aus.
  const loaded=async()=>{await ready('typeof board!=="undefined" && !!board');await evaluate("while(!byId('out').disabled)byId('out').click();true");};
  await call('Page.navigate',{url});await loaded();
  await evaluate("localStorage.removeItem('vorlage-auf-tafel-v1');localStorage.removeItem('vorlage-auf-tafel-v2');localStorage.removeItem('n5147-schreiben-v1');localStorage.removeItem('ansicht-v1')");
  await call('Page.reload');await loaded();
  const click=id=>evaluate('byId('+JSON.stringify(id)+').click()');
  const count=()=>evaluate("parseInt(byId('count').value,10)");
  const journal=()=>evaluate("JSON.parse(localStorage.getItem('n5147-schreiben-v1')||'{\"actions\":[],\"cursor\":0}')");
  const key=async(k,code,extra={})=>{for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:k,code,windowsVirtualKeyCode:extra.vk,modifiers:extra.modifiers||0,autoRepeat:false});};
  const keyDown=(k,code,extra={})=>call('Input.dispatchKeyEvent',{type:'keyDown',key:k,code,windowsVirtualKeyCode:extra.vk,autoRepeat:!!extra.repeat,modifiers:extra.modifiers||0});
  const space=()=>key(' ','Space',{vk:32});
  const arrow=(name,shift)=>key('Arrow'+name,'Arrow'+name,{vk:{Left:37,Up:38,Right:39,Down:40}[name],modifiers:shift?8:0});
  const preview=()=>evaluate("board.render(); document.querySelector('#preview g').style.display!=='none'");
  const scroll=()=>evaluate('scrollY');
  const canvasBox=()=>evaluate("(()=>{byId('clay').scrollIntoView({block:'center'});const r=byId('clay').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()");

  // #24: Per Tab auf die Tafel erscheint die Vorschau in der Mitte, Leertaste setzt dort einen Keil.
  await canvasBox();
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1});
  await evaluate("byId('inspect').focus()");
  await key('Tab','Tab',{vk:9});
  assert(await evaluate("document.activeElement===byId('clay')"),'Tafel per Tab erreichbar');
  assert(await preview(),'Vorschau erscheint ohne Maus');
  const y0=await scroll();
  await space();
  assert.equal(await count(),1);
  assert.deepEqual((await journal()).actions.at(-1).slice(1,3),[720,760],'Keil in der Mitte');
  // Gehaltene Leertaste: nur ein Keil.
  await keyDown(' ','Space',{vk:32});await keyDown(' ','Space',{vk:32,repeat:true});await keyDown(' ','Space',{vk:32,repeat:true});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
  assert.equal(await count(),2,'Gehaltene Leertaste setzt nur einen Keil');
  await click('undo');assert.equal(await count(),1);
  await click('redo');assert.equal(await count(),2);await click('undo');
  // Pfeiltasten: kleine und große Schritte, Seite scrollt nicht.
  await arrow('Right');await arrow('Up');await arrow('Left',true);await arrow('Down',true);await arrow('Down',true);
  await space();
  assert.deepEqual((await journal()).actions.at(-1).slice(1,3),[720+4-40,760+4-80]);
  assert.equal(await scroll(),y0,'Pfeiltasten und Leertaste scrollen die Seite nicht');
  // Am Rand bleibt die Vorschau auf der Tafel.
  for(let i=0;i<30;i++){await arrow('Left',true);await arrow('Down',true);}
  await space();
  const [,cx,cy]=(await journal()).actions.at(-1);
  assert(cx>=0&&cy>=0&&cx<150&&cy<30,'Vorschau bleibt in der Ecke auf der Tafel: '+cx+','+cy);
  assert.equal(await count(),3);
  // Bedienelemente behalten die Leertaste.
  await evaluate("byId('outline').focus()");await space();
  assert.equal(await evaluate("byId('outline').checked"),false,'Leertaste schaltet das Kontrollkästchen');
  assert.equal(await count(),3);
  await space();assert.equal(await evaluate("byId('outline').checked"),true);
  // Im Streiflicht setzt die Leertaste nichts, die Pfeiltasten drehen.
  await click('inspect');await evaluate("byId('clay').focus()");
  const cam=await evaluate('board.render(),board.ansicht()'),sonne=await evaluate('board.sonne()');
  await space();assert.equal(await count(),3);
  await arrow('Left');await arrow('Up');
  // Tafel und Kamera drehen sich, das Licht bleibt im Raum stehen. So fallen die Schatten beim Drehen anders.
  assert.deepEqual(await evaluate('board.sonne()'),sonne,'Licht bleibt beim Drehen stehen');
  assert.notDeepEqual(await evaluate('board.render(),board.ansicht()'),cam,'Pfeiltasten drehen im Streiflicht');

  // #28: Ansicht zurücksetzen per Schaltfläche und Taste.
  assert(await evaluate("!byId('resetView').hidden"));
  await click('in');await click('in');
  await key('0','Digit0',{vk:48});
  assert.deepEqual(await evaluate('board.render(),board.ansicht()'),cam,'Taste 0 stellt die Ausgangsansicht her');
  assert.equal(await evaluate("byId('zoom').value"),'100 %');
  await arrow('Right');await click('in');await key('Home','Home',{vk:36});
  assert.deepEqual(await evaluate('board.render(),board.ansicht()'),cam,'Pos1 stellt die Ausgangsansicht her');
  await arrow('Right');await click('resetView');
  assert.deepEqual(await evaluate('board.render(),board.ansicht()'),cam,'Schaltfläche stellt die Ausgangsansicht her');
  assert.equal(await count(),3,'Schreibverlauf unverändert');
  await click('write');
  assert(await evaluate("byId('resetView').hidden"),'Nur im Streiflicht sichtbar');

  // #27/#34: Im Schreibmodus stellt das Mausrad den Griffelwinkel ein, Umschalt + Mausrad zoomt um den Mauspunkt,
  // feine Touchpad-Schritte sammeln sich. Im Streiflicht zoomt das Mausrad.
  const [bx,by,bw,bh]=await canvasBox();
  const px=bx+bw*.7,py=by+bh*.35;
  const under=()=>evaluate(`(()=>{const r=byId('clay').getBoundingClientRect();board.render();
    const v=new THREE.Vector3(2*(${px}-r.left)/r.width-1,1-2*(${py}-r.top)/r.height,0).unproject(board.camera);return [v.x,v.y]})()`);
  const wheel=(deltaY,{shift=false,deltaX=0}={})=>call('Input.dispatchMouseEvent',{type:'mouseWheel',x:px,y:py,deltaX,deltaY,modifiers:shift?8:0});
  const variant=()=>evaluate("byId('variant').textContent");
  const outline=()=>evaluate("document.querySelector('#preview path').getAttribute('d')");
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:px,y:py});
  assert.match(await variant(),/^A · .* · 11°$/,'Grundwinkel des Keils');
  const outline11=await outline();
  await wheel(-100);
  assert.match(await variant(),/· 12°$/,'Rad nach vorn macht den Griffel steiler');
  assert.equal(await evaluate("byId('zoom').value"),'100 %','Rad ohne Umschalt zoomt im Schreibmodus nicht');
  assert.notEqual(await outline(),outline11,'Umrissvorschau folgt dem Winkel');
  await new Promise(r=>setTimeout(r,450));
  await wheel(100);await new Promise(r=>setTimeout(r,450));await wheel(100);
  assert.match(await variant(),/· 10°$/);
  for(let i=0;i<4;i++)await wheel(-8);
  assert.match(await variant(),/· 10°$/,'Kleine Touchpadschritte ändern den Winkel nicht sofort');
  let turns=4;
  while(turns<20&&/· 10°$/.test(await variant())){await wheel(-8);turns++;}
  assert.match(await variant(),/· 11°$/,'Gesammelte Touchpadschritte ergeben ein Grad');
  assert(turns>=8,'Erst nach mehreren feinen Schritten: '+turns);
  // Am Ende des Bereichs bleibt der Winkel stehen.
  for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,420));await wheel(800);}
  assert.match(await variant(),/· 3°$/,'Flachster Winkel 3°');
  await new Promise(r=>setTimeout(r,420));
  for(let i=0;i<60;i++)await wheel(-100);
  assert.match(await variant(),/· 60°$/,'Steilster Winkel 60°');
  await new Promise(r=>setTimeout(r,420));
  for(let i=0;i<35;i++)await wheel(100);
  assert.match(await variant(),/^A · .* · 25°$/);
  // Winkel je Griffel gemerkt, Tastatur schreibt mit dem eingestellten Winkel, Verlauf und Neuladen behalten ihn.
  await key('s','KeyS');assert.match(await variant(),/^S · .* · 11°$/);
  await key('a','KeyA');assert.match(await variant(),/^A · .* · 25°$/);
  await evaluate("byId('clay').focus()");await space();
  assert.deepEqual((await journal()).actions.at(-1).slice(3,4),[25],'Abdruck mit eingestelltem Winkel');
  assert.equal((await journal()).winkel.a,25,'Winkel im Verlauf gespeichert');
  await click('undo');
  await call('Page.reload');await loaded();
  assert.match(await variant(),/^A · .* · 25°$/,'Winkel nach Neuladen');
  assert.equal(await evaluate("byId('clay').getAttribute('aria-label').includes('Umschalt + Mausrad zoomt')"),true,'Screenreader-Text nennt den Umschalt-Zoom');
  await canvasBox();await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:px,y:py});
  const before=await under(),ys=await scroll();
  await wheel(-100,{shift:true});
  assert.equal(await evaluate("byId('zoom').value"),'125 %','Umschalt + Mausrad zoomt');
  assert.match(await variant(),/· 25°$/,'Umschalt + Mausrad ändert den Winkel nicht');
  const after=await under();
  assert(Math.hypot(after[0]-before[0],after[1]-before[1])<.02,'Punkt unter der Maus bleibt: '+before+' / '+after);
  assert.equal(await scroll(),ys,'Seite scrollt über der Tafel nicht');
  // Edge und Chrome unter Windows melden Umschalt + Rad als waagerechtes Scrollen.
  await new Promise(r=>setTimeout(r,450));
  await wheel(0,{shift:true,deltaX:-100});
  assert.equal(await evaluate("byId('zoom').value"),'150 %','Umschalt + waagerechtes Rad zoomt');
  await new Promise(r=>setTimeout(r,450));
  for(let i=0;i<4;i++)await wheel(-8,{shift:true});
  assert.equal(await evaluate("byId('zoom').value"),'150 %','Kleine Touchpadschritte springen nicht sofort');
  let steps=4;
  while(steps<20&&await evaluate("byId('zoom').value")==='150 %'){await wheel(-8,{shift:true});steps++;}
  assert.equal(await evaluate("byId('zoom').value"),'200 %','Gesammelte Touchpadschritte ergeben eine Stufe');
  assert(steps>=8,'Erst nach mehreren feinen Schritten: '+steps);
  await new Promise(r=>setTimeout(r,500));
  for(let i=0;i<3;i++){await wheel(100,{shift:true});await new Promise(r=>setTimeout(r,450));}
  assert.equal(await evaluate("byId('zoom').value"),'100 %');
  assert.deepEqual(await evaluate('board.render(),[board.camera.position.x,board.camera.position.y]'),[0,0],'Bei 100 % wieder mittig');
  assert(await evaluate("byId('out').disabled && !byId('in').disabled"));
  await click('inspect');await wheel(-100);assert.equal(await evaluate("byId('zoom').value"),'125 %','Im Streiflicht zoomt das Rad');
  assert.match(await variant(),/· 25°$/);
  await new Promise(r=>setTimeout(r,450));
  await wheel(-100,{shift:true});assert.equal(await evaluate("byId('zoom').value"),'150 %','Im Streiflicht auch mit Umschalt');
  await click('resetView');await click('write');
  for(let i=0;i<14;i++)await wheel(800);
  assert.match(await variant(),/· 11°$/);
  await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:bx+bw/2,y:by-60,deltaX:0,deltaY:200});
  await new Promise(r=>setTimeout(r,300));
  assert.notEqual(await scroll(),ys,'Außerhalb der Tafel scrollt die Seite');
  assert.equal(await evaluate("byId('zoom').value"),'100 %');

  // #26: Umzeichnung auf der Tafel, je Vorlage gemerkt, fängt keine Klicks ab.
  assert(await evaluate("byId('overlay').hidden && byId('overlaySettings').hidden"));
  await click('overlayOn');
  assert(await evaluate("board.render(),!byId('overlay').hidden && !byId('overlaySettings').hidden && !!byId('overlay').querySelector('img[src$=\"umzeichnung.svg\"],img[src^=\"data:image/svg+xml\"]')"),'Umzeichnung auf der Tafel (als Datei oder in der Einzeldatei eingebettet)');
  await evaluate("const o=byId('overlayOpacity');o.value=65;o.oninput()");
  await evaluate("byId('overlayOpacity').focus()");await arrow('Right');
  assert.equal(await evaluate("byId('overlayOpacity').value"),'70','Deckkraft per Tastatur');
  await evaluate("const s=byId('overlaySize');s.value=150;s.oninput();const x=byId('overlayX');x.value=10;x.oninput()");
  const box=()=>evaluate("board.render(),(()=>{const r=byId('overlay').getBoundingClientRect();return [r.x,r.y,r.width,r.height,+getComputedStyle(byId('overlay')).opacity]})()");
  const o1=await box();assert.equal(o1[4],.7);
  const cutsBefore=await evaluate('board.fields.reduce((a,h)=>a+(h<0),0)');
  const [ox,oy]=[o1[0]+o1[2]/2,o1[1]+o1[3]/2];
  assert.equal(await evaluate(`document.elementFromPoint(${ox},${oy}).id`),'clay','Überlagerung fängt keine Klicks ab');
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:ox,y:oy});
  for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x:ox,y:oy,button:'left',clickCount:1});
  assert.equal(await count(),4);
  assert(await evaluate('board.fields.reduce((a,h)=>a+(h<0),0)')>cutsBefore);
  await click('in');const o2=await box();
  assert(Math.abs(o2[2]/o1[2]-1.25)<.01,'Überlagerung folgt dem Tafelzoom');
  await click('out');
  await click('inspect');assert(await evaluate("board.render(),byId('overlay').hidden"),'Im Streiflicht ausgeblendet');await click('write');
  await call('Page.reload');await loaded();
  assert.deepEqual((await box()).map(v=>Math.round(v)),o1.map(v=>Math.round(v)),'Einstellungen nach Neuladen');
  await click('overlayReset');
  assert.equal(await evaluate("byId('overlayOpacity').value+'/'+byId('overlaySize').value+'/'+byId('overlayX').value+'/'+byId('overlayOn').checked"),'70/100/0/true');
  await evaluate("byId('template').value='haustiere';byId('template').onchange()");await loaded();
  assert(await evaluate("board.render(),byId('overlay').hidden && !byId('overlayOn').checked"),'Haustiere mit eigener Einstellung');
  await click('overlayOn');
  assert(await evaluate("board.render(),!!byId('overlay').querySelector('svg polygon')"));
  // Die Lageregler reichen auch nach dem Neuladen bis zum Rand der Tafel.
  const grenzen=()=>evaluate("['overlayX','overlayY'].flatMap(id=>[byId(id).min,byId(id).max]).join()");
  const vorNeuladen=await grenzen();assert.match(vorNeuladen,/^-\d+,\d+,-\d+,\d+$/);
  await call('Page.reload');await loaded();
  assert.equal(await grenzen(),vorNeuladen,'Lageregler nach dem Neuladen');
  assert(await evaluate("board.render(),!!byId('overlay').querySelector('svg polygon')"));
  const wordAspect=await evaluate("(()=>{const r=byId('overlay').getBoundingClientRect();return r.width/r.height})()");
  await evaluate("byId('signs').children[0].click()");
  const signAspect=await evaluate("board.render(),(()=>{const r=byId('overlay').getBoundingClientRect();return r.width/r.height})()");
  assert(wordAspect>3&&signAspect<2,'Überlagerung folgt Wort und Einzelzeichen: '+wordAspect+' '+signAspect);
  await evaluate("byId('words').children[0].click()");
  await evaluate("byId('template').value='n5147';byId('template').onchange()");await loaded();

  // #25: Bildexport, unabhängig von Ansicht und Überlagerung, reproduzierbar.
  const exported=()=>evaluate("board.exportImage()");
  const first=await exported();
  assert(first.startsWith('data:image/png'));
  const size=await evaluate(`new Promise(done=>{const i=new Image();i.onload=()=>done([i.naturalWidth,i.naturalHeight]);i.src=${JSON.stringify(first)}})`);
  assert.deepEqual(size,[3200,Math.round(3200*38.8/36.8)]);
  await click('inspect');await arrow('Left');await click('in');
  const camBefore=await evaluate('board.render(),board.ansicht()');
  assert.equal(await exported(),first,'Ansicht und Überlagerung beeinflussen den Export nicht');
  assert.deepEqual(await evaluate('board.render(),board.ansicht()'),camBefore,'Ansicht nach dem Export unverändert');
  assert.equal(await evaluate("byId('zoom').value"),'125 %');
  await click('resetView');await click('write');
  assert.match(await evaluate("board.exportFileName(new Date(2026,11,7,10,30))"),/^Keilschrift-n5147-2026-12-07-1030\.png$/);
  await click('clear');const blank=await exported();assert.notEqual(blank,first,'Leere Tafel exportierbar');
  await click('undo');assert.equal(await exported(),first);
  await call('Browser.setDownloadBehavior',{behavior:'deny'}).catch(()=>{});
  await click('saveImage');
  // Anordnung: Vorlage links oder rechts, ausgeblendet mit größerer Tafel; Wahl übersteht das Neuladen.
  const sides=()=>evaluate("(()=>{const t=byId('clay').getBoundingClientRect(),r=byId('reference').getBoundingClientRect();return r.width?(r.x<t.x?'links':'rechts'):'aus'})()");
  const height=()=>evaluate("byId('clay').getBoundingClientRect().height");
  assert.equal(await sides(),'rechts','Vorlage zuerst rechts');
  const normal=await height();
  await click('refLeft');assert.equal(await sides(),'links','Vorlage links der Tafel');
  await click('showRef');assert.equal(await sides(),'aus','Vorlage ausgeblendet');
  assert(await height()>normal,'Tafel ohne Vorlage höher');
  await call('Page.reload');await loaded();
  assert.equal(await sides(),'aus','Ausgeblendete Vorlage bleibt nach dem Neuladen aus');
  await click('showRef');assert.equal(await sides(),'links','Seitenwahl bleibt nach dem Neuladen');
  await click('refLeft');assert.equal(await sides(),'rechts');
  assert.equal(await evaluate("byId('fullscreen').textContent"),'Vollbild');
  // Keile prüfen: Keile an den Köpfen der Umzeichnung setzen (dort sitzt der Griffel an), dann vergleichen.
  await click('clear');
  // Der Knopf ist immer sichtbar. Ohne aufgelegte Umzeichnung legt er sie auf und erklärt den nächsten Schritt.
  if(await evaluate("byId('overlayOn').checked"))await click('overlayOn');
  assert(await evaluate("(()=>{const r=byId('compare').getBoundingClientRect();return r.width>0&&r.height>0&&!byId('compare').disabled})()"),'Keile prüfen sichtbar');
  await click('compare');
  assert(await evaluate("byId('overlayOn').checked"),'Umzeichnung eingeschaltet');
  assert.match(await evaluate("byId('compareResult').textContent"),/noch einmal Keile prüfen/);
  await evaluate("byId('clay').scrollIntoView({block:'center'})");
  const tips=await evaluate(`board.render(),(()=>{const r=byId('overlay').getBoundingClientRect();
    return [['s',64.5,85],['a',98.5,55],['a',109,138.5],['d',286,143]].map(([k,x,y])=>[k,r.x+x/333*r.width,r.y+y/227*r.height]);})()`);
  // Die Keile der Umzeichnung sind länger als tiefe Eindrücke im Grundwinkel: dafür den Griffel flacher stellen.
  const put=async(k,x,y)=>{
    const id=k+(k==='d'?2:3);
    for(let i=0;i<4&&await evaluate('board.stylusKey()')!==id;i++)await evaluate(`document.querySelector('[data-tool="${k}"]').click()`);
    assert.equal(await evaluate('board.stylusKey()'),id);
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
    if(k!=='d'&&flach)for(let i=0;i<20&&+(await variant()).match(/(\d+)°$/)[1]>7;i++)
      await call('Input.dispatchMouseEvent',{type:'mouseWheel',x,y,deltaX:0,deltaY:100});
    for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
    await loaded();
  };
  let flach=false;
  for(const [k,x,y] of tips)await put(k,x,y);
  await click('compare');
  assert.match(await evaluate("byId('compareResult').textContent"),/^2 Keile von 4 passen\. 2 Keile zu kurz \(blau\)/,'Kurze Keile gemeldet');
  assert.equal(await evaluate("byId('overlayMarks').querySelectorAll('[data-vergleich=laenge]').length"),2);
  await click('clear');flach=true;
  for(const [k,x,y] of tips)await put(k,x,y);
  assert.equal(await evaluate("parseInt(byId('count').value,10)"),4,'Vier Keile gesetzt');
  await click('compare');
  assert.match(await evaluate("byId('compareResult').textContent"),/^4 Keile von 4 passen\.$/,'Alle Keile getroffen');
  assert.equal(await evaluate("byId('overlayMarks').querySelectorAll('[data-vergleich=passt]').length"),4);
  await click('undo');await click('compare');
  assert.match(await evaluate("byId('compareResult').textContent"),/^3 Keile von 4 passen\. Es fehlt 1 Keil/,'Winkelhaken fehlt');
  assert.equal(await evaluate("byId('overlayMarks').querySelectorAll('[data-vergleich=fehlt]').length"),1);
  await click('clear');
  for(const [i,[k,x,y]] of tips.entries())await put(i?k:'a',x,y);
  await click('compare');
  assert.match(await evaluate("byId('compareResult').textContent"),/^3 Keile von 4 passen\. 1 Keil an der richtigen Stelle, aber mit anderer Griffelstellung/,'Waagerecht statt senkrecht');
  await click('undo');assert.equal(await evaluate("byId('overlayMarks').children.length"),0,'Neuer Stand löscht die Markierungen');
  await click('clear');

  // Hilfe mit F1, Esc schließt. Große Bedienung vergrößert die Schrift und bleibt nach dem Neuladen.
  await key('F1','F1',{vk:112});
  assert(await evaluate("byId('help').open"),'F1 öffnet die Hilfe');
  await key('Escape','Escape',{vk:27});
  assert(!await evaluate("byId('help').open"),'Esc schließt die Hilfe');
  const rootSize=()=>evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)");
  assert.equal(await rootSize(),18);
  await click('bigUi');assert.equal(await rootSize(),22,'Große Bedienung');
  await call('Page.reload');await loaded();
  assert.equal(await evaluate("byId('bigUi').getAttribute('aria-pressed')"),'true','Große Bedienung bleibt');
  await click('bigUi');assert.equal(await rootSize(),18);
  console.log('Tafelbedienung: Leertaste und Pfeiltasten, Mausrad, Ansicht zurücksetzen, Umzeichnung auf der Tafel, Bildexport, Anordnung von Tafel und Vorlage, Keile prüfen, Hilfe und Große Bedienung geprüft.');
}
