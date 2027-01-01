#!/usr/bin/env node
// Images des lieux et affiches retrouvées sur Instagram (API officielle, comptes publics des lieux).
// Pour chaque lieu suivi : ses publications des 60 derniers jours et sa photo la plus aimée sont gardées
// (contenus/lieux-nuit.json → insta) ; la photo est copiée sur le site (les liens Instagram expirent) ; pour chaque soirée
// à venir chez ce lieu sans affiche, la publication qui annonce sa date est copiée comme affiche
// (contenus/affiches-instagram.json). La construction du site s'en sert ensuite (src/site.mjs → imagesManquantes).
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, renameSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { igConfig, businessDiscovery } from '../src/instagram.mjs';
import { annonceLaDate } from '../src/site.mjs';
import { codePost, codesPostsSoiree, pageEvenement, imageDePartage, nomSurLaPage, imageEvenementJsonLd, aChercher } from '../src/affiches-sources.mjs';
import { fetchHtml } from '../src/sources.mjs';
import { photoLieuRefusee, photoLieuValidee, photoValideeAGarder, emplacementPhotoGardee } from '../src/photos-lieux.mjs';
import { datesDansTexte, datesLuesContredisent, citeLaSoiree } from '../src/affiches-dates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f, d) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return d; } };
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const sansAccent = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const normLieu = (x) => sansAccent(x).replace(/\b(le|la|les|l|club|bar|the)\b/g, '').replace(/[^a-z0-9]/g, '');
const jourParis = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.parse(d) - 5 * 3600e3));
const ig = igConfig();
if (!ig) { console.log('Pas de secrets Instagram : rien à faire.'); process.exit(0); }
const now = Date.now();
async function telecharger(url, f) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) return false; const tmp = `${f}.src`; writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
    const c = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-vf', "scale='min(1080,iw)':-2", '-q:v', '3', f]); spawnSync('rm', ['-f', tmp]); return c.status === 0 && existsSync(f); } catch { return false; }
}
const webp = (f, l) => spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', `scale='min(${l},iw)':-2`, '-c:v', 'libwebp', '-quality', '80', f.replace(/\.jpg$/, `-${l}.webp`)]);

const LN = lire('contenus/lieux-nuit.json', { lieux: [], insta: {} }); LN.insta ||= {};
// Panel tour 21 : aussi les restaurants partenaires (/restaurants/) et les adresses pour manger tard (/manger-tard/) qui ont un
// compte Instagram confirmé (jamais un compte deviné) : leurs photos sont relevées, puis montrées seulement une fois validées à l'œil.
const { adressesAPhotographier } = await import('../src/photos-lieux.mjs');
const { compteVerifie } = await import('../src/organisateur-texte.mjs');
const lieux = [...(LN.lieux || []), ...(lire('contenus/lieux-manuels.json', { lieux: [] }).lieux || []),
  ...adressesAPhotographier({ partenaires: lire('contenus/partenaires-infos.json', {}), tardifs: [...(lire('contenus/nuit-tardive.json', { lieux: [] }).lieux || []), ...(lire('contenus/nuit-tardive-manuels.json', { lieux: [] }).lieux || [])], verifie: (c) => !!compteVerifie(c) })].filter((l) => l.instagram);
const soirees = [...(lire('evenements-web.json', {}).evenements || []), ...lire('evenements-manuels.json', [])].filter((e) => e.start && Date.parse(e.start) > now - 6 * 3600e3 && Date.parse(e.start) < now + 45 * 864e5);
const AI = lire('contenus/affiches-instagram.json', {});
const aVenir = (l) => soirees.filter((e) => normLieu(l.nom).length >= 3 && (normLieu(e.venue) === normLieu(l.nom) || normLieu(e.venue).startsWith(normLieu(l.nom))));
// 1. Les comptes Instagram liés aux soirées SANS image (organisateur, lieu) : leur publication qui annonce la date est
//    presque toujours l'affiche. 2. Les lieux qui ont des soirées à venir. 3. Les données les plus anciennes.
// 09/12/2026 (panel tour 9) : aussi les soirées dont l'image a été écartée à la dernière construction (contenus/soirees-sans-image.json :
// vignette Ticketmaster d'une autre soirée, image floue) ; avant, elles n'étaient jamais recherchées car elles avaient une « image ».
const SANS_SITE = lire('contenus/soirees-sans-image.json', {}).sans_image || [];
const sansImage = soirees.filter((e) => aChercher(e, SANS_SITE, (x) => jourParis(x.start)));

