import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Live-Abdrücke ohne Browser (#34, #43): Verdrängung bei Nachbarkeilen, Wiederholbarkeit, Tafeln früherer
// Fassungen, Tiefen-Presets je Stellung, Umrissvorschau gegen gesetzten Abdruck.
export function loadTone() {
  const context = vm.createContext({ atob, console, performance });
  for (const file of ['griffelform.js', 'hoehenfeld.js', 'mpm.js', 'tafelrechner.js', 'abdruck.js', 'tafelspeicher.js']) {
    vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, { filename: file });
  }
  return context;
}
const context = loadTone();
const run = code => vm.runInContext(code, context);
const nx = 561, ny = 401, unit = .0001;
const Griffel = run('Griffel'), step = Griffel.schritt;
const tone = run(`abdruckModelle(${nx},${ny})`);
// Für lange, flache Keile eine größere Prüftafel (35 × 35 mm), Spitze in der Mitte: bei 3° und 0,55 mm Tiefe
// ist ein Keil rund 16 mm lang.
const big = 1401, bigTone = run(`abdruckModelle(${big},${big})`);
const engine = (size = null) => run('tafelRechner')({ nx: size ?? nx, ny: size ?? ny, unit,
  modelle: { 'hoehenfeld-v2': (size ? bigTone : tone).heightfield }, ersatz: (size ? bigTone : tone).heightfield,
  aufloesen: tone.resolve });
function board(actions, size) {
  const e = engine(size);
  e.ziel('test', actions, actions.length);
  assert.equal(e.rechnet, false, 'Das Höhenfeld rechnet ohne Warten');
  return e.fields.slice();
}

// #38: Zwei parallele Waagerechte (tief) im Abstand 0,8 mm. Die Mulde des ersten Keils ändert sich durch den zweiten.
// Gemessen wird dort, wo der zweite Keil allein keine Mulde schneidet: Was sich dort ändert, kommt aus der
// Verdrängung, nicht aus dem Schnitt des zweiten Keils.
const gap = Math.round(.8 / step);
const action = cy => ['a3', 280, cy, 11, 'hoehenfeld-v2'];
const alone = board([action(200)]), other = board([action(200 + gap)]), both = board([action(200), action(200 + gap)]);
let liveChange = 0;
for (let i = 0; i < alone.length; i++)
  if (alone[i] * unit < -.02 && other[i] >= 0) liveChange = Math.max(liveChange, Math.abs(both[i] - alone[i]) * unit);
// Seit der Einstellung an echten Scans sind Wülste flacher und breiter, deshalb 0,08 statt 0,1 mm.
assert(liveChange >= .08, 'Höhenfeld: Nachbarkeil verformt die erste Mulde nur um ' + liveChange.toFixed(3) + ' mm');

// #38: Derselbe Verlauf ergibt in zwei Läufen bitgleich dieselbe Tafel, auch über einen Zwischenstand hinweg.
const keys = Object.keys(Griffel.posen), journal = [];
for (let i = 0; i < 13; i++) journal.push([keys[(i * 5) % keys.length], 120 + 25 * i, 150 + (i * 37) % 120, 8 + (i * 7) % 40, 'hoehenfeld-v2']);
const once = board(journal), twice = board(journal);
assert.deepEqual(once, twice, 'Bitgleich in zwei Läufen');

// #43: Tafeln früherer Fassungen (Stempelmodell, Größen-Kennungen, ohne Winkel) rechnet das Höhenfeld mit der
// nächstliegenden Tiefe und dem damaligen Grundwinkel.
for (const [old, [key, angle]] of Object.entries(Griffel.frueher)) {
  assert.equal(Griffel.posen[key].stellung, old[0], `${old} bleibt in seiner Stellung`);
  assert(tone.valid([old, 280, 200]) && tone.valid([old, 280, 200, angle, 'stempel-v1']), `${old} gilt als gültige Aktion`);
  assert.deepEqual(board([[old, 280, 200]]), board([[key, 280, 200, angle, 'hoehenfeld-v2']]), `${old} wie ${key} bei ${angle}°`);
}
assert.deepEqual([...tone.resolve(['aK', 1, 2])], ['a1', 1, 2, 6, 'hoehenfeld-v2']);
assert.deepEqual([...tone.resolve(['s', 1, 2, 20, 'stempel-v1'])], ['s3', 1, 2, 20, 'hoehenfeld-v2']);
assert.deepEqual([...tone.resolve(['d2', 1, 2, 30, 'mpm-webgpu-v1'])], ['d2', 1, 2, 30, 'mpm-webgpu-v3']);
assert.equal(tone.valid(['x1', 280, 200]), false, 'Unbekannte Kennung');
assert.equal(tone.valid(['a1', 280, 200, 2]), false, 'Winkel unter dem Bereich');

// Sichtbarer Abdruck: Zellen tiefer als die Schwelle, gemessen in den Achsen der Griffeldrehung (mm).
function extents(field, key, cx, cy, nx = 561, ny = 401, threshold = Griffel.schwelle) {
  const r = Griffel.posen[key].drehung * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    if (field[y * nx + x] * unit >= -threshold) continue;
    const dx = (x - cx) * step, dy = (y - cy) * step, u = dx * cos + dy * sin, v = -dx * sin + dy * cos;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    x0 = Math.min(x0, dx); x1 = Math.max(x1, dx); y0 = Math.min(y0, dy); y1 = Math.max(y1, dy);
  }
  return { length: u1 - u0 + step, width: v1 - v0 + step, box: [x0, x1, y0, y1], axes: [u0, u1, v0, v1] };
}

