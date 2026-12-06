import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Wahl des Vorlagenbilds ohne Browser: Originalfoto nur, solange es lokal eingerichtet ist.
const context = vm.createContext({});
vm.runInContext(readFileSync(new URL('vorlagenbild.js', import.meta.url), 'utf8'), context, { filename: 'vorlagenbild.js' });
const choice = () => context.pictureChoice();

// Eingerichtetes Foto: Start mit dem Original, beide Ansichten wählbar.
{
  const picture = choice();
  assert.equal(picture.view, 'original');
  assert.equal(picture.photoMissing, false);
  picture.choose('drawing');
  assert.equal(picture.view, 'drawing');
  picture.choose('original');
  assert.equal(picture.view, 'original');
}

// Fehlendes Foto: die Umzeichnung erscheint, auch wenn zuvor das Original gewählt war.
{
  const picture = choice();
  picture.markPhotoMissing();
  assert.equal(picture.photoMissing, true);
  assert.equal(picture.view, 'drawing');
  picture.choose('original');
  assert.equal(picture.view, 'drawing', 'Ohne Foto bleibt die Umzeichnung stehen');
  picture.choose('drawing');
  assert.equal(picture.view, 'drawing');
}

// Ein Tippfehler im Aufrufer fällt sofort auf.
assert.throws(() => choice().choose('foto'), /Unbekannte Vorlagenansicht: foto/);

console.log('Vorlagenbild: Originalfoto und Umzeichnung, Rückfall bei fehlendem Foto geprüft.');
