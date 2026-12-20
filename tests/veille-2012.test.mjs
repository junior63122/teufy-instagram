// Veille du 20/12/2026 : le contrôle qualité échouait depuis le 19/12 sur un faux doublon (« New Year's Eve » à La Rascasse et au
// Monte-Carlo Bay : deux soirées, même titre affiché, lieux différents).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('contrôle des données : un doublon demande le même nom, le même jour ET le même lieu', () => {
  const src = readFileSync(new URL('../outils/controle-donnees.mjs', import.meta.url), 'utf8');
  const ligne = src.split('\n').find((l) => /const cle = `/.test(l) && /jp\.join/.test(l));
  assert.ok(ligne && /\$\{lieu\}/.test(ligne), ligne);
});

test('corrections automatiques : pas de soirée écartée à tort comme doublon de La Rascasse', () => {
  const c = JSON.parse(readFileSync(new URL('../contenus/corrections-auto.json', import.meta.url), 'utf8'));
  assert.ok(!c.soirees.some((x) => /la-rascasse/.test(x.raison || '') && /monte-carlo-bay/.test(x.page || '')));
});

test('historique : l’heure prévue réelle de chaque post est gardée (retards du comité justes)', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /function heurePrevueSlot\(s, d\)/);
  assert.match(run, /const choisi = heurePrevueSlot\(s, NOW\)/);
  assert.match(run, /heure_utc: pub\.heure_utc \?\? heurePrevueSlot\(slot, now\)/);
  assert.match(run, /publication: \{[^}]*heure_utc: p\.heure_utc/);
  const eq = readFileSync(new URL('../src/equipe-robot.mjs', import.meta.url), 'utf8');
  assert.match(eq, /h\.publication\?\.heure_utc \?\?/);
});

test('révision de légende : les retours à la ligne aplatis par l’IA sont remis (post libre du 20/12)', async () => {
  const { reparerRevision } = await import('../src/equipe-robot.mjs');
  const avant = "Le froid dehors. Les kicks dedans. Les soirées techno du réveillon.\n\n→ Jeu 31 déc · A · Nice · 21h00 · 5 €\nRéveillon underground à Nice dès 5 €. @lantretechno\n→ Sam 16 janv · B · 17h00\n\nTu seras à laquelle ? Enregistre le post.\nEnvoie-le à ceux avec qui tu sors.\n\n#TeufyParty #technonice";
  const apres = "Le froid dehors. Les kicks dedans. Les soirées sur la Côte. → Jeu 31 déc · A · Nice · 21h00 · 5 € Réveillon underground à Nice dès 5 €. @lantretechno → Sam 16 janv · B · 17h00 Tu seras à laquelle ? Enregistre le post. Envoie-le à ceux avec qui tu sors. #TeufyParty #technonice";
  assert.equal(reparerRevision(avant, apres), "Le froid dehors. Les kicks dedans. Les soirées sur la Côte.\n\n→ Jeu 31 déc · A · Nice · 21h00 · 5 €\nRéveillon underground à Nice dès 5 €. @lantretechno\n→ Sam 16 janv · B · 17h00\n\nTu seras à laquelle ? Enregistre le post.\nEnvoie-le à ceux avec qui tu sors.\n\n#TeufyParty #technonice");
  // Une révision qui garde ses retours à la ligne n'est pas touchée.
  assert.equal(reparerRevision(avant, avant.replace('techno du réveillon', 'sur la Côte')), avant.replace('techno du réveillon', 'sur la Côte'));
});
