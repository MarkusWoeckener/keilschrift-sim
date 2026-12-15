import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Live-Abdrücke ohne Browser (#34): Höhenfeld gegen die freigegebenen Stempel, Verdrängung bei Nachbarkeilen,
// Wiederholbarkeit, Größen und Schräghaltungen der Haustierübung, Umrissvorschau gegen gesetzten Abdruck.
export function loadTone() {
  const context = vm.createContext({ atob, console, performance });
  for (const file of ['stempel.js', '../gruppe/winkelhaken.js', 'haustiere/belege.js', 'relief.js', 'griffelform.js',
    'hoehenfeld.js', 'tafelrechner.js', 'abdruck.js', 'tafelspeicher.js']) {
    vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, { filename: file });
  }
  return context;
}
const context = loadTone();
const run = code => vm.runInContext(code, context);
const nx = 561, ny = 401, unit = run('stempel.unit'), step = run('stempel.step');
const Griffel = run('Griffel'), lesson = run('sheepLesson');
const tone = run(`abdruckModelle(${nx},${ny})`);
// Für lange, flache Keile eine größere Prüftafel (18 × 18 mm wie zwei Tafeln), Spitze in der Mitte.
const big = 721, bigTone = run(`abdruckModelle(${big},${big})`);
const engine = (size = null) => run('tafelRechner')({ nx: size ?? nx, ny: size ?? ny, unit,
  modelle: { 'hoehenfeld-v1': (size ? bigTone : tone).heightfield }, ersatz: (size ? bigTone : tone).heightfield,
  stempeln: (size ? bigTone : tone).stamp, aufloesen: tone.resolve });
function board(actions, size) {
  const e = engine(size);
  e.ziel('test', actions, actions.length);
  assert.equal(e.rechnet, false, 'Höhenfeld und Stempel rechnen ohne Warten');
  return e.fields.slice();
}
const mm = field => Float64Array.from(field, v => v * unit);
function rms(a, b) {
  let q = 0, n = 0;
  for (let i = 0; i < a.length; i++) { if (!a[i] && !b[i]) continue; q += ((a[i] - b[i]) * unit) ** 2; n++; }
  return Math.sqrt(q / n);
}

// #38: Ein Keil auf leerer Tafel weicht kaum vom freigegebenen Stempel ab.
const results = {};
for (const [key, angle, limit] of [['a', 11, .02], ['d', 43, .01]]) {
  const live = board([[key, 280, 200, angle, 'hoehenfeld-v1']]), stamp = board([[key, 280, 200]]);
  results[key] = rms(live, stamp);
  assert(results[key] <= limit, `${key.toUpperCase()} ${angle}°: RMS ${results[key].toFixed(4)} mm über ${limit} mm`);
}

// #38: Zwei parallele Waagerechte im Abstand 1,25 mm. Die Mulde des ersten Keils ändert sich durch den zweiten,
// beim Stempelmodell nicht. Gemessen wird dort, wo der zweite Keil allein keine Mulde schneidet: Was sich dort
// ändert, kommt aus der Verdrängung, nicht aus dem Schnitt des zweiten Keils.
const gap = Math.round(1.25 / step);
function neighbourChange(model) {
  const action = (cy) => model ? ['a', 280, cy, 11, model] : ['a', 280, cy];
  const alone = board([action(200)]), other = board([action(200 + gap)]), both = board([action(200), action(200 + gap)]);
  let change = 0;
  for (let i = 0; i < alone.length; i++)
    if (alone[i] * unit < -.02 && other[i] >= 0) change = Math.max(change, Math.abs(both[i] - alone[i]) * unit);
  return change;
}
const liveChange = neighbourChange('hoehenfeld-v1'), stampChange = neighbourChange(null);
assert(liveChange >= .1, 'Höhenfeld: Nachbarkeil verformt die erste Mulde nur um ' + liveChange.toFixed(3) + ' mm');
assert.equal(stampChange, 0, 'Stempel: die erste Mulde bleibt unverändert');

// #38: Derselbe Verlauf ergibt in zwei Läufen bitgleich dieselbe Tafel, auch über einen Zwischenstand hinweg.
const journal = [];
for (let i = 0; i < 13; i++) journal.push([['a', 's', 'd'][i % 3], 120 + 25 * i, 150 + (i * 37) % 120, 8 + (i * 7) % 40, 'hoehenfeld-v1']);
const once = board(journal), twice = board(journal);
assert.deepEqual(once, twice, 'Bitgleich in zwei Läufen');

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

