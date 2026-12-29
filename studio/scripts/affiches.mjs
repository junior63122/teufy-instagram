// Rend un carrousel du studio à partir d'une liste de soirées (déjà vérifiées par le bot).
//   node scripts/affiches.mjs entree.json dossierSortie
// entree.json = { titre: [ligne1, ligne2], lieu: 'NICE', pied: 'CÔTE D'AZUR', soirees: [{ id, nom, genre, jour, heures, prix, lieu, image (URL ou chemin) }] }
import {readFileSync, existsSync} from 'node:fs';
import {writeFile, mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const STUDIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 29/12/2026 : le rendu ne part que lancé en script ; les fonctions de vérification s'importent (tests sans IA).
const PRINCIPAL = !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

// Couleur d'accent tirée de l'affiche : teinte moyenne, éclaircie et saturée pour rester lisible sur fond sombre.
function accent(f) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', 'scale=1:1,format=rgb24', '-f', 'rawvideo', '-'], {maxBuffer: 1e6});
  const [R, G, B] = r.stdout?.length >= 3 ? [...r.stdout.subarray(0, 3)] : [255, 107, 74];
  const max = Math.max(R, G, B) || 1;
  const k = 235 / max;
  const sat = (c) => Math.round(Math.min(255, Math.max(40, (c * k - 128) * 1.5 + 128)));
  return `#${[sat(R), sat(G), sat(B)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

// Vérification par Gemini (vision) : l'affiche correspond-elle bien à CETTE soirée (nom, artiste, date, lieu) ?
// Une affiche d'une autre soirée = soirée retirée du carrousel (jamais de visuel trompeur).
// Contrôle gratuit, sans IA (12/11/2026) : Tesseract lit le texte de l'affiche ; une date lisible qui n'est pas celle de
// la soirée (ex. « 31 décembre » pour une soirée du 14 novembre) = affiche d'une autre soirée → retirée.
const MOIS = ['janv', 'fevr', 'mars', 'avri', 'mai', 'juin', 'juil', 'aout', 'sept', 'octo', 'nove', 'dece'];
export function datesLues(texte) {
  const t = String(texte).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const out = [];
  for (const m of t.matchAll(/\b([0-3]?\d)(?:er)?\s+(janv|fevr|fev|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)[a-z]*/g)) {
    const k = MOIS.findIndex((x) => x.startsWith(m[2].slice(0, 3)) || m[2].startsWith(x.slice(0, 3)));
    const j = +m[1]; if (k >= 0 && j >= 1 && j <= 31) out.push([j, k + 1]);
  }
  // « NOV 13 », « nov. 13 » (mois puis jour)
  for (const m of t.matchAll(/\b(janv|fevr|fev|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)[a-z]*\.?\s+([0-3]?\d)\b/g)) {
    const k = MOIS.findIndex((x) => x.startsWith(m[1].slice(0, 3)) || m[1].startsWith(x.slice(0, 3)));
    const j = +m[2]; if (k >= 0 && j >= 1 && j <= 31) out.push([j, k + 1]);
  }
  for (const m of t.matchAll(/\b([0-3]?\d)[./]([01]?\d)(?:[./](?:20)?2\d)?\b/g)) { const j = +m[1], k = +m[2]; if (j >= 1 && j <= 31 && k >= 1 && k <= 12) out.push([j, k]); }
  return out;
}
// L'OCR perd souvent un chiffre sur les polices de soirée (« 11 décembre » → « 1/12 », « 13 » → « 3 », « 28/11 » → « 28/1 ») :
// une date lue est compatible si chaque nombre est égal (±1 jour) ou est une partie du vrai nombre.
export function dateCompatible([j, m], [J, M]) {
  const partie = (a, b) => a === b || String(b).includes(String(a));
  return (m === M || partie(m, M)) && (Math.abs(j - J) <= 1 || partie(j, J));
}
function ocrAffiche(s) {
  if (!s.debut) return {ok: true, raison: 'date inconnue, non vérifié'};
  const r = spawnSync('tesseract', [path.join(STUDIO, 'public', s.image), '-', '-l', 'fra+eng', '--psm', '11'], {encoding: 'utf8', timeout: 60000});
  if (r.status !== 0 || !r.stdout) return {ok: true, raison: 'lecture OCR indisponible'};
  const d = new Date(Date.parse(s.debut) - 5 * 3600e3); // soirée après minuit = jour de la veille
  const [J, M] = new Intl.DateTimeFormat('fr-FR', {timeZone: 'Europe/Paris', day: 'numeric', month: 'numeric'}).format(d).split('/').map(Number);
  const lues = datesLues(r.stdout);
  if (!lues.length) return {ok: true, raison: 'aucune date lisible sur l\'affiche'};
  const ok = lues.some((d) => dateCompatible(d, [J, M]));
  return {ok, raison: ok ? 'date de l\'affiche conforme (OCR)' : `date lue ${lues.map(([j, m]) => `${j}/${m}`).join(', ')} ≠ ${J}/${M} (OCR)`};
}
// Groq (gratuit, 20/11/2026) : un modèle qui lit les images vérifie l'affiche quand Gemini n'est pas disponible.
async function verifierAfficheGroq(s, consigne) {
  const CLE = (process.env.GROQ_API_KEY || '').trim();
  if (!CLE || CLE.startsWith('xai-')) return null;
  const brut = readFileSync(path.join(STUDIO, 'public', s.image));
  if (brut.length > 3.5e6) return null; // limite de taille des images envoyées
  const mime = brut[0] === 0x89 ? 'image/png' : brut.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : 'image/jpeg';
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {method: 'POST', headers: {'content-type': 'application/json', authorization: `Bearer ${CLE}`}, signal: AbortSignal.timeout(90000), body: JSON.stringify({
      model: process.env.GROQ_MODELE_VISION || 'meta-llama/llama-4-scout-17b-16e-instruct', response_format: {type: 'json_object'}, temperature: 0,
      messages: [{role: 'user', content: [{type: 'text', text: consigne}, {type: 'image_url', image_url: {url: `data:${mime};base64,${brut.toString('base64')}`}}]}]})});
    if (!r.ok) return null;
    const v = JSON.parse((await r.json()).choices?.[0]?.message?.content || '');
    if (typeof v.correspond !== 'boolean') return null; // réponse incomplète : jamais prise pour un « ok »
    return {ok: v.correspond, raison: `${v.raison || ''} (Groq)`};
  } catch { return null; }
}
export async function verifierAffiche(s) {
  // 29/12/2026 : affiche déjà lue par une IA à la reconstruction du site et jugée conforme à CETTE soirée (titre ou artiste, date ;
  // src/site.mjs afficheDejaLue) : verdict repris, aucun nouvel appel (Groq épuisé le 28/12, Gemini sans crédit).
  if (s.affiche_lue === true) return {ok: true, raison: 'affiche déjà lue et conforme (vérification du site)'};
  const CLE = (process.env.GEMINI_API_KEY || '').trim();
  const consigneGroq = `Voici l'affiche censée illustrer cette soirée : « ${s.nom} », ${s.jour}, ${s.lieu}. Regarde le texte et les noms sur l'image. Réponds en JSON {"correspond": true|false, "raison": "..."} : false seulement si l'affiche annonce clairement une AUTRE soirée (autre nom, autre artiste principal, autre lieu ou autre date). Une affiche sans texte, un visuel d'artiste ou de lieu cohérent = true.`;
  const groqPermis = process.env.TEUFY_IA_MANUEL !== '1';
  let groqEssaye = false;
  if (groqPermis && (!CLE || process.env.GEMINI_EN_PAUSE === '1')) { groqEssaye = true; const g = await verifierAfficheGroq(s, consigneGroq); if (g) return g; }
  // Gemini en échec : Groq (gratuit) s'il n'a pas encore été essayé, puis le contrôle gratuit (OCR), raison écrite.
  const repli = async (raison) => { if (groqPermis && !groqEssaye) { groqEssaye = true; const g = await verifierAfficheGroq(s, consigneGroq); if (g) return {...g, secours: raison}; } return {...ocrAffiche(s), secours: raison}; };
  // Gemini en pause (sans crédit) : contrôle gratuit aussi, jamais un appel voué à l'échec.
  if (!CLE || process.env.TEUFY_IA_MANUEL === '1' || process.env.GEMINI_EN_PAUSE === '1') return ocrAffiche(s); // contrôle gratuit (lecture du texte de l'affiche)
  const API = 'https://generativelanguage.googleapis.com/v1beta/models';
  try {
    const liste = await (await fetch(`${API}?pageSize=200&key=${CLE}`, {signal: AbortSignal.timeout(20000)})).json();
    const noms = (liste.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace('models/', ''))
      .filter((n) => /^gemini-[\d.]+-flash/.test(n) && !/image|tts|audio|live|lite/.test(n)).sort((a, b) => parseFloat(b.slice(7)) - parseFloat(a.slice(7)));
    const brut = readFileSync(path.join(STUDIO, 'public', s.image)); const img = brut.toString('base64');
    const mime = brut[0] === 0x89 ? 'image/png' : brut.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : 'image/jpeg';
    const consigne = `Voici l'affiche censée illustrer cette soirée : « ${s.nom} », ${s.jour}, ${s.lieu}. ` +
      `Regarde le texte et les noms sur l'image. Réponds en JSON {"correspond": true|false, "raison": "..."} : false seulement si l'affiche annonce clairement une AUTRE soirée (autre nom, autre artiste principal, autre lieu ou autre date). ` +
      `Une affiche sans texte, un visuel d'artiste ou de lieu cohérent = true.`;
    for (const m of noms.slice(0, 3)) {
      const r = await fetch(`${API}/${m}:generateContent?key=${CLE}`, {method: 'POST', headers: {'content-type': 'application/json'}, signal: AbortSignal.timeout(60000), body: JSON.stringify({
        contents: [{role: 'user', parts: [{inline_data: {mime_type: mime, data: img}}, {text: consigne}]}], generationConfig: {responseMimeType: 'application/json'}})});
      if (r.status === 404) continue;
      // 29/12/2026 (journal du 28/12 : « Affiche … : ok () » à chaque soirée) : Gemini sans crédit (HTTP 402) ou saturé (429)
      // renvoyait une erreur lue comme « correspond » : affiches données pour vérifiées sans aucune lecture. Une réponse en erreur,
      // vide ou sans verdict passe maintenant à Groq puis au contrôle gratuit (OCR), jamais à un « ok » muet.
      if (!r.ok) return repli(`Gemini HTTP ${r.status}`);
      const j = await r.json();
      const t = (j.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('');
      let v = null; try { v = JSON.parse(t || 'null'); } catch { v = null; }
      if (!v || typeof v.correspond !== 'boolean') return repli('réponse Gemini sans verdict');
      return {ok: v.correspond, raison: v.raison || '(Gemini)'};
    }
  } catch (err) { return repli(`vérification Gemini impossible (${err.message})`); }
  return repli('aucun modèle Gemini');
}
async function rendre([entree, sortie]) {
  const E = JSON.parse(readFileSync(entree, 'utf8'));
  await mkdir(sortie, {recursive: true});
  const dir = path.join(STUDIO, 'public', 'evenements', 'auto');
  await mkdir(dir, {recursive: true});
  const soirees = [];
  for (const [i, s] of E.soirees.entries()) {
    let image = s.image;
    if (/^https?:/.test(image)) {
      const f = path.join(dir, `${i}-${(s.id || 'soiree').replace(/[^a-z0-9-]/gi, '').slice(0, 40)}.jpg`);
      const res = await fetch(image, {signal: AbortSignal.timeout(20000)}).catch(() => null); // 03/12/2026 : sans délai, un serveur muet bloquait le passage
      // Contrôle du 09/12/2026 (affiche Eventbrite refusée en 403, soirée écartée sans un mot dans le journal) : la raison est écrite.
      if (!res?.ok) { console.log(`Affiche « ${s.nom || s.id || 'soirée'} » non téléchargeable (${res ? `HTTP ${res.status}` : 'pas de réponse'}${(() => { try { return ` sur ${new URL(image).hostname}`; } catch { return ''; } })()}) : soirée retirée du carrousel.`); continue; } // pas d'affiche officielle : on n'invente pas d'image
      await writeFile(f, Buffer.from(await res.arrayBuffer()));
      image = path.relative(path.join(STUDIO, 'public'), f);
    }
    if (!existsSync(path.join(STUDIO, 'public', image))) continue;
    // format d'origine de l'affiche (pour l'afficher en grand même si l'image source est petite)
    const dims = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(STUDIO, 'public', image)]).stdout?.toString().trim().split(',').map(Number);
    const ratio = dims?.length === 2 && dims[1] ? dims[0] / dims[1] : undefined;
    // Netteté : une affiche de moins de 780 px de côté est floue une fois affichée en grand (1080 px) → soirée retirée.
    if (dims?.length === 2 && Math.max(dims[0], dims[1]) < 780) { console.log(`Affiche « ${s.nom} » trop petite (${dims[0]}×${dims[1]} px), floue en grand : soirée retirée.`); continue; }
    soirees.push({...s, image, ratio, couleur: s.couleur || accent(path.join(STUDIO, 'public', image))});
  }
  for (let i = soirees.length - 1; i >= 0; i--) {
    const v = await verifierAffiche(soirees[i]);
    console.log(`Affiche « ${soirees[i].nom} » : ${v.ok ? 'ok' : 'NE CORRESPOND PAS, soirée retirée'} (${v.raison}${v.secours ? ` ; ${v.secours}` : ''})`);
    if (!v.ok) soirees.splice(i, 1);
  }
  const MINI = E.minimum ?? 3;
  if (soirees.length < MINI) { console.error(`Seulement ${soirees.length} soirée(s) avec une affiche officielle vérifiée (minimum ${MINI}) : carrousel annulé.`); process.exit(3); }
  // DA « Flash nuit » : photo de couverture et de fin tirées de la banque (decors/da), qui tourne d'une semaine à l'autre.
  const d0 = new Date(); const semaine = Math.floor(d0 / (7 * 864e5));
  const COUV = ['danse', 'foule', 'dj', 'rire', 'terrasse', 'plage', 'lasers'];
  const FIN = ['selfie', 'rooftop', 'taxi', 'baskets', 'file'];
  const dispo = (l) => l.filter((x) => existsSync(path.join(STUDIO, 'public', 'decors', 'da', `${x}.jpg`)));
  const pick = (l, k) => (l.length ? `decors/da/${l[k % l.length]}.jpg` : undefined);
  const photo = E.photo || pick(dispo(COUV), semaine);
  const photoFin = E.photoFin || pick(dispo(FIN), semaine);
  const n = soirees.length;
  const TITRES = [`${n} soirées à ne pas [rater]`, `${n} sorties qu'on [valide]`]; // neutres : la période est donnée par run.mjs (titreFlash)
  const titre = E.titreFlash || TITRES[semaine % TITRES.length];
  const sous = E.sous || (Array.isArray(E.titre) ? E.titre[1] : '') || '';
  const B = process.env.CHROME_HEADLESS_SHELL || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
  const bin = path.join(STUDIO, 'node_modules', '.bin', 'remotion');
  const fichiers = [];
  for (let k = 0; k <= soirees.length + 1; k++) {
    const props = JSON.stringify({slide: k, soirees, titre, sous, photo, photoFin, rubrique: E.rubrique, question: E.question, mise: E.mise});
    const f = path.resolve(sortie, `carrousel-${String(k).padStart(2, '0')}.jpg`);
    const r = spawnSync(bin, ['still', 'src/index.ts', E.ancien ? 'carrousel' : 'carrousel-flash', f, `--props=${props}`, '--image-format=jpeg', '--jpeg-quality=92', '--log=error', ...(existsSync(B) ? [`--browser-executable=${B}`] : [])], {cwd: STUDIO, stdio: 'inherit'});
    if (r.status !== 0) process.exit(r.status || 1);
    fichiers.push(f);
  }
  await writeFile(path.join(sortie, 'carrousel.json'), JSON.stringify({fichiers, soirees: soirees.map((s) => s.id)}, null, 1));
  console.log(`${fichiers.length} diapositives → ${sortie}`);
}
if (PRINCIPAL) await rendre(process.argv.slice(2));
