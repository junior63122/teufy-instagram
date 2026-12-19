// 19/12/2026 (contrôle des liens et du SEO) : equipe/ (fiches de l'équipe simulée, comités) et les fichiers de travail de
// media/ (légendes .txt, .json, sources/, visuels.html) étaient publiés sur teufyparty.com. On rejoue ici la commande rsync
// du workflow de mise en ligne, à blanc, sur le dépôt : ces fichiers ne partent plus, mais les pages, les images du site et
// les images et vidéos de media/ (récupérées par Instagram pour publier) partent toujours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wf = readFileSync(path.join(ROOT, '.github/workflows/teufy-pages.yml'), 'utf8');
const bloc = wf.slice(wf.indexOf('rsync -a --delete'), wf.indexOf('../_site/'));
const exclusions = [...bloc.matchAll(/--exclude='([^']+)'/g)].map((m) => m[1]);
let rsync = true;
try { execFileSync('rsync', ['--version'], { stdio: 'ignore' }); } catch { rsync = false; }

test('mise en ligne : equipe/ et les fichiers de travail de media/ sont exclus', () => {
  for (const motif of ['/equipe/', '/media/**/sources/', '/media/**.txt', '/media/**.json', '/media/**.html']) assert.ok(exclusions.includes(motif), `${motif} manquant`);
});

test('mise en ligne (rsync à blanc) : rien d\'interne, et les pages et images publiques restent', { skip: !rsync && 'rsync absent' }, () => {
  const sortie = execFileSync('rsync', ['-a', '-n', '--out-format=%n', ...exclusions.map((e) => `--exclude=${e}`), './', '/tmp/teufy-site-a-blanc/'],
    { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const publies = new Set(sortie.split('\n').filter(Boolean).map((f) => f.replace(/\/$/, '')));
  const liste = [...publies];
  assert.deepEqual(liste.filter((f) => /^equipe(\/|$)/.test(f)), [], 'equipe/ publié');
  assert.deepEqual(liste.filter((f) => /^media\/.*\.(txt|json|html)$/.test(f) || /^media\/.*\/sources(\/|$)/.test(f)), [], 'fichier de travail de media/ publié');
  for (const f of ['index.html', 'CNAME', 'robots.txt', 'sitemap.xml', '.well-known/tdmrep.json', 'a-propos/index.html']) if (existsSync(path.join(ROOT, f))) assert.ok(publies.has(f), `${f} non publié`);
  // Images et vidéos de media/ : toujours publiées (Instagram les récupère sur teufyparty.com/media/).
  const medias = execFileSync('git', ['ls-files', 'media'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => /\.(jpe?g|png|webp|mp4)$/i.test(f) && !/\/sources\//.test(f));
  assert.ok(medias.length > 0);
  assert.deepEqual(medias.filter((f) => !publies.has(f)), [], 'image ou vidéo de media/ non publiée');
  // Chaque fichier local cité par l'accueil et la page Qui sommes-nous est publié.
  const manquants = [];
  for (const page of ['index.html', 'a-propos/index.html']) {
    if (!existsSync(path.join(ROOT, page))) continue;
    const html = readFileSync(path.join(ROOT, page), 'utf8');
    for (const [, u] of html.matchAll(/(?:src|href|poster)="([^"#?]+)/g)) {
      if (/^(https?:|mailto:|tel:|data:|\/\/)/.test(u)) continue;
      let f = path.posix.normalize(path.posix.join(path.posix.dirname(page), u)).replace(/^\/+/, '');
      if (u.startsWith('/')) f = u.slice(1);
      f = f.replace(/^(\.\/)+/, '');
      if (f === '' || f === '.' || f.endsWith('/')) f = (f === '.' ? '' : f) + 'index.html';
      if (existsSync(path.join(ROOT, f)) && !publies.has(f)) manquants.push(`${page} -> ${f}`);
    }
  }
  assert.deepEqual(manquants, [], 'fichier utilisé par une page publique non publié');
});
