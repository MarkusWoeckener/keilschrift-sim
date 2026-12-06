import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Run the same classic scripts as the local page, without a browser or a graphics driver.
const context = vm.createContext({ atob });
for (const file of ['stempel.js', '../gruppe/winkelhaken.js', 'haustiere/belege.js', 'relief.js']) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  vm.runInContext(source, context, { filename: file });
}
const { types, pxPerMm } = vm.runInContext('sheepLesson', context);
const step = vm.runInContext('stempel.step', context);
const tolerance = 3 * step * pxPerMm; // Grid rounding at both ends, including oblique resampling.
const profiles = new Set();
for (const [id, type] of Object.entries(types)) {
  const pose = context.prepareExercisePose(type);
  profiles.add(createHash('sha256').update(pose.offsets).update(pose.z).digest('hex'));
  assert.equal(pose.radians, -type.angle * Math.PI / 180);
  const cos = Math.cos(pose.radians), sin = Math.sin(pose.radians);
  const axial = [], across = [];
  // Undo SVG's downward y axis and project the displayed outline into the reed's local axes.
  for (const point of pose.path.slice(1, -2).split(' L')) {
    const [x, y] = point.split(' ').map(Number);
    axial.push((x * cos - y * sin) * pxPerMm);
    across.push((-x * sin - y * cos) * pxPerMm);
  }
  for (const [values, target] of [[axial, type.length], [across, type.width]]) {
    const extent = Math.max(...values) - Math.min(...values);
    assert.ok(Math.abs(extent - target) <= tolerance,
      `${id}: preview measures ${extent.toFixed(1)} px for a ${target} px target`);
  }
}
assert.equal(profiles.size, 10);
console.log('Zehn unterschiedliche Reliefprofile und ihre Vorschauen stimmen mit den Zielrichtungen und Bildmaßen überein.');
