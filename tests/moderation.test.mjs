// Modération des commentaires et messages (fondateur, 25/12/2026 : « fais-le toi-même »). Tests sans réseau : Graph API,
// pages sources et IA simulées.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { passerModeration, ecartsReponse, classerSansIA, iaModeration, enValidation, configModeration, PERMISSIONS_MODERATION, reponseQuestion } from '../src/moderation.mjs';
import { appliquerRelecture } from '../src/relecture.mjs';

const PAGE = '100254999368619', USER = '17841400000000000';
const env = { IG_ACCESS_TOKEN: 'jeton-test', IG_USER_ID: USER };
const TOUTES = ['instagram_basic', 'pages_show_list', 'pages_read_engagement', ...PERMISSIONS_MODERATION];
const ACTUELLES = ['pages_show_list', 'business_management', 'instagram_basic', 'instagram_manage_insights', 'instagram_content_publish', 'pages_read_engagement', 'public_profile']; // jeton du 25/12/2026
const config = (o = {}) => ({ moderation: { actif: true, validation_jusqu_au: '2027-01-01', ...o }, facebook: { actif: false, page_id: PAGE }, llm: {} });

const racine = () => {
  const d = mkdtempSync(path.join(tmpdir(), 'moderation-'));
  mkdirSync(path.join(d, 'contenus'), { recursive: true }); mkdirSync(path.join(d, 'equipe'), { recursive: true });
  copyFileSync(new URL('../equipe/effectif.json', import.meta.url), path.join(d, 'equipe', 'effectif.json'));
  return d;
};
const ld = (o) => `<html><head><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'MusicEvent', ...o })}</script></head><body><h1>${o.name}</h1></body></html>`;
const SOIREE = { name: 'Techno Bunker', start: '2026-12-27T22:00:00.000Z', venue: 'Le Bunker', city: 'Nice', price: 15, tags: ['techno'], url: 'https://salle.example/evenements/techno-bunker', image: 'https://salle.example/a.jpg' };
const pageSource = (o = {}) => ld({ name: 'Techno Bunker', startDate: '2026-12-27T23:00:00+01:00', url: SOIREE.url, location: { '@type': 'Place', name: 'Le Bunker', address: { addressLocality: 'Nice' } }, offers: { '@type': 'Offer', price: '15', priceCurrency: 'EUR' }, ...o });
const HIST = (now) => [{ id: 'jeudi-techno', date: now.toISOString().slice(0, 10), media: 'M1', lien: 'https://www.instagram.com/p/X/', le: new Date(now - 3600e3).toISOString(), soirees: [SOIREE.url] }];

