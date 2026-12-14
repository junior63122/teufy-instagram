// Veille hebdomadaire du 14/12/2026 (revue visuelle) : sur téléphone, /soirees-techno/ n'avait aucune affiche au premier écran :
// une photo d'ambiance de 400 px prenait la tête quand moins de 3 soirées avaient une affiche (déjà relevé le 08/12).
// Règle du directeur (08/12) : de vraies affiches au premier écran des pages d'agenda, jamais une photo d'ambiance seule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pourTests as P } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', ...o });
const page = (soirees, cleStyle = 'techno') => P.pageStyle({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '', compte: '@teufy_official', T: {}, chemin: `soirees-${cleStyle}/`, cleStyle, soirees, maj: '' });

test('page de style avec moins de 3 affiches : pas de photo d’ambiance en tête', () => {
  for (const cle of ['techno', 'house', 'afro', 'shatta', 'latino', 'rap']) {
    const h = page([S({ id: `a-${cle}`, affiche: 'site/affiches/a.jpg' }), S({ id: `b-${cle}` })], cle);
    const hero = h.slice(h.indexOf('<section class="hero'), h.indexOf('</section>', h.indexOf('<section class="hero')));
    assert.match(hero, /^<section class="hero court sans-photo/, cle);
    assert.doesNotMatch(hero, /hero-media|site\/ambiance\//, cle);
  }
});
