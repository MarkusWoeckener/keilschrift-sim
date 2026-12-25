import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Einstellungen der Umzeichnung auf der Tafel ohne Browser: je Vorlage gemerkt, begrenzt, zurücksetzbar.
const context = vm.createContext({});
vm.runInContext(readFileSync(new URL('tafelvorlage.js', import.meta.url), 'utf8') + ';this.api={overlaySettings,overlayDefaults,overlayStorageKey};', context);
const { overlaySettings, overlayDefaults, overlayStorageKey } = context.api;
const plain = value => JSON.parse(JSON.stringify(value));
function storage(entries = {}) {
  const data = new Map(Object.entries(entries));
  return { failing: false, data, getItem: k => data.has(k) ? data.get(k) : null,
    setItem(k, v) { if (this.failing) throw Error('QuotaExceededError'); data.set(k, String(v)); } };
}

// Ausgangslage ohne gespeicherte Wahl.
const empty = storage();
assert.deepEqual(plain(overlaySettings(empty).get('n5147')), plain(overlayDefaults));
assert.equal(overlayDefaults.on, false, 'Die Überlagerung ist anfangs aus');

// Je Vorlage getrennt gemerkt und nach dem Neuladen (neues Objekt, derselbe Speicher) wieder da.
const store = storage();
const first = overlaySettings(store);
first.set('n5147', { on: true, opacity: 70, x: 12 });
first.set('haustiere', { size: 140 });
const reloaded = overlaySettings(store);
assert.deepEqual(plain(reloaded.get('n5147')), { ...plain(overlayDefaults), on: true, opacity: 70, x: 12 });
assert.deepEqual(plain(reloaded.get('haustiere')), { ...plain(overlayDefaults), size: 140 });

// Werte bleiben in ihren Grenzen, Fremdes wird verworfen.
assert.deepEqual(plain(reloaded.set('n5147', { opacity: 400, size: -3, y: -900, x: 'links', extra: 1 })),
  { ...plain(overlayDefaults), on: true, opacity: 90, size: 10, y: -460, x: 12 });

// Zurücksetzen stellt die Ausgangslage her, lässt die Überlagerung aber eingeschaltet.
assert.deepEqual(plain(reloaded.reset('n5147')), { ...plain(overlayDefaults), on: true });

// Stand aus v1: Lage bleibt, die alte Ausgangsdeckkraft wird zur neuen, eine eigene Wahl bleibt. In v2 zählt auch 45.
const v1 = storage({ 'vorlage-auf-tafel-v1': JSON.stringify({ n5147: { on: true, opacity: 45, x: 12 }, haustiere: { opacity: 30 } }) });
const moved = overlaySettings(v1);
assert.deepEqual(plain(moved.get('n5147')), { ...plain(overlayDefaults), on: true, x: 12 });
assert.equal(moved.get('haustiere').opacity, 30);
moved.set('n5147', { opacity: 45 });
assert.equal(overlaySettings(v1).get('n5147').opacity, 45);

// Kaputter Speicherinhalt und gesperrter Speicher: Einstellungen gelten für die Sitzung.
const broken = storage({ [overlayStorageKey]: '{kaputt' });
assert.deepEqual(plain(overlaySettings(broken).get('haustiere')), plain(overlayDefaults));
const locked = { getItem() { throw Error('SecurityError'); }, setItem() { throw Error('SecurityError'); } };
const session = overlaySettings(locked);
session.set('haustiere', { on: true, opacity: 30 });
assert.equal(session.get('haustiere').opacity, 30);
assert.equal(session.get('haustiere').on, true);
console.log('Umzeichnung auf der Tafel: Einstellungen je Vorlage gemerkt, begrenzt, zurücksetzbar, auch ohne Speicher.');
