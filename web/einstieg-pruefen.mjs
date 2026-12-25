import assert from 'node:assert/strict';

// Erste Schritte im Browser: Start für neue Nutzer, Rückmeldung nach jedem Keil, eigene Tafel je Schritt, Merken,
// Übergang zu den Haustieren. Aufruf: node web/pruefen.mjs --einstieg
export async function checkBeginner({call,evaluate,ready,url}){
  const loaded=()=>ready('typeof board!=="undefined" && !!board');
  const count=()=>evaluate("parseInt(byId('count').value,10)");
  const meldung=()=>evaluate("byId('kursMeldung').textContent");
  const klick=(id)=>evaluate(`byId(${JSON.stringify(id)}).click()`);
  // Griffel mit Kennung (z. B. a2) wählen und so klicken, dass die Keilmitte auf der des Umrisses i liegt.
  const setze=async(key,i,dx=0)=>{
    await evaluate(`(()=>{for(let n=0;n<4&&board.stylusKey()!==${JSON.stringify(key)};n++)document.querySelector('#tools [data-tool=${key[0]}]').click()})()`);
    assert.equal(await evaluate('board.stylusKey()'),key);
    const [x,y]=await evaluate(`(()=>{byId('clay').scrollIntoView({block:'center'});board.render();
      const r=byId('overlay').getBoundingClientRect(),s=r.width/12.6,m=(p,k)=>(p[0][k]+p[1][k]+p[2][k])/3;
      const z=beginnerReference.wedges().keile[${i}].punkte,u=Griffel.umriss('${key}',Griffel.posen['${key}'].winkel);
      return [r.x+(m(z,0)-m(u,0)+${dx})*s,r.y+(m(z,1)+m(u,1))*s]})()`);
    for(const type of ['mouseMoved','mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',clickCount:1});
    await loaded();
  };
  // Keilschrift.html leitet weiter: warten, bis die Schreib-App steht.
  const start=async()=>{await call('Page.navigate',{url});await loaded();};
  await start();await evaluate('localStorage.clear()');await start();
  assert.equal(await evaluate("byId('template').value"),'einstieg','Wer neu ist, beginnt mit den ersten Schritten');
  assert.equal(await evaluate("byId('kursStand').textContent"),'Schritt 1 von 6');
  assert.match(await evaluate("byId('variant').textContent"),/mittel/,'Anfangstiefe mittel');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.overlayControls')).display"),'none','Nur nötige Bedienelemente');
  assert.equal(await evaluate("document.querySelectorAll('#overlayMarks polygon').length"),0,'Leere Tafel ohne Fehlerfarben');

  await setze('a2',0,4);assert.match(await meldung(),/neben dem Umriss/);
  await klick('kursRueck');assert.equal(await count(),0);assert.equal(await meldung(),'');
  await setze('s2',0);assert.match(await meldung(),/falsche Richtung/);await klick('kursRueck');
  await setze('a1',0);assert.match(await meldung(),/zu kurz/);await klick('kursRueck');
  await setze('a2',0);assert.match(await meldung(),/^Geschafft/);
  assert(await evaluate("byId('kursWeiter').classList.contains('bereit')"));

  // Nächster Schritt: leere Tafel. Zurück: die alte Tafel. Neuladen: derselbe Schritt.
  await klick('kursWeiter');await loaded();
  assert.equal(await count(),0,'Eigene Tafel je Schritt');assert.equal(await meldung(),'');
  await klick('kursZurueck');await loaded();assert.equal(await count(),1);assert.match(await meldung(),/^Geschafft/);
  await klick('kursWeiter');await loaded();await start();
  assert.equal(await evaluate("byId('template').value+beginnerReference.schritt"),'einstiegsenkrecht','Kurs geht nach Neuladen weiter');
  await evaluate("byId('showRef').checked=false;byId('showRef').onchange({})");
  assert(await evaluate("!byId('reference').hidden"),'Anleitung bleibt sichtbar');
  await evaluate("byId('showRef').checked=true;byId('showRef').onchange({})");

  const loesung={senkrecht:['s2'],winkelhaken:['d2'],ad4:['f2','f2','f2'],udu:['a2','a2','a3','s2','s1'],wort:['a2','a2','a3','s2','s1','f1','f2','f1']};
  for(const [schritt,keys] of Object.entries(loesung)){
    assert.equal(await evaluate('beginnerReference.schritt'),schritt);
    for(const [i,key] of keys.entries())await setze(key,i);
    assert.match(await meldung(),/^Geschafft/,schritt);assert.equal(await count(),keys.length);
    await klick('kursWeiter');await loaded();
  }
  assert.equal(await evaluate("byId('template').value"),'haustiere','Danach die Haustiere');
  assert.match(await evaluate("byId('entry').textContent"),/^udu ad₄/,'mit der leichtesten Zeile');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.overlayControls')).display"),'block','Alle Bedienelemente wieder da');
  await start();
  assert.equal(await evaluate("byId('template').value"),'haustiere','Nach dem Kurs startet die Haustierübung');
  // Wer schon Tafeln hat, landet nicht im Kurs.
  await evaluate("localStorage.clear();localStorage.setItem('n5147-schreiben-v1',JSON.stringify({actions:[],cursor:0}))");await start();
  assert.equal(await evaluate("byId('template').value"),'haustiere');
  console.log('Erste Schritte: Start, Rückmeldungen, sechs Schritte, Merken und Übergang zu den Haustieren bestanden.');
}
