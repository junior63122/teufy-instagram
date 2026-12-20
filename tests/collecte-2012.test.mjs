// 20/12/2026 : collecte du jour (evenements-web.json réécrit, 109 → 170 soirées) : 13 tests de données en échec. Causes réparées
// dans la fusion des annonces (src/recherche.mjs), le nom des lieux (src/filtre-agenda.mjs) et la lecture des programmes
// (src/affiches-dates.mjs). Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fusionner, memeSoiree } from '../src/recherche.mjs';
import { lieuxNormalises } from '../src/filtre-agenda.mjs';

const base = { source: 'web', city: 'Nice', confiance: 0.95, tags: ['techno'] };

test('fusion : une fiche corrigée à la main (_note) garde son nom, son texte et son prix vide face à la nouvelle annonce', () => {
  const corrigee = { ...base, name: 'Soirées DJ du Village de Noël de Bandol', start: '2026-12-26T17:00:00.000Z', venue: 'Quai Charles de Gaulle', city: 'Bandol', url: 'https://www.bandoltourisme.fr/agenda/soirees-dj/', price: null, description: 'Tous les samedis, soirées DJ sur le quai, de 18 h à 23 h.', offres: [], _note: 'Page officielle lue le 09/12 : prix non écrit.' };
  const nouvelle = { ...base, name: 'Soirées DJ du Village de Noël de Bandol', start: '2026-12-26T17:00:00.000Z', venue: 'Quai Charles de Gaulle', city: 'Bandol', url: 'https://www.bandoltourisme.fr/agenda/soirees-dj/', price: 0, description: 'Rendez-vous sur le quai pour une soirée festive, l\'accès est entièrement libre et gratuit, trois ambiances.', offres: [{ url: 'https://www.bandoltourisme.fr/agenda/soirees-dj/', prix: 0 }], instagram: ['villedebandol'] };
  for (const l of [[nouvelle, corrigee], [corrigee, nouvelle]]) {
    const f = fusionner(l.map((x) => ({ ...x })));
    assert.equal(f.length, 1);
    assert.equal(f[0].price, null, 'le prix « gratuit » de la recherche web ne remplace pas le prix laissé vide');
    assert.equal(f[0].description, corrigee.description);
    assert.equal(f[0]._note, corrigee._note);
    assert.deepEqual(f[0].instagram, ['villedebandol'], 'les champs vides sont complétés');
  }
  // Sans correction à la main : règle inchangée (présentation la plus complète, prix de l'annonce).
  const f = fusionner([{ ...nouvelle }, { ...corrigee, _note: undefined }]);
  assert.equal(f[0].description, nouvelle.description);
});

test('fusion : l\'âge minimum écrit dans le texte écarté (« 18+ ») reste sur la fiche, en nombre', () => {
  const a = { ...base, name: 'MANSORY MUZIK', start: '2026-12-27T04:00:00.000Z', venue: "L'Antre", description: 'After tech-house et techno. Tickets 10 €. Dress code club, 18+.' };
  const b = { ...base, name: 'MANSORY MUZIK - Tech-House / Techno', start: '2026-12-27T04:00:00.000Z', venue: "L'Antre", description: "L'Antre t'ouvre ses portes dès 05h00 du matin pour faire durer la nuit dans sa cave voûtée intimiste, set clubbing jusqu'à 08h30." };
  const f = fusionner([b, a]);
  assert.equal(f.length, 1);
  assert.equal(f[0].description, b.description);
  assert.equal(f[0].age_min, 18);
  assert.equal(fusionner([{ ...b }, { ...b, name: 'MANSORY MUZIK', description: 'Set tech-house.' }])[0].age_min, undefined, 'rien n\'est deviné');
});

test('fusion : un compte Instagram confirmé n\'est jamais coupé par la limite de 3 au profit de comptes refusés', () => {
  const a = { ...base, name: 'Nouvel An : Je Dis Techno + After', start: '2026-12-31T22:00:00.000Z', venue: 'KOSMA - Live Club', instagram: ['jedistechno', 'kosmaclubnice', 'kosma_nice'] };
  const b = { ...a, instagram: ['kosma_club', 'jedistechno', 'je_dis_techno_nice'] };
  const f = fusionner([a, b]);
  assert.ok(f[0].instagram.includes('je_dis_techno_nice'), f[0].instagram.join(', '));
  assert.ok(!f[0].instagram.includes('kosma_nice'), 'le compte refusé par l\'API sort en premier');
  assert.equal(f[0].instagram.length, 3);
});

test('doublons : même lieu, débuts à 4 h au plus, le texte de l\'une nomme l\'autre = la même soirée ; before et after du lendemain restent deux', () => {
  const ra = { ...base, name: "NEW YEAR'S EVE: SKENO / K-NET (TRAKKASS)", start: '2026-12-31T20:00:00.000Z', venue: "L'Antre", description: "Before puis after : Skeno et DJ K-NET." };
  const site = { ...base, name: 'Nouvel An ininterrompu', start: '2026-12-31T17:00:00.000Z', venue: "L'Antre", description: "Le 31 décembre, L'Antre reste ouvert toute la nuit. Au programme, SKENO et le résident K-NET, de 21 h jusqu'au lever du jour." };
  assert.equal(memeSoiree(ra, site), true);
  assert.equal(fusionner([{ ...ra }, { ...site }]).length, 1);
  // Révoltek (before, 21 h) et OKILEBO (after, 5 h) : 16 h d'écart, deux soirées même si le texte de l'une cite l'autre.
  const rev = { ...base, name: 'DJ RÉVOLTEK – Before Party', start: '2026-12-12T20:00:00.000Z', venue: "L'Antre", description: "L'Antre propose un after de 05 h à 09 h avec OKILEBO." };
  const oki = { ...base, name: 'Okilebo – AFTER', start: '2026-12-12T04:00:00.000Z', venue: "L'Antre" };
  assert.equal(memeSoiree(rev, oki), false);
  // Autre lieu : jamais.
  assert.equal(memeSoiree(ra, { ...site, venue: 'High Club' }), false);
});

test('lieux : « Frigo 16 – Le 109 » (la salle puis le complexe) s\'écrit « Frigo 16 », comme « Le 109 – Frigo 16 »', () => {
  const l = lieuxNormalises([{ name: 'REF Session #19', venue: 'Frigo 16 – Le 109', city: 'Nice' }, { name: 'X', venue: 'Le 109 – Frigo 16', city: 'Nice' }]);
  assert.equal(l[0].venue, l[1].venue);
  assert.match(l[0].venue, /^frigo 16$/i, 'la salle, écrite comme dans l\'annuaire faute d\'autre écriture');
});
