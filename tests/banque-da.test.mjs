// 23/11/2026 (directeur : « tout se ressemble, même les photos ») : la banque de la DA grandit (variantes « danse-2 »…) et les
// couvertures prennent la variante la moins vue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choisirPhoto } from '../src/photos.mjs';

// 03/12/2026 : une variante (« danse-2 ») est la même scène que « danse » : elle n'est plus reprise juste après (capture de la
// grille du directeur) ; elle sert seulement quand toutes les autres familles sont dans la fenêtre.
test('couverture : variante d\'un thème prise seulement quand toutes les autres familles ont servi ; banque lue sur le disque', () => {
  const banque = ['danse', 'danse-2', 'foule', 'foule-2', 'dj'];
  assert.equal(choisirPhoto(['danse'], ['danse'], banque), 'foule');
  assert.equal(choisirPhoto(['danse'], ['danse', 'foule', 'dj'], banque), 'danse-2');
  assert.equal(choisirPhoto(['danse'], [], banque), 'danse');
  assert.equal(choisirPhoto(['danse'], ['danse', 'danse-2'], banque), 'foule');
});
