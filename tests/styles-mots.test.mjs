import test from 'node:test';
import assert from 'node:assert/strict';
import { STYLES } from '../src/site-contenus.mjs';

// 03/12/2026 (contrôle terrain) : « Riviera Bar Crawl… for Global Travelers » était classé techno (« t-rave-lers »).
test('techno : pas de faux positif dans un mot plus long', () => {
  const re = STYLES.find((s) => s.cle === 'techno').re;
  for (const t of ['Social Club for Global Travelers', 'Free entrance before midnight', 'Bar crawl']) assert.equal(re.test(t), false, t);
  // 08/12/2026 (panel tour 6) : la trance seule n'est plus rangée en techno (Shaï Hulud, psytrance).
  assert.equal(re.test('Trance classics'), false);
  for (const t of ['Techno all night', 'Acid house rave', 'hard groove', 'Tekno free party']) assert.equal(re.test(t), true, t);
});