// #43: Je Stellung werden die Abdrücke mit jeder tieferen Stufe beim Grundwinkel länger und breiter.
const sizes = {};
for (const [pose, { tiefen }] of Object.entries(Griffel.stellungen)) {
  let last = null;
  sizes[pose] = tiefen.map((_, i) => {
    const id = pose + (i + 1), angle = Griffel.grundwinkel(id), centre = (big - 1) / 2;
    const { length, width } = extents(board([[id, centre, centre, angle, 'hoehenfeld-v2']], big), id, centre, centre, big, big);
    if (last) assert(length > last.length && width > last.width, `${id} größer als die flachere Stufe`);
    last = { length, width };
    return [+length.toFixed(2), +width.toFixed(2)];
  });
}

// #37/#43: Umrissvorschau und gesetzter Abdruck stimmen für jede Griffelkennung bei flachstem Winkel,
// Grundwinkel und 60° überein.
let compared = 0;
for (const id of keys) {
  const [low] = Griffel.bereich;
  for (const angle of [...new Set([low, Griffel.grundwinkel(id), 60])]) {
    const centre = (big - 1) / 2, field = board([[id, centre, centre, angle, 'hoehenfeld-v2']], big);
    const measured = extents(field, id, centre, centre, big, big);
    // Dreieck der Griffelform in den Achsen der Drehung. An der schlanken Spitze fehlen gerasterte Zellen,
    // dort wächst die Toleranz mit dem Verhältnis von Länge zu Breite.
    const r = Griffel.posen[id].drehung * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
    const corners = Griffel.umriss(id, angle).map(([x, y]) => [x * cos + y * sin, -x * sin + y * cos]);
    const preview = [Math.min(...corners.map(c => c[0])), Math.max(...corners.map(c => c[0])), Math.min(...corners.map(c => c[1])), Math.max(...corners.map(c => c[1]))];
    const imprint = measured.axes;
    const slender = (preview[1] - preview[0]) / (preview[3] - preview[2]);
    const tolerance = [3 * step, (3 + slender) * step, 3 * step, 3 * step];
    for (let k = 0; k < 4; k++)
      assert(Math.abs(imprint[k] - preview[k]) <= tolerance[k],
        `${id} ${angle}°: Vorschau ${preview.map(v => v.toFixed(3))} gegen Abdruck ${imprint.map(v => v.toFixed(3))}`);
    compared++;
  }
}

// Natürlicher Ton: Die Handzahl verändert Drehung und Tiefe ein wenig, aber immer gleich.
{
  const plainWedge = ['a2', 280, 200, 11, 'hoehenfeld-v2'], base = Griffel.form(plainWedge), seen = new Set();
  for (let n = 1; n < 1000; n++) {
    const hand = Griffel.hand(n);
    assert(Math.abs(hand.drehung) <= 2.5 && Math.abs(hand.tiefe - 1) <= .07);
    seen.add(hand.drehung.toFixed(2));
  }
  assert(seen.size > 300, 'Handzahlen streuen: ' + seen.size);
  assert(tone.valid([...plainWedge, 5]) && !tone.valid([...plainWedge, 0]) && !tone.valid([...plainWedge, 1.5]));
  assert.deepEqual([...tone.resolve([...plainWedge, 5])], [...plainWedge, 5]);
  assert.notDeepEqual(board([[...plainWedge, 5]]), board([plainWedge]));
  assert.deepEqual(board([[...plainWedge, 5]]), board([[...plainWedge, 5]]));
  assert.notEqual(Griffel.form([...plainWedge, 5]).tiefe, base.tiefe);
}

// Scharfe Kanten der Tonsimulation: Unter dem Griffel steht die genaue Griffelform, auch wenn das grobe Gitter sie
// verwischt. Direkt neben der Kante senkt sich nichts, der Wulst bleibt.
{
  const Mpm = run('Mpm'), field = new Float32Array(nx * ny), a = ['a2', 280, 200, 11], scene = Mpm.vorbereiten(field, nx, ny, a);
  for (let q = 0; q < scene.skin.length; q++) {
    const x = scene.bx0 + (q % scene.sx) * scene.h / 2, y = scene.by0 + Math.floor(q / scene.sx) * scene.h / 2;
    // Verwischter Abdruck: 0,15 mm breiter und flacher als der Griffel, dahinter ein Wulst.
    const under = scene.griffel.unterseite(x, y, -scene.tool.depth);
    scene.skin[q] = under < .15 ? .7 * (under - .15) : under < .6 ? .02 : 0;
  }
  Mpm.anwenden(field, nx, ny, scene);
  let bulge = 0, cells = 0;
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const under = scene.griffel.unterseite((x - 280) * step, (y - 200) * step, -scene.tool.depth), z = field[y * nx + x];
    if (under < 0) { cells++; assert(Math.abs(z - .92 * under) < 1e-6, 'Griffelform in der Mulde'); }
    else if (under < .01) assert(z > -.01, 'Keine Senkung direkt an der Kante');
    bulge = Math.max(bulge, z);
  }
  assert(cells > 500 && bulge > .015);
  // Beim Herausziehen bleibt der Abdruck in voller Tiefe.
  assert.equal(Mpm.tiefsteSpitze(scene, scene.steps), Mpm.tiefsteSpitze(scene, scene.press));
  assert(Math.abs(Mpm.tiefsteSpitze(scene, scene.steps) + scene.tool.depth) < 1e-9);
}

console.log('Tonmodell: Nachbarkeil ' + liveChange.toFixed(3) + ' mm, bitgleich wiederholbar, ' +
  Object.keys(Griffel.frueher).length + ' frühere Kennungen abgebildet, ' + compared + ' Umrissvorschauen passen zum Abdruck.');
console.log('Länge × Breite in mm beim Grundwinkel je Stellung und Tiefe: ' + JSON.stringify(sizes));