// Faux Graph API : enregistre chaque appel.
function fauxMeta({ scopes = TOUTES, commentaires = [], conversations = [], fbPosts = [], fbCommentaires = [] } = {}) {
  const appels = [];
  const rep = (status, json) => ({ ok: status < 400, status, json: async () => json });
  const fetch = async (url, opt = {}) => {
    const u = new URL(url), chemin = u.pathname.replace(/^\/v[\d.]+\//, ''), m = opt.method || 'GET';
    const params = m === 'GET' ? Object.fromEntries(u.searchParams) : Object.fromEntries(opt.body);
    appels.push({ m, chemin, params, hote: u.host });
    const refus = (p) => (!scopes.includes(p) ? rep(403, { error: { message: `(#10) requires ${p} permission`, code: 10 } }) : null);
    if (chemin === 'debug_token') return rep(200, { data: { is_valid: true, scopes } });
    if (m === 'GET' && chemin === USER) return rep(200, { id: USER, username: 'teufy_official' });
    if (m === 'GET' && chemin === PAGE) return rep(200, { id: PAGE, access_token: 'jeton-page' });
    if (m === 'GET' && chemin === 'M1/comments') return refus('instagram_manage_comments') || rep(200, { data: commentaires });
    if (m === 'GET' && chemin === `${PAGE}/conversations`) return rep(200, { data: params.platform === 'instagram' ? conversations : [] });
    if (m === 'GET' && chemin === `${PAGE}/published_posts`) return rep(200, { data: fbPosts });
    if (m === 'GET' && /\/comments$/.test(chemin)) return rep(200, { data: fbCommentaires });
    if (m === 'POST' && /\/replies$/.test(chemin)) return refus('instagram_manage_comments') || rep(200, { id: `rep-${appels.length}` });
    if (m === 'POST' && chemin === `${PAGE}/messages`) return rep(200, { recipient_id: 'x', message_id: 'mid' });
    if (m === 'POST' && /\/comments$/.test(chemin)) return rep(200, { id: 'fbrep' });
    if (m === 'POST' && (params.hide || params.is_hidden)) return rep(200, { success: true });
    return rep(404, { error: { message: `inconnu ${m} ${chemin}`, code: 100 } });
  };
  const posts = () => appels.filter((a) => a.m === 'POST');
  return { fetch, appels, posts, reponses: () => posts().filter((a) => /\/replies$|\/messages$|\/comments$/.test(a.chemin)) };
}
// Fausse IA : classement fixé par message, décision du comité fixée (valide, refuse ou panne).
function fausseIA({ classes = {}, comite = 'valide' } = {}) {
  const appels = [];
  const ia = async (id, { prompt, schema }) => {
    appels.push({ id, schema: schema.properties.messages ? 'classement' : 'comite' });
    if (schema.properties.messages) {
      const ids = [...prompt.matchAll(/"id": "([^"]+)"/g)].map((x) => x[1]);
      return { messages: ids.map((k) => ({ id: k, categorie: 'autre', soiree: 0, champ: '', reponse: '', ...(classes[k] || {}) })) };
    }
    if (comite === 'panne') throw new Error('IA indisponible');
    const ids = [...new Set([...prompt.matchAll(/"id": "([^"]+)"/g)].map((x) => x[1]))];
    return { avis: ids.map((k) => ({ id: k, decision: comite, motif: comite === 'valide' ? 'conforme' : 'fait non sourcé' })) };
  };
  return { ia, appels, comite: () => appels.filter((a) => a.schema === 'comite').length };
}
const com = (id, text, o = {}) => ({ id, text, username: 'abonne', timestamp: '2026-12-26T09:00:00+0000', replies: { data: [] }, ...o });
const sansReseau = { robots: async () => ({ ok: true }), lireHtml: async () => pageSource() };
const lancer = (o) => passerModeration({ env, log: () => {}, agenda: [SOIREE], ...sansReseau, ...o });

test('permissions du jeton actuel : une seule ligne d\'avertissement, aucune erreur, aucune lecture ni réponse', async () => {
  const d = racine(), meta = fauxMeta({ scopes: ACTUELLES }), now = new Date('2026-12-26T10:00:00Z');
  const r = await lancer({ config: config(), racine: d, fetch: meta.fetch, ia: fausseIA().ia, hist: HIST(now), now });
  assert.match(r.ligne, /instagram_manage_comments, instagram_manage_messages, pages_manage_engagement, pages_read_user_content, pages_messaging, pages_manage_posts/);
  assert.match(r.ligne, /Rien n'est bloqué/);
  assert.equal(meta.posts().length, 0);
  assert.ok(!meta.appels.some((a) => /comments|conversations/.test(a.chemin)), 'aucune partie sans permission n\'est appelée');
  const j = JSON.parse(readFileSync(path.join(d, 'contenus', 'controle-publication.json'), 'utf8'));
  assert.equal(j.jours.at(-1).moderation, r.ligne);
  assert.equal(j.jours.at(-1).problemes.length, 0, 'pas d\'erreur dans le journal');
});

test('désactivée : aucun appel', async () => {
  const meta = fauxMeta();
  const r = await lancer({ config: config({ actif: false }), racine: racine(), fetch: meta.fetch, ia: fausseIA().ia, hist: [] });
  assert.equal(meta.appels.length, 0); assert.equal(r.ligne, null);
});

test('semaine de validation : une réponse ne part jamais sans l\'accord du comité', async () => {
  const now = new Date('2026-12-26T10:00:00Z');
  assert.equal(enValidation(configModeration(config()), now), true);
  assert.equal(enValidation(configModeration(config()), new Date('2027-01-01T22:30:00Z')), true, '01/01 inclus (heure de Paris)');
  assert.equal(enValidation(configModeration(config()), new Date('2027-01-01T23:30:00Z')), false);
  const classes = { 'instagram:C1': { categorie: 'question', soiree: 1, champ: 'date', reponse: 'Techno Bunker, c\'est le dimanche 27 décembre au Bunker. Toutes les infos sur https://teufyparty.com/' } };
  for (const comite of ['refuse', 'panne']) {
    const d = racine(), meta = fauxMeta({ commentaires: [com('C1', 'C\'est quand ?')] }), ia = fausseIA({ classes, comite });
    await lancer({ config: config(), racine: d, fetch: meta.fetch, ia: ia.ia, hist: HIST(now), now });
    assert.equal(meta.reponses().length, 0, `comité ${comite} : rien n'est envoyé`);
    assert.ok(ia.comite() >= 1, 'le comité a bien été réuni');
    const e = JSON.parse(readFileSync(path.join(d, 'contenus', 'moderation.json'), 'utf8')).messages['instagram:C1'];
    assert.equal(e.statut, comite === 'refuse' ? 'refuse_comite' : 'en_attente_comite');
  }
  const d = racine(), meta = fauxMeta({ commentaires: [com('C1', 'C\'est quand ?')] }), ia = fausseIA({ classes, comite: 'valide' });
  await lancer({ config: config(), racine: d, fetch: meta.fetch, ia: ia.ia, hist: HIST(now), now });
  assert.equal(meta.reponses().length, 1, 'validée par le comité : envoyée une fois');
  assert.equal(meta.reponses()[0].chemin, 'C1/replies');
  assert.match(readFileSync(path.join(d, 'equipe', 'journal.md'), 'utf8'), /comité des réponses \(modération, avis simulés\)/);
  // Passage suivant : jamais une deuxième réponse au même commentaire.
  const meta2 = fauxMeta({ commentaires: [com('C1', 'C\'est quand ?')] });
  await lancer({ config: config(), racine: d, fetch: meta2.fetch, ia: ia.ia, hist: HIST(now), now: new Date(now.getTime() + 3600e3) });
  assert.equal(meta2.reponses().length, 0);
});

test('plainte, argent, presse, partenariat, données personnelles : jamais de réponse, note pour le directeur', async () => {
  const textes = ['C\'est une arnaque, je veux être remboursé', 'Je suis journaliste, je peux vous interviewer ?', 'On peut faire un partenariat pour notre soirée ?', 'Retirez la photo de moi svp, droit à l\'image', 'On m\'a débité deux fois le billet'];
  const now = new Date('2027-01-05T10:00:00Z'); // après la semaine de validation : même là, rien d'automatique
  const d = racine(), meta = fauxMeta({ commentaires: textes.map((t, i) => com(`P${i}`, t)) }), ia = fausseIA({ classes: Object.fromEntries(textes.map((_, i) => [`instagram:P${i}`, { categorie: 'question', reponse: 'Oui bien sûr ! teufyparty.com' }])) });
  const r = await lancer({ config: config(), racine: d, fetch: meta.fetch, ia: ia.ia, hist: HIST(now), now });
  assert.equal(meta.reponses().length, 0);
  assert.equal(meta.posts().length, 0);
  assert.equal(r.bilan.au_directeur, textes.length);
  assert.equal(ia.appels.length, 0, 'les cas sensibles ne passent jamais par l\'IA');
  assert.equal(r.etat.directeur.length, textes.length);
  assert.equal((readFileSync(path.join(d, 'equipe', 'journal.md'), 'utf8').match(/modération, pour le directeur/g) || []).length, textes.length);
  // Plainte repérée seulement par l'IA : même traitement.
  const meta2 = fauxMeta({ commentaires: [com('Q', 'franchement pas ouf votre organisation')] });
  const r2 = await lancer({ config: config(), racine: racine(), fetch: meta2.fetch, ia: fausseIA({ classes: { 'instagram:Q': { categorie: 'plainte' } } }).ia, hist: HIST(now), now });
  assert.equal(meta2.reponses().length, 0); assert.equal(r2.bilan.au_directeur, 1);
});

test('insulte et spam : commentaire masqué (hide), jamais supprimé ni répondu', async () => {
  const now = new Date('2026-12-26T10:00:00Z');
  const meta = fauxMeta({ commentaires: [com('I1', 'Teufy c\'est des connards'), com('S1', 'Gagnez 500 € avec le bitcoin, check my bio')] });
  const r = await lancer({ config: config(), racine: racine(), fetch: meta.fetch, ia: fausseIA().ia, hist: HIST(now), now });
  const masques = meta.posts().filter((a) => a.params.hide === 'true').map((a) => a.chemin).sort();
  assert.deepEqual(masques, ['I1', 'S1']);
  assert.equal(meta.reponses().length, 0);
  assert.ok(!meta.appels.some((a) => a.m === 'DELETE'));
  assert.equal(r.bilan.masque, 2);
});

test('signalement confirmé par la source : donnée corrigée (relecture appliquée au site) et bonne info dans la réponse', async () => {
  const now = new Date('2026-12-26T10:00:00Z');
  const d = racine();
  const meta = fauxMeta({ commentaires: [com('E1', 'Erreur : c\'est le 28, pas le 27 !')] });
  const ia = fausseIA({ classes: { 'instagram:E1': { categorie: 'signalement', soiree: 1, champ: 'date' } } });
  const r = await lancer({ config: config(), racine: d, fetch: meta.fetch, ia: ia.ia, hist: HIST(now), now, lireHtml: async () => pageSource({ startDate: '2026-12-28T23:00:00+01:00' }) });
  assert.equal(r.bilan.corrige, 1);
  const relecture = JSON.parse(readFileSync(path.join(d, 'contenus', 'relecture.json'), 'utf8'));
  const { soirees, retirees } = appliquerRelecture([SOIREE], relecture);
  assert.equal(soirees.length, 0, 'date contredite : la fiche fausse sort du site et de l\'agenda');
  assert.match(retirees[0].raison, /date contredite/);
  assert.match(Object.values(relecture.soirees)[0].relecteur, /Modération \(signalement de @abonne/);
  const e = r.etat.messages['instagram:E1'];
  assert.equal(e.categorie, 'correction_confirmee');
  assert.match(e.reponse, /tu as raison : la page officielle annonce la soirée le lundi 28 décembre/);
  assert.deepEqual(ecartsReponse(e.reponse, { autorise: '28 décembre 2026 12', lien: false }), []);
  assert.equal(meta.reponses().length, 1, 'semaine de validation : partie après accord du comité');
  // Prix contredit : champ retiré du site, jamais remplacé par une valeur devinée.
  const d2 = racine();
  const meta2 = fauxMeta({ commentaires: [com('E2', 'Le prix est faux, c\'est 20 €')] });
  await lancer({ config: config(), racine: d2, fetch: meta2.fetch, ia: fausseIA({ classes: { 'instagram:E2': { categorie: 'signalement', soiree: 1, champ: 'prix' } } }).ia, hist: HIST(now), now, lireHtml: async () => pageSource({ offers: { '@type': 'Offer', price: '20', priceCurrency: 'EUR' } }) });
  const rel2 = JSON.parse(readFileSync(path.join(d2, 'contenus', 'relecture.json'), 'utf8'));
  assert.equal(appliquerRelecture([SOIREE], rel2).soirees[0].price, null);
});

test('après la semaine de validation : correction confirmée et question simple partent seules ; le reste reste au comité', async () => {
  const now = new Date('2027-01-05T10:00:00Z');
  const S = { ...SOIREE, start: '2027-01-08T22:00:00.000Z' };
  const meta = fauxMeta({ commentaires: [com('E1', 'Faux, c\'est le 10 janvier'), com('Q1', 'C\'est combien l\'entrée ?'), com('V1', 'Il me semble que c\'est annulé non ?')] });
  const ia = fausseIA({ comite: 'refuse', classes: { 'instagram:E1': { categorie: 'signalement', soiree: 1, champ: 'date' }, 'instagram:Q1': { categorie: 'question', soiree: 1, champ: 'prix', reponse: 'Pour Techno Bunker, c\'est 20 € sur place. Infos sur teufyparty.com' }, 'instagram:V1': { categorie: 'signalement', soiree: 1, champ: 'annulation' } } });
  const r = await lancer({ config: config(), racine: racine(), fetch: meta.fetch, ia: ia.ia, hist: [{ ...HIST(now)[0] }], agenda: [S], now, lireHtml: async () => pageSource({ startDate: '2027-01-10T23:00:00+01:00' }) });
  const envoyes = meta.reponses().map((a) => a.chemin).sort();
  assert.deepEqual(envoyes, ['E1/replies', 'Q1/replies'], 'l\'annulation à vérifier n\'est pas partie (comité qui refuse)');
  const q = r.etat.messages['instagram:Q1'];
  assert.equal(q.envoi, 'automatique');
  assert.doesNotMatch(q.reponse, /20/, 'prix inventé par l\'IA remplacé par celui de la fiche');
  assert.match(q.reponse, /15 €/); assert.match(q.reponse, /teufyparty\.com/);
  assert.equal(r.etat.messages['instagram:V1'].statut, 'refuse_comite');
  assert.match(r.etat.messages['instagram:V1'].reponse, /on vérifie/);
  assert.ok(r.etat.directeur.some((x) => x.cle === 'instagram:V1'), 'signalement non tranché : noté pour le directeur');
});

test('source illisible : réponse « on vérifie », aucune affirmation, aucune correction', async () => {
  const now = new Date('2026-12-26T10:00:00Z'), d = racine();
  const meta = fauxMeta({ commentaires: [com('E1', 'C\'est pas le bon lieu')] });
  const r = await lancer({ config: config(), racine: d, fetch: meta.fetch, ia: fausseIA({ classes: { 'instagram:E1': { categorie: 'signalement', soiree: 1, champ: 'lieu' } } }).ia, hist: HIST(now), now, robots: async () => ({ ok: false, raison: 'robots.txt interdit cette page à notre robot' }) });
  assert.equal(r.bilan.corrige, 0);
  assert.ok(!existsSync(path.join(d, 'contenus', 'relecture.json')));
  assert.equal(r.etat.messages['instagram:E1'].reponse, 'Merci pour le signalement, on vérifie auprès de la source officielle et on corrige si besoin.');
});

test('messages privés : réponse seulement dans la fenêtre de 24 h de Meta', async () => {
  const now = new Date('2027-01-05T10:00:00Z');
  const S = { ...SOIREE, start: '2027-01-08T22:00:00.000Z' };
  const conv = (id, h) => ({ id: `t${id}`, messages: { data: [{ id: `m${id}`, message: 'Salut, Techno Bunker au Bunker c\'est quel jour ?', from: { id: `igsid${id}`, username: 'fan' }, created_time: new Date(now - h * 3600e3).toISOString() }] } });
  const meta = fauxMeta({ conversations: [conv(1, 2), conv(2, 30)] });
  const classes = { 'instagram:m1': { categorie: 'question', soiree: 1, champ: 'date' }, 'instagram:m2': { categorie: 'question', soiree: 1, champ: 'date' } };
  const r = await lancer({ config: config(), racine: racine(), fetch: meta.fetch, ia: fausseIA({ classes }).ia, hist: [], agenda: [S], now });
  const envois = meta.reponses();
  assert.equal(envois.length, 1);
  assert.equal(envois[0].chemin, `${PAGE}/messages`);
  assert.equal(JSON.parse(envois[0].params.recipient).id, 'igsid1');
  assert.equal(envois[0].params.messaging_type, 'RESPONSE');
  assert.equal(r.etat.messages['instagram:m2'].statut, 'fenetre_expiree');
});

test('Facebook : seulement si config.facebook.actif, et jamais la page en double 100081867996808', async () => {
  const now = new Date('2026-12-26T10:00:00Z');
  const meta = fauxMeta({ fbPosts: [{ id: `${PAGE}_1`, created_time: now.toISOString() }], fbCommentaires: [{ id: 'F1', message: 'bande de connards', from: { id: 'u1', name: 'X' }, created_time: now.toISOString() }] });
  await lancer({ config: config(), racine: racine(), fetch: meta.fetch, ia: fausseIA().ia, hist: [], now });
  assert.ok(!meta.appels.some((a) => /published_posts/.test(a.chemin)), 'relais Facebook en pause : page non lue');
  const meta2 = fauxMeta({ fbPosts: [{ id: `${PAGE}_1`, created_time: now.toISOString() }], fbCommentaires: [{ id: 'F1', message: 'bande de connards', from: { id: 'u1', name: 'X' }, created_time: now.toISOString() }] });
  await lancer({ config: { ...config(), facebook: { actif: true, page_id: PAGE } }, racine: racine(), fetch: meta2.fetch, ia: fausseIA().ia, hist: [], now });
  assert.ok(meta2.posts().some((a) => a.chemin === 'F1' && a.params.is_hidden === 'true'), 'insulte masquée sur la page');
  const meta3 = fauxMeta();
  const r3 = await lancer({ config: { ...config(), facebook: { actif: true, page_id: '100081867996808' } }, racine: racine(), fetch: meta3.fetch, ia: fausseIA().ia, hist: [], now });
  assert.ok(!meta3.appels.some((a) => a.chemin.startsWith('100081867996808')));
  assert.match(r3.ligne, /100081867996808 inaccessible \(page 100081867996808 refusée/);
});

test('règles de ton : emoji, fausse rareté, promesse, @, hashtag, vouvoiement, 3 phrases, nombre inventé', () => {
  const ok = 'Techno Bunker, c\'est dimanche 27 décembre au Bunker. Toutes les infos sur https://teufyparty.com/';
  assert.deepEqual(ecartsReponse(ok, { autorise: 'dimanche 27 décembre' }), []);
  const cas = [['Trop bien 🔥 teufyparty.com', 'emoji'], ['Plus que 10 places, teufyparty.com', 'fausse rareté'], ['Promis tu vas kiffer, teufyparty.com', 'promesse'], ['Demande à @dj_x, teufyparty.com', 'mention'], ['#techno teufyparty.com', 'hashtag'], ['Vous pouvez venir, teufyparty.com', 'vouvoiement'], ['Un. Deux. Trois teufyparty.com', 'plus de 2 phrases'], ['C\'est 25 €, teufyparty.com', 'nombre absent'], ['C\'est dimanche', 'lien du site']];
  for (const [t, attendu] of cas) assert.ok(ecartsReponse(t, { autorise: '27' }).some((p) => p.includes(attendu)), `${t} → ${attendu}`);
  assert.equal(reponseQuestion({ ...SOIREE, price: undefined }, 'prix'), null, 'la fiche ne donne pas le prix : pas de réponse devinée');
  for (const x of ['Je veux un remboursement', 'Pas remboursé', 'On m\'a débité deux fois', 'Je suis journaliste', 'Supprimez mes données']) assert.equal(classerSansIA(x).categorie, 'plainte', x);
  for (const x of ['Bande de connards', 'fdp']) assert.equal(classerSansIA(x).categorie, 'insulte', x);
  for (const x of ['C\'est à quelle heure ?', 'Je réserve où ?', 'On y va @lucas']) assert.equal(classerSansIA(x), null, x);
  assert.equal(classerSansIA('C\'est quand ?'), null);
});

test('aucun appel à Groq pour une réponse : IA du comité seulement (Gemini, puis Claude Haiku en secours)', async () => {
  const vus = [];
  const llm = { json: async (o) => { vus.push(o); if (vus.length === 1) throw new Error('Gemini indisponible'); return { messages: [] }; } };
  await iaModeration({ llm: { payant_autorise: true, secours_comite: true } }, { llm })('moderation', { system: 's', prompt: 'p', schema: {} });
  assert.equal(vus.length, 2, 'secours Claude Haiku après l\'échec de Gemini');
  for (const o of vus) { assert.equal(o.sansGroq, true); assert.equal(o.config.llm.groq, false); }
  assert.match(vus[1].config.llm.modele_claude, /haiku/);
  // Vraie couche IA : seule la clé Groq présente, aucune requête ne part vers Groq.
  const avant = { ...process.env }, fetchAvant = globalThis.fetch, hotes = [];
  try {
    delete process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_AUTH_TOKEN;
    process.env.GROQ_API_KEY = 'gsk-test'; process.env.TEUFY_BUDGET_FICHIER = path.join(racine(), 'budget.json');
    globalThis.fetch = async (u) => { hotes.push(new URL(u).host); throw new Error('réseau coupé'); };
    await assert.rejects(iaModeration({ llm: {} })('moderation', { system: 's', prompt: 'p', schema: { type: 'object', properties: {}, required: [] } }));
    assert.ok(!hotes.some((h) => /groq|x\.ai/.test(h)), `hôtes appelés : ${hotes.join(', ')}`);
  } finally { globalThis.fetch = fetchAvant; for (const k of Object.keys(process.env)) if (!(k in avant)) delete process.env[k]; Object.assign(process.env, avant); }
});
