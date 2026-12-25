import assert from 'node:assert/strict';

export async function checkTwoTabs(call, evaluate, url) {
  const key = 'um-29-16-294-schreiben-v1';
  const oldBoard = {actions: [['aL', 180, 160], null], cursor: 1, variants: {a: 'aM', s: 'sL'}};
  async function tab() {
    const {targetId} = await call('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await call('Target.attachToTarget', {targetId, flatten: true});
    const send = (method, params) => call(method, params, sessionId);
    const read = expression => evaluate(expression, sessionId);
    await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', {source:
      `if (!localStorage.getItem('${key}')) localStorage.setItem('${key}', ${JSON.stringify(JSON.stringify(oldBoard))})`});
    return {targetId, send, read};
  }
  async function waitFor(check) {
    const until = Date.now() + 60000;
    while (Date.now() < until) {
      if (await check()) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.fail('Erwarteter Tabzustand wurde nicht erreicht.');
  }
  async function stamp(t) {
    const [x, y] = await t.read(`(() => {
      const c = byId('clay'); c.scrollIntoView({block:'center'}); board.render();
      const r = c.getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2];
    })()`);
    for (const type of ['mousePressed', 'mouseReleased'])
      await t.send('Input.dispatchMouseEvent', {type, x, y, button: 'left', clickCount: 1});
  }
  const tabs = await Promise.all([tab(), tab()]);
  await Promise.all(tabs.map(t => t.send('Page.navigate', {url})));
  const isEditor = t => t.read("byId('write').textContent==='Schreiben' && !byId('status').textContent");
  await waitFor(async () => {
    if (!(await Promise.all(tabs.map(t => t.read("typeof board!=='undefined' && !!board")))).every(Boolean)) return false;
    return (await Promise.all(tabs.map(isEditor))).filter(Boolean).length === 1;
  });
  const [editor, reader] = await isEditor(tabs[0]) ? tabs : tabs.toReversed();
  const saved = t => t.read(`JSON.parse(localStorage.getItem('${key}'))`);
  assert.equal(await reader.read("byId('write').textContent"), 'Nur lesen');
  assert.match(await reader.read("byId('status').textContent"), /schließe ihn/);
  assert.equal(await reader.read("byId('count').value"), '1 Keil');
  assert.deepEqual(await saved(editor), oldBoard);
  // Two real clicks, on the same file and profile, with both requests in flight.
  await Promise.all([stamp(editor), stamp(reader)]);
  await waitFor(() => reader.read("byId('count').value==='2 Keile'"));
  const two = await saved(editor);
  assert.equal(two.cursor, 2);
  assert.equal(two.actions.length, 2);
  assert.deepEqual(two.actions[0], ['aL', 620, 720], 'Früherer Keil bleibt an seiner Stelle zur Tafelmitte');
  assert.equal(two.actions[1][0], 'a1', 'Frühere Größe aM zeigt auf die flachste Tiefe');
  await reader.read(`document.querySelector('[data-tool="s"]').click();byId('undo').click();byId('clear').click()`);
  assert.deepEqual(await saved(reader), two);
  const choose = (tab, value) => tab.read(`byId('template').value='${value}';byId('template').dispatchEvent(new Event('change'))`);
  await choose(editor, 'n5147');
  await waitFor(() => isEditor(reader));
  await waitFor(() => isEditor(editor));
  assert.equal(await editor.read("byId('count').value"), '0 Keile');
  await choose(editor, 'haustiere');
  assert.equal(await editor.read("byId('write').textContent"), 'Nur lesen');
  assert.deepEqual(await saved(editor), two);
  // Transfer ownership back before checking takeover after a tab closes.
  await choose(reader, 'n5147');
  await waitFor(() => isEditor(editor));
  await choose(reader, 'haustiere');
  await call('Target.closeTarget', {targetId: editor.targetId});
  await waitFor(() => isEditor(reader));
  assert.equal(await reader.read("byId('count').value"), '2 Keile');
  assert.deepEqual(await saved(reader), two);
  await stamp(reader);
  assert.equal((await saved(reader)).cursor, 3);
  await reader.send('Page.reload');
  await waitFor(() => reader.read("typeof board!=='undefined' && !!board && byId('count').value==='3 Keile' && byId('write').textContent==='Schreiben'"));
  assert.deepEqual((await saved(reader)).actions.slice(0, 2), two.actions);
  console.log('Zwei lokale Tabs: Altbestand, parallele Klicks, Griffelwechsel im zweiten Tab, automatische Übernahme und Neustart bestanden.');
}
