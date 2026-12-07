import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Verdeckte Keilkanten ohne Browser: jeder gestrichelte Abschnitt geht auf eine Angabe im Beleg zurück.
const source = readFileSync(new URL('haustiere/belege.js', import.meta.url), 'utf8');
const load = edit => {
  const context = vm.createContext({});
  vm.runInContext(source, context, { filename: 'haustiere/belege.js' });
  const lesson = vm.runInContext('sheepLesson', context);
  edit?.(lesson.occurrences);
  return lesson;
};
const plain = value => JSON.parse(JSON.stringify(value));
const lesson = load();
const { occurrences, types } = lesson;
const udu = ['u2', 'u3', 'u4'];

// Gestrichelte Bänder einer Kante, die nicht schon als ganze Kante gestrichelt ist.
const bands = (id, index) => plain(lesson.outline(id, index)).flatMap((segments, edge) =>
  occurrences[id].cuts[index].dashed.includes(edge) ? [] :
    segments.filter(s => s.dashed).map(s => ({ edge, start: s.start, end: s.end })));

// Jede Kante ist lückenlos von 0 bis 1 in Abschnitte zerlegt.
for (const [id, occurrence] of Object.entries(occurrences)) {
  for (const [index, cut] of occurrence.cuts.entries()) {
    const outline = lesson.outline(id, index);
    assert.equal(outline.length, 3, `${id}/${index}: drei Kanten`);
    for (const [edge, segments] of outline.entries()) {
      assert.equal(segments[0].start, 0, `${id}/${index}/${edge}: beginnt am Eck`);
      assert.equal(segments.at(-1).end, 1, `${id}/${index}/${edge}: endet am Eck`);
      for (let i = 1; i < segments.length; i++) assert.equal(segments[i].start, segments[i - 1].end, `${id}/${index}/${edge}: lückenlos`);
      if (cut.dashed.includes(edge)) assert(segments.every(s => s.dashed), `${id}/${index}/${edge}: ganz gestrichelt`);
    }
  }
}

// Die drei udu-Belege nennen ihre Überdeckungen selbst, und zwar mit einem langen Senkrechten.
for (const id of udu) {
  const { covered, cuts } = occurrences[id];
  assert(Array.isArray(covered) && covered.length > 0, `${id}: Überdeckungen im Beleg`);
  for (const cover of covered) {
    assert.equal(cuts[cover.by].type, 'sL', `${id}: verdeckt durch einen langen Senkrechten`);
    for (const index of cover.cuts) assert.equal(types[cuts[index].type].key, 'a', `${id}: überdeckt wird ein Waagerechter`);
  }
}
// Zeile 4 hat zwei lange Senkrechte. Die Markierung bezieht sich auf den rechten (Keil 4).
assert.deepEqual(plain(occurrences.u4.cuts.map((c, i) => c.type === 'sL' ? i : -1).filter(i => i >= 0)), [3, 4]);
assert.deepEqual(plain(occurrences.u4.covered.map(c => c.by)), [3]);

// Wo die Bänder liegen: um die Achse des genannten Senkrechten, auf den genannten Kanten.
for (const id of udu) {
  const { cuts, covered } = occurrences[id];
  const expected = new Map();
  for (const { by, cuts: under, edges, half } of covered) {
    const axis = cuts[by].points[2][0];
    for (const index of under) for (const edge of edges) {
      const a = cuts[index].points[edge], b = cuts[index].points[(edge + 1) % 3];
      const t = (axis - a[0]) / (b[0] - a[0]), w = half / Math.abs(b[0] - a[0]);
      if (cuts[index].dashed.includes(edge)) continue;
      expected.set(index, [...(expected.get(index) || []), { edge, start: t - w, end: t + w }]);
    }
  }
  for (const index of cuts.keys()) assert.deepEqual(plain(bands(id, index)), expected.get(index) || [], `${id}/${index}`);
}
// Bisherige Darstellung bleibt: in Zeile 4 liegt die Verdeckung bei x = 274, nicht beim linken Senkrechten (245).
{
  const [band] = bands('u4', 0), [a, b] = [1, 2].map(i => occurrences.u4.cuts[0].points[i]);
  assert.equal(band.edge, 1);
  assert.equal(Math.round(a[0] + (b[0] - a[0]) * (band.start + band.end) / 2), 274);
}

// Ohne Angabe im Beleg gibt es keine Bänder. Andere Zeichen bleiben unberührt.
for (const id of Object.keys(occurrences).filter(id => !udu.includes(id))) {
  assert.equal(occurrences[id].covered, undefined, `${id}: keine Überdeckung angegeben`);
  for (const index of occurrences[id].cuts.keys()) assert.deepEqual(bands(id, index), []);
}
{
  const bare = load(all => { delete all.u3.covered; });
  for (const index of bare.occurrences.u3.cuts.keys())
    assert(bare.outline('u3', index).every(edge => edge.length === 1), `u3/${index}: ohne Angabe ungeteilt`);
}

// Ein einzelner Beleg lässt sich korrigieren, ohne die anderen zu ändern.
{
  const moved = load(all => { all.u4.covered[0].by = 4; });
  const axis = moved.occurrences.u4.cuts[4].points[2][0];
  const [band] = moved.outline('u4', 0)[1].filter(s => s.dashed);
  const [a, b] = [1, 2].map(i => moved.occurrences.u4.cuts[0].points[i]);
  assert.equal(Math.round(a[0] + (b[0] - a[0]) * (band.start + band.end) / 2), axis);
  for (const id of ['u2', 'u3']) for (const index of occurrences[id].cuts.keys())
    assert.deepEqual(plain(moved.outline(id, index)), plain(lesson.outline(id, index)));
}

// Zusätzliche, überlappende oder über das Kantenende reichende Angaben ergeben weiter eine gültige Kante.
{
  const extra = load(all => { all.u2.covered.push({ by: 4, cuts: [0], edges: [1], half: 60 }, { by: 3, cuts: [0], edges: [1], half: 500 }); });
  const segments = plain(extra.outline('u2', 0)[1]);
  assert.deepEqual(segments, [{ start: 0, end: 1, dashed: true }], 'Überlappende Bänder verschmelzen innerhalb der Kante');
}

console.log('Verdeckte Keilkanten: alle drei udu-Belege aus ihren eigenen Angaben, Zeile 4 am rechten Senkrechten.');
