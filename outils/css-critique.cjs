// Repère les règles CSS du 1er écran (panel tour 26) et les écrit dans site/css-critique.json (clés, pas le texte).
// Usage : site construit et servi (PORT=8796 node outils/serveur-local.cjs), puis
//   PORT=8796 node outils/css-critique.cjs
// À relancer après l'ajout de règles au sélecteur NOUVEAU qui servent en haut d'une page (une règle modifiée n'a pas besoin
// de l'outil : la construction reprend son texte actuel). Le test tests/panel26-pages.test.mjs vérifie la taille et les
// règles de base.
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const R = path.resolve(__dirname, '..'), PORT = Number(process.env.PORT) || 8765;
const PREMIER_ECRAN = 1.25; // hauteurs d'écran prises en compte (le 1er écran et un peu plus, pour un défilement rapide)

(async () => {
  const { decouperCss, cleRegle, selecteurTestable, groupeCritique, cssCritique } = await import(path.join(R, 'src', 'css-critique.mjs'));
  const css = fs.readFileSync(path.join(R, 'site', 'style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
  // [clé, sélecteur testable, la règle cache-t-elle quelque chose ?] (une clé peut revenir : la règle « cache » l'emporte)
  const M = new Map();
  for (const n of decouperCss(css).filter((x) => x.type === 'regle')) { const c = cleRegle(n), cache = /display:none|visibility:hidden/.test(n.texte); M.set(c, [c, selecteurTestable(n.sel), cache || !!M.get(c)?.[2]]); }
  const regles = [...M.values()];
  // Modèles de page : accueil et pages d'agenda, fiches (avec et sans affiche, passée), lieux, pages pros, langues (dont l'arabe).
  const lire = (d) => { try { return fs.readdirSync(path.join(R, d)).filter((x) => fs.existsSync(path.join(R, d, x, 'index.html'))); } catch { return []; } };
  const fiches = lire('soiree'), lieux = lire('clubs-bars'), artistes = lire('artistes'), actus = lire('actus');
  const avecAffiche = fiches.find((f) => /class="fiche-affiche"[^>]*>\s*<img/.test(fs.readFileSync(path.join(R, 'soiree', f, 'index.html'), 'utf8')));
  const sansAffiche = fiches.find((f) => /vignette-typo/.test(fs.readFileSync(path.join(R, 'soiree', f, 'index.html'), 'utf8').slice(0, 200000)) && f !== avecAffiche);
  // En plus de l'échantillon régulier : pour chaque classe présente dans les fiches et les lieux, la page où elle arrive le plus haut
  // (bloc « Ta nuit complète », programme du lieu… n'existent que sur une partie des pages, plus ou moins haut selon le texte).
  const couvrir = (d, liste) => { const haut = new Map();
    for (const f of liste) { const h = fs.readFileSync(path.join(R, d, f, 'index.html'), 'utf8'), m = h.indexOf('<main');
      for (const x of h.slice(m).matchAll(/class="([^"]*)"/g)) for (const c of x[1].split(/\s+/)) if (c && !(haut.get(c)?.[1] <= x.index)) haut.set(c, [f, x.index]); }
    return [...new Set([...haut.values()].map(([f]) => `${d}/${f}/`))]; };
  const pages = [...couvrir('soiree', fiches), ...couvrir('clubs-bars', lieux), '', 'agenda/', 'ce-soir/', 'ce-week-end/', 'en/ce-week-end/', 'clubs-bars/', 'soirees-nice/', 'soirees-techno/', 'after/', 'noel/', 'nouvel-an/', 'soirees-gratuites/',
    'restaurants/', 'manger-tard/', 'festivals/', 'partenaires/', 'a-propos/', 'faq/', 'actus/', 'avantages/', 'dates/', 'activites/', 'france/', 'occitanie/',
    avecAffiche && `soiree/${avecAffiche}/`, sansAffiche && `soiree/${sansAffiche}/`,
    // Une fiche sur cinq (avec ou sans affiche, programme du lieu, photo du lieu, soirée passée…) et un lieu sur quinze.
    ...fiches.filter((_, i) => i % 5 === 0).map((f) => `soiree/${f}/`), ...lieux.filter((_, i) => i % 15 === 0).map((f) => `clubs-bars/${f}/`), artistes[0] && `artistes/${artistes[0]}/`, actus[0] && `actus/${actus[0]}/`,
    'en/', 'ar/', 'ar/ce-soir/', 'en/clubs-bars/', avecAffiche && `en/soiree/${avecAffiche}/`].filter((u, i, t) => u && t.indexOf(u) === i);
  const b = await chromium.launch(), gardees = new Set(), parPage = {}, parGroupe = {};
  for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: 'block', locale: 'fr-FR' });
    for (const u of pages) {
      const p = await ctx.newPage();
      try {
        await p.goto(`http://localhost:${PORT}/${u}`, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(700);
        const k = await p.evaluate(({ regles, f }) => {
          const lim = innerHeight * f, ok = [];
          // Un élément compte s'il est dans le 1er écran ; un élément caché (taille nulle) compte seulement pour une règle qui cache
          // (sinon il apparaîtrait avant la feuille complète) et si son plus proche parent visible est dans le 1er écran.
          const haut = (e) => { let x = e; while (x && x !== document.documentElement) { const r = x.getBoundingClientRect(); if (r.width || r.height) return r.top; x = x.parentElement; } return 0; };
          for (const [cle, sel, cache] of regles) {
            let l; try { l = document.querySelectorAll(sel); } catch { ok.push(cle); continue; } // sélecteur non testable : gardé
            for (const e of l) { const r = e.getBoundingClientRect();
              // Grille d'affiches tassée par app.js d'après la hauteur de TOUTES ses cartes : si la grille commence dans le 1er écran,
              // toutes ses cartes comptent (sinon le plan change à l'arrivée de la feuille complète et les affiches du haut bougent).
              const g = e.closest('main .grille'), gt = g ? g.getBoundingClientRect().top : Infinity;
              if (r.width || r.height) { if (Math.min(r.top, gt) < lim) { ok.push(cle); break; } continue; }
              // Taille nulle mais affiché (display:contents, élément vide qui porte un ::before…) : compte comme visible.
              const d = getComputedStyle(e).display, affiche = d === 'contents' || (d !== 'none' && (!e.checkVisibility || e.checkVisibility()));
              if ((affiche || cache) && Math.min(haut(e), gt) < lim) { ok.push(cle); break; } }
          }
          return ok;
        }, { regles, f: PREMIER_ECRAN });
        k.forEach((x) => gardees.add(x)); (parPage[u || '/'] ||= new Set()); k.forEach((x) => parPage[u || '/'].add(x)); (parGroupe[groupeCritique(u)] ||= new Set()); k.forEach((x) => parGroupe[groupeCritique(u)].add(x));
      } catch (e) { console.log(`${w} ${u} : ${e.message}`); }
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
  // Par modèle de page (accueil, agenda, fiche, lieux, autres) : chaque page ne porte que les règles de son modèle.
  const ordre = regles.map(([c]) => c), cles = ordre.filter((c) => gardees.has(c));
  const groupes = Object.fromEntries(Object.entries(parGroupe).sort().map(([g, k]) => [g, ordre.filter((c) => k.has(c))]));
  fs.writeFileSync(path.join(R, 'site', 'css-critique.json'), `${JSON.stringify({ note: 'Règles du 1er écran par modèle de page (outils/css-critique.cjs)', le: new Date().toISOString().slice(0, 10), groupes }, null, 1)}\n`);
  for (const [g, k] of Object.entries(groupes)) console.log(g, k.length, 'règles', cssCritique(css, k).length, 'octets');
  if (process.env.DETAIL) for (const [u, k] of Object.entries(parPage)) console.log(u, cssCritique(css, [...k]).length);
  console.log(`${cles.length} règles sur ${regles.length}, ${cssCritique(css, cles).length} octets (feuille : ${css.length}) ; ${pages.length} pages`);
})();
