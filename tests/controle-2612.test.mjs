import test from 'node:test';
import assert from 'node:assert/strict';
import { reviserLegende } from '../src/equipe-robot.mjs';
import { tutoyer } from '../src/filtre-agenda.mjs';

test('26/12 : la légende réécrite par le comité reste au tutoiement (« découvrez » du réel du samedi)', async () => {
  assert.equal(tutoyer('Après les repas de famille, découvrez teufyparty.com. Retrouvez vos soirées.'), 'Après les repas de famille, découvre teufyparty.com. Retrouve tes soirées.');
  const pub = { legende: 'Après 3 jours de repas de famille, le samedi 26 au soir. Et toi, tu ressors quand ?\n\nToutes les soirées : teufyparty.com (lien en bio)' };
  const ia = async () => ({ legende: 'Après les repas de famille, découvrez teufyparty.com (lien en bio).' });
  const l = await reviserLegende(pub, ['retirer la date'], { config: {}, ia });
  assert.ok(l, 'révision acceptée');
  assert.doesNotMatch(l, /découvrez/i);
  assert.match(l, /découvre teufyparty/);
});

import { readdirSync, readFileSync, existsSync } from 'node:fs';
test('26/12 : un post prêt à venir qui liste des soirées porte leurs fiches (publication.json « soirees ») pour le comité', () => {
  const dir = new URL('../media/posts-prets/', import.meta.url);
  const auj = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  for (const d of readdirSync(dir).filter((x) => /^\d{4}-\d{2}-\d{2}/.test(x) && x.slice(0, 10) > auj)) {
    const f = new URL(`${d}/`, dir);
    if (!existsSync(new URL('legende.txt', f)) || !existsSync(new URL('publication.json', f))) continue;
    const meta = JSON.parse(readFileSync(new URL('publication.json', f), 'utf8'));
    if (/^\s*1\.\s/m.test(readFileSync(new URL('legende.txt', f), 'utf8'))) assert.ok(Array.isArray(meta.soirees) && meta.soirees.length, `${d} : soirées citées sans fiches`);
  }
});
