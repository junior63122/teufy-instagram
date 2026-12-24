// Signale à IndexNow (Bing, Yandex, Seznam, Naver… ; Bing alimente aussi la recherche de ChatGPT) les pages du site qui ont
// vraiment changé depuis le dernier envoi (src/indexnow.mjs), en lots de 100 et au plus 500 par passage. Lancé après la publication
// du site (workflow). Clé publique : config.site.indexnow_cle. État : contenus/indexnow-etat.json (empreinte de chaque page envoyée).
// Bing, 24/12/2026 : « Avoid IndexNow Batch Mode » (avant : les 3 300 pages du sitemap en un seul lot à chaque publication).
// Option --essai : calcule et affiche ce qui partirait, sans rien envoyer ni écrire.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { empreinte, urlsAEnvoyer, nouvelEtat, lots, fichierDeUrl } from '../src/indexnow.mjs';
const racine = new URL('../', import.meta.url);
const essai = process.argv.includes('--essai');
const config = JSON.parse(readFileSync(new URL('config.json', racine), 'utf8'));
const cle = config.site?.indexnow_cle;
if (!cle) { console.log('IndexNow : pas de clé, rien envoyé.'); process.exit(0); }
const urls = [...readFileSync(new URL('sitemap.xml', racine), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urls.length) { console.log('IndexNow : sitemap vide, rien envoyé.'); process.exit(0); }
const host = new URL(urls[0]).host;
const empreintes = {};
for (const u of urls) { const f = new URL(fichierDeUrl(u), racine); if (existsSync(f)) empreintes[u] = empreinte(readFileSync(f, 'utf8')); }
const fichierEtat = new URL('contenus/indexnow-etat.json', racine);
const premier = !existsSync(fichierEtat);
const ancien = premier ? {} : (JSON.parse(readFileSync(fichierEtat, 'utf8')).pages || {});
if (premier) { // premier passage : état enregistré sans rien envoyer (jamais tout le site d'un coup)
  if (!essai) writeFileSync(fichierEtat, `${JSON.stringify({ maj: new Date().toISOString(), pages: empreintes }, null, 1)}\n`);
  console.log(`IndexNow : premier passage, ${Object.keys(empreintes).length} page(s) enregistrée(s), rien envoyé.`); process.exit(0);
}
const a = urlsAEnvoyer({ urls, empreintes, ancien });
console.log(`IndexNow : ${a.length} page(s) changée(s), nouvelle(s) ou retirée(s) sur ${urls.length}.`);
if (essai) { console.log(a.slice(0, 20).join('\n')); process.exit(0); }
const envoyees = [];
for (const lot of lots(a)) {
  const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: cle, keyLocation: `https://${host}/${cle}.txt`, urlList: lot }) }).catch((e) => ({ status: e.message }));
  const ok = r.status === 200 || r.status === 202;
  console.log(`IndexNow : lot de ${lot.length} page(s) → réponse ${r.status}${ok ? ' (acceptées)' : ''}`);
  if (!ok) break; // refus (429, 403…) : on s'arrête, le reste repartira au passage suivant
  envoyees.push(...lot);
  await new Promise((res) => setTimeout(res, 2000)); // pas de rafale
}
writeFileSync(fichierEtat, `${JSON.stringify({ maj: new Date().toISOString(), pages: nouvelEtat({ urls, empreintes, ancien, envoyees }) }, null, 1)}\n`);