const comptesSoirees = new Map();
// Seulement des comptes vérifiés qui correspondent à la soirée (jamais l'affiche d'un compte deviné, 12/11/2026).
const { comptesConfirmes } = await import('../src/comptes.mjs');
for (const e of sansImage) for (const c of comptesConfirmes(e)) { const k = String(c).replace(/^@/, '').toLowerCase(); if (/^[a-z0-9._]{2,30}$/.test(k) && !comptesSoirees.has(k)) comptesSoirees.set(k, { nom: e.venue || e.name, instagram: k, soirees: [] }); comptesSoirees.get(k)?.soirees.push(e); }
const deja = (c) => LN.insta[c] && now - Date.parse(LN.insta[c].le || 0) < 20 * 3600e3; // lu il y a moins de 20 h
const ordre = [
  ...[...comptesSoirees.values()].filter((c) => !deja(c.instagram)),
  ...[...new Map(lieux.map((l) => [l.instagram.toLowerCase(), l])).values()].filter((l) => !comptesSoirees.has(l.instagram.toLowerCase()))
    .sort((a, b) => (aVenir(b).length > 0) - (aVenir(a).length > 0) || Date.parse(LN.insta[a.instagram]?.le || 0) - Date.parse(LN.insta[b.instagram]?.le || 0)),
].slice(0, Number(process.env.MAX_IMAGES || 60));
mkdirSync(path.join(ROOT, 'site', 'lieux'), { recursive: true }); mkdirSync(path.join(ROOT, 'site', 'affiches'), { recursive: true });
let nPhotos = 0, nAffiches = 0, nLus = 0;
for (const l of ordre) {
  let bd;
  try { bd = await businessDiscovery(l.instagram, ig); nLus++; }
  catch (err) { if (/rate|limit|\(#4\)|\(#32\)|\(#17\)/i.test(err.message)) { console.log(`Limite Instagram atteinte après ${nLus} lieu(x).`); break; } LN.insta[l.instagram] = { ...(LN.insta[l.instagram] || {}), le: new Date().toISOString(), absent: true }; continue; }
  const medias = (bd?.media?.data || []).filter((m) => m.media_url && m.media_type !== 'VIDEO');
  // 09/12/2026 (directeur : « trouve des solutions pour augmenter le nombre ») : les reels comptent aussi, par leur image de
  // couverture (thumbnail_url, souvent l'affiche) ; le lien de la publication est gardé pour retrouver une soirée annoncée par
  // un post précis (soirée dont la source est ce post).
  const visuels = (bd?.media?.data || []).map((m) => ({ ...m, img: m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url })).filter((m) => m.img);
  const posts = visuels.filter((m) => now - Date.parse(m.timestamp) < 60 * 864e5).map((m) => ({ u: m.img, c: String(m.caption || '').slice(0, 400), t: m.timestamp, ...(m.permalink ? { p: m.permalink } : {}), ...(m.media_type === 'VIDEO' ? { v: 1 } : {}) }));
  for (const e of sansImage.filter((x) => codesPostsSoiree(x).length)) {
    const m = visuels.find((x) => codesPostsSoiree(e).includes(codePost(x.permalink)));
    const cle = `${normLieu(e.venue)}|${jourParis(e.start)}`;
    if (!m || (AI[cle] && existsSync(path.join(ROOT, AI[cle].fichier)))) continue;
    const f = path.join(ROOT, 'site', 'affiches', `${h(m.img.split('?')[0])}.jpg`);
    if (existsSync(f) || await telecharger(m.img, f)) { for (const w of [480, 800, 1080]) webp(f, w); AI[cle] = { fichier: path.relative(ROOT, f), source: `@${l.instagram}`, soiree: e.name, post: m.permalink, le: new Date().toISOString() }; nAffiches++; }
  }
  // Photo du lieu : jamais une affiche de soirée (12/11/2026 : l'affiche « Stanislas, 22 mai 2027 » servait de photo du
  // Frigo 16 sur d'autres soirées). Les publications qui annoncent une date ou des billets sont écartées.
  const ANNONCE = /(\b\d{1,2}\s*[./]\s*\d{1,2}\b|\b\d{1,2}(er)?\s+(janv|f[eé]v|mars|avr|mai|juin|juil|ao[uû]t|sept|oct|nov|d[eé]c)|billet|ticket|pr[eé]vente|line.?up|shotgun|r[eé]serv|guest|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|ce soir|tonight|this (friday|saturday)|save the date|€)/i;
  // 09/12/2026 (panel tour 8) : jamais une photo refusée à la main (contenus/photos-lieux-refusees.json : calendrier « 22 »,
  // photo racoleuse, plat de raviolis), reconnue par son adresse d'origine avant le téléchargement, par son empreinte après.
  const photosLieu = [...medias].filter((m) => !ANNONCE.test(m.caption || '') && !photoLieuRefusee('', { source: m.media_url }) && !photoLieuRefusee('', { source: m.permalink })).sort((a, b) => (b.like_count || 0) - (a.like_count || 0));
  const f = path.join(ROOT, 'site', 'lieux', `${l.instagram.replace(/[^a-z0-9._-]/g, '')}-couv.jpg`);
  const emplacement = (n) => (n ? f.replace(/-couv\.jpg$/, `-couv${n + 1}.jpg`) : f);
  // Variantes d'un emplacement : la -1200.webp (faite par la construction du site, jamais refaite si elle existe) est retirée à chaque
  // nouvelle image, sinon l'ancienne photo, peut-être refusée, restait dans les tailles proposées au navigateur (01/01/2027).
  const variantes = (g) => [g.replace(/\.jpg$/, '-480.webp'), g.replace(/\.jpg$/, '-800.webp'), g.replace(/\.jpg$/, '-1200.webp')];
  // 01/01/2027 (Magnolia Café) : la photo validée actuelle du compte est mise de côté avant le relevé ; remise si aucune nouvelle photo
  // validée ne la remplace (src/photos-lieux.mjs, emplacementPhotoGardee). Jamais une photo refusée (photoLieuValidee l'exclut).
  const validee = photoValideeAGarder(l.instagram);
  const sauvee = validee ? path.join(ROOT, 'site', 'lieux', `${l.instagram.replace(/[^a-z0-9._-]/g, '')}-validee.tmp.jpg`) : '';
  const infoValidee = validee ? (LN.insta[l.instagram]?.couvs || []).find((x) => x?.fichier === validee) || {} : {};
  if (sauvee) copyFileSync(path.join(ROOT, validee), sauvee);
  // Jusqu'à 3 vraies photos du lieu (couv, couv2, couv3), pour ne pas montrer la même image sur toutes ses soirées.
  const gardees = []; let echecs = 0;
  for (const m of photosLieu) {
    if (gardees.length >= 3) break;
    const g = emplacement(gardees.length);
    if (!(await telecharger(m.media_url, g))) { echecs++; continue; }
    spawnSync('rm', ['-f', ...variantes(g)]);
    if (photoLieuRefusee(g)) { spawnSync('rm', ['-f', g]); continue; }
    webp(g, 480); webp(g, 800); gardees.push({ fichier: path.relative(ROOT, g), u: m.media_url, lien: m.permalink || '' });
  }
  if (sauvee) {
    const i = emplacementPhotoGardee(gardees, { valide: (x) => photoLieuValidee(x) });
    if (i >= 0 && photoLieuValidee(sauvee)) {
      const g = emplacement(i); renameSync(sauvee, g); spawnSync('rm', ['-f', ...variantes(g)]); webp(g, 480); webp(g, 800);
      gardees.splice(i, gardees.length - i, { fichier: path.relative(ROOT, g), u: infoValidee.u || '', lien: infoValidee.lien || '', gardee: true });
      console.log(`@${l.instagram} : photo validée gardée (aucune nouvelle photo validée).`);
    }
    spawnSync('rm', ['-f', sauvee]);
  }
  // Fichiers d'un relevé précédent qui n'ont plus de photo correspondante : retirés (sinon l'ancienne image, peut-être
  // refusée, resterait) ; pas après un téléchargement raté (on garde alors les anciennes, relues par le site).
  if (!echecs) for (let n = gardees.length; n < 3; n++) { const g = emplacement(n); spawnSync('rm', ['-f', g, ...variantes(g)]); }
  if (gardees.length) nPhotos++;
  const couv = gardees[0];
  LN.insta[l.instagram] = { ...(LN.insta[l.instagram] || {}), le: new Date().toISOString(), absent: false, abonnes: bd?.followers_count ?? null, photo: bd?.profile_picture_url || LN.insta[l.instagram]?.photo || '', posts, couv: couv ? { u: couv.u, lien: couv.lien } : null, couvs: gardees };
  for (const e of [...new Set([...aVenir(l), ...(l.soirees || [])])].filter((x) => x && typeof x === 'object' && x.start && !isNaN(Date.parse(x.start)))) {
    if (e.image) continue; // la soirée a déjà son affiche officielle
    const cle = `${normLieu(e.venue)}|${jourParis(e.start)}`;
    if (AI[cle] && existsSync(path.join(ROOT, AI[cle].fichier))) continue;
    const jour = jourParis(e.start), lendemain = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(new Date(Date.parse(`${jour}T12:00:00Z`) + 864e5));
    // Panel tour 15 (lot données) : une publication qui n'annonce que le LENDEMAIN doit nommer la soirée (la case « One Night of
    // Queen, 8 janvier » du calendrier de l'Avent du Zénith était prise pour RFM Party 80, le 7) ; jamais une autre date annoncée seule.
    const p = posts.filter((x) => Date.parse(x.t) <= Date.parse(e.start) && (annonceLaDate(x.c, jour) || (annonceLaDate(x.c, lendemain) && citeLaSoiree(x.c, e))) && !datesLuesContredisent(datesDansTexte(x.c), e.start)).sort((a, b) => Date.parse(b.t) - Date.parse(a.t))[0];
    if (!p) continue;
    const f = path.join(ROOT, 'site', 'affiches', `${h(p.u.split('?')[0])}.jpg`);
    if (existsSync(f) || await telecharger(p.u, f)) { for (const w of [480, 800, 1080]) webp(f, w); AI[cle] = { fichier: path.relative(ROOT, f), source: `@${l.instagram}`, soiree: e.name, legende: p.c.slice(0, 300), le: new Date().toISOString() }; nAffiches++; }
  }
}
// 09/12/2026 : soirée toujours sans affiche, mais avec sa propre page officielle lisible (site du club, office de tourisme,
// page de l'événement) : l'image de partage de cette page (og:image), si la page nomme bien la soirée. Les billetteries qui
// refusent les robots (Shotgun, Ticketmaster) ne sont pas lues : on ne contourne jamais une protection.
let nPages = 0;
for (const e of sansImage.filter((x) => pageEvenement(x.url)).slice(0, Number(process.env.MAX_PAGES_AFFICHES || 15))) {
  const cle = `${normLieu(e.venue)}|${jourParis(e.start)}`;
  if (AI[cle] && existsSync(path.join(ROOT, AI[cle].fichier))) continue;
  let html = '';
  try { html = await fetchHtml(e.url, 1); } catch { continue; }
  const img = nomSurLaPage(html, e.name) ? imageDePartage(html, e.url) || imageEvenementJsonLd(html, e.name, e.url) : '';
  if (!img) continue;
  const f = path.join(ROOT, 'site', 'affiches', `${h(img.split('?')[0])}.jpg`);
  if (existsSync(f) || await telecharger(img, f)) { for (const w of [480, 800, 1080]) webp(f, w); AI[cle] = { fichier: path.relative(ROOT, f), source: new URL(e.url).hostname.replace(/^www\./, ''), soiree: e.name, page: e.url, le: new Date().toISOString() }; nAffiches++; nPages++; }
}
if (nPages) console.log(`Affiches tirées des pages officielles des soirées : ${nPages}.`);
writeFileSync(path.join(ROOT, 'contenus', 'lieux-nuit.json'), JSON.stringify(LN, null, 1) + '\n');
writeFileSync(path.join(ROOT, 'contenus', 'affiches-instagram.json'), JSON.stringify(AI, null, 1) + '\n');
console.log(`Images des lieux : ${nLus} compte(s) lu(s), ${nPhotos} photo(s) de lieu, ${nAffiches} affiche(s) retrouvée(s).`);