// #40: Jede Größe der Haustierübung trifft beim Grundwinkel die gemessene Länge und Breite auf 10 %.
const sizes = {};
for (const [id, type] of Object.entries(lesson.types)) {
  const angle = Griffel.grundwinkel(id), field = board([[id, 280, 200, angle, 'hoehenfeld-v1']]);
  const { length, width } = extents(field, id, 280, 200);
  const target = { length: type.length / lesson.pxPerMm, width: type.width / lesson.pxPerMm };
  sizes[id] = { angle, depth: Griffel.posen[id].tiefe, length: +(length / target.length - 1).toFixed(3), width: +(width / target.width - 1).toFixed(3) };
  assert(Math.abs(length / target.length - 1) <= .1, `${id}: Länge ${length.toFixed(3)} mm statt ${target.length.toFixed(3)} mm`);
  assert(Math.abs(width / target.width - 1) <= .1, `${id}: Breite ${width.toFixed(3)} mm statt ${target.width.toFixed(3)} mm`);
}

// #37/#40: Umrissvorschau und gesetzter Abdruck stimmen für jede Griffelkennung bei flachstem Winkel,
// Grundwinkel und 60° überein, beim Stempelmodell (gestreckt) und beim Höhenfeld.
function pathBox(path) {
  const points = path.slice(1, -2).split(' L').map(p => p.split(' ').map(Number));
  const xs = points.map(p => p[0]), ys = points.map(p => -p[1]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}
let compared = 0;
for (const id of Object.keys(Griffel.posen)) {
  const [low] = Griffel.bereichFuer(id);
  for (const angle of [...new Set([low, Griffel.grundwinkel(id), 60])]) {
    for (const model of ['stempel-v1', 'hoehenfeld-v1']) {
      const centre = (big - 1) / 2, field = board([[id, centre, centre, angle, model]], big);
      // Die Umrisse der skalierten Stempel nutzen die Schwelle 0,02 mm mal ihrer Tiefenskalierung (relief.js).
      const type = lesson.types[id], depthScale = type ? type.width / (lesson.pxPerMm * (type.key === 'd' ? 1.6 : 1.55)) : 1;
      const measured = extents(field, id, centre, centre, big, big, model === 'stempel-v1' ? .02 * depthScale : Griffel.schwelle);
      let preview, imprint, tolerance;
      if (model === 'stempel-v1') {
        // Dieselben Zellen bis auf die Tiefenschwelle der skalierten Stempel.
        preview = pathBox(bigTone.stampPose(id, angle).path); imprint = measured.box; tolerance = [2, 2, 2, 2].map(k => k * step + 1e-9);
      } else {
        // Dreieck der Griffelform in den Achsen der Drehung. An der schlanken Spitze fehlen gerasterte Zellen,
        // dort wächst die Toleranz mit dem Verhältnis von Länge zu Breite.
        const r = Griffel.posen[id].drehung * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
        const corners = Griffel.umriss(id, angle).map(([x, y]) => [x * cos + y * sin, -x * sin + y * cos]);
        preview = [Math.min(...corners.map(c => c[0])), Math.max(...corners.map(c => c[0])), Math.min(...corners.map(c => c[1])), Math.max(...corners.map(c => c[1]))];
        imprint = measured.axes;
        const slender = (preview[1] - preview[0]) / (preview[3] - preview[2]);
        tolerance = [3 * step, (3 + slender) * step, 3 * step, 3 * step];
      }
      for (let k = 0; k < 4; k++)
        assert(Math.abs(imprint[k] - preview[k]) <= tolerance[k],
          `${id} ${angle}° ${model}: Vorschau ${preview.map(v => v.toFixed(3))} gegen Abdruck ${imprint.map(v => v.toFixed(3))}`);
      compared++;
    }
  }
}

console.log('Tonmodell: Höhenfeld gegen Stempel (RMS A ' + results.a.toFixed(4) + ' mm, D ' + results.d.toFixed(4) +
  ' mm), Nachbarkeil ' + liveChange.toFixed(3) + ' mm (Stempel 0), bitgleich wiederholbar, ' + Object.keys(sizes).length +
  ' Größen auf 10 % getroffen, ' + compared + ' Umrissvorschauen passen zum Abdruck.');
console.log(JSON.stringify(sizes));
