// Revue visuelle de TOUT le site (directeur, 08/12/2026 : « le site ne rend pas beau, on dirait une vieille web app » ;
// « ta veille doit être faite sur le site complet ! »). Les autres outils vérifient que tout MARCHE ; celui-ci regarde si
// c'est BEAU et lisible : une capture de chaque modèle de page sur téléphone et ordinateur, et des règles de design
// vérifiées automatiquement (décor par-dessus un texte, débordement, grand vide, texte coupé, pas d'affiche au premier écran,
// zones tactiles trop petites, image déformée). Les captures sont ensuite regardées à l'œil (planche contact) et envoyées au
// directeur avant toute grosse modification visuelle.
// Usage : node outils/serveur-local.cjs & puis node outils/revue-visuelle.cjs   (SITE=… pour une autre adresse)
// Sortie : out/revue-visuelle/<date>/ (captures, index.html = planche contact, rapport.json)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const B = (process.env.SITE || 'http://localhost:8765/').replace(/\/?$/, '/');
const date = new Date().toISOString().slice(0, 10);
const OUT = path.join(ROOT, 'out', 'revue-visuelle', date);
fs.mkdirSync(OUT, { recursive: true });

// Une page de chaque modèle (vraie fiche, pas une page de redirection).
const vraie = (d) => { try { return fs.readdirSync(path.join(ROOT, d)).filter((x) => { const f = path.join(ROOT, d, x, 'index.html'); return fs.existsSync(f) && !/http-equiv="refresh"|name="teufy-ancienne-fiche"/.test(fs.readFileSync(f, 'utf8').slice(0, 3000)); }); } catch { return []; } };
const premiere = (d) => { const l = vraie(d); return l.length ? [`${d}/${l[Math.floor(l.length / 2)]}/`] : []; };
const PAGES = ['', 'agenda/', 'ce-soir/', 'ce-week-end/', 'soirees-nice/', 'soirees-techno/', 'soirees-gratuites/', 'soirees-etudiantes/', ...premiere('soiree'),
  'clubs-bars/', ...premiere('clubs-bars'), 'manger-tard/', 'after/', 'restaurants/', 'activites/', 'actus/', ...premiere('actus'), 'festivals/',
  'artistes/', 'avantages/', 'bien-sortir/', 'dates/', 'noel/', 'nouvel-an/', 'occitanie/', 'france/', 'france/grand-est/', 'france/occitanie/', 'france/ile-de-france/', 'partenaires/', 'ambassadeurs/', 'bde/', 'faq/',
  'a-propos/', 'mises-a-jour/', 'mentions-legales/', 'en/', 'ar/', 'page-inexistante/']
  .filter((u, i, a) => a.indexOf(u) === i && (u === 'page-inexistante/' || u === '' || fs.existsSync(path.join(ROOT, u, 'index.html'))));
const AGENDA = /^(|agenda\/|ce-soir\/|ce-week-end\/|soirees-[a-z-]+\/|noel\/|nouvel-an\/|en\/|ar\/)$/;
const ECRANS = [['telephone', devices['iPhone 13']], ['ordinateur', { viewport: { width: 1440, height: 900 } }]];

(async () => {
  const b = await chromium.launch();
  const soucis = [], fiches = [];
  for (const [ecran, opts] of ECRANS) {
    // Veille du 28/12/2026 : sans langue, Chromium se présente en anglais (en-US) et chaque page française montrait le bandeau
    // « This page exists in English », qui repoussait le contenu (fausses alertes « aucune affiche au premier écran »). On regarde le
    // site comme le public visé : un visiteur français, à l'heure de Paris.
    const c = await b.newContext({ ...opts, locale: 'fr-FR', timezoneId: 'Europe/Paris' }); // animations gardées : la neige est désactivée en « mouvement réduit », on veut la voir comme le visiteur
    const p = await c.newPage();
    for (const u of PAGES) {
      const nom = `${ecran}-${(u || 'accueil').replace(/\/$/, '').replace(/\//g, '_')}`;
      try {
        await p.goto(B + u, { waitUntil: 'load', timeout: 45000 });
        await p.waitForTimeout(1200); // fin des animations d'apparition (contraste et position mesurés sur la page posée)
        await p.evaluate(() => document.querySelectorAll('.reveal').forEach((e) => e.classList.add('vu', 'visible', 'in')));
        // Veille du 14/12/2026 : les cartes de l'agenda apparaissent quand le visiteur les fait défiler (.liste .carte:not(.entre)
        // = opacité 0) ; sans les faire entrer, les cartes du 2e écran comptaient comme un « grand vide » (/soirees-nice/).
        // Audit du 21/12/2026 : la fusion du 14/12 avait laissé deux instructions sans accolades (erreur de syntaxe, revue impossible à lancer).
        await p.evaluate(() => { document.querySelectorAll('.liste .carte:not(.entre)').forEach((e) => e.classList.add('entre')); document.querySelectorAll('article.carte:not(.entre)').forEach((e) => e.classList.add('entre')); });
        await p.waitForTimeout(900); // animation d'entrée des cartes (0,6 s + décalage)
        await p.screenshot({ path: path.join(OUT, `${nom}.jpg`), type: 'jpeg', quality: 70 });
        const r = await p.evaluate(({ agenda }) => {
          const S = [], H = innerHeight, W = innerWidth;
          const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (e.checkVisibility && !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; if (e.closest('.vh, .sr-only, [hidden], details:not([open]) > :not(summary), #menu')) return false; return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && r.bottom > 0 && r.top < H * 3 && r.right > 0 && r.left < W; };
          const nomEl = (e) => `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} « ${(e.textContent || '').trim().slice(0, 30)} »`;
          // 1. Débordement horizontal de la page.
          if (document.documentElement.scrollWidth > W + 2) S.push(`la page déborde sur le côté (${document.documentElement.scrollWidth} px pour ${W})`);
          // 2. Décor (neige, guirlande…) DEVANT un texte : on rend le décor cliquable un instant et on regarde ce qui est au
          // centre de chaque texte du premier écran.
          const decor = [...document.querySelectorAll('.decor-saison i, .decor-saison i *, .guirlande, canvas.decor-hero')]; // flocons (ancienne couche) ou neige dessinée dans le haut de page (08/12/2026)
          const textes = [...document.querySelectorAll('h1, h2, h3, p, a, button, label, li, span')].filter((e) => vis(e) && e.getBoundingClientRect().top < H && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2));
          if (decor.length) {
            decor.forEach((d) => { d.dataset.pe = d.style.pointerEvents; d.style.pointerEvents = 'auto'; });
            let devant = 0; const ex = [];
            for (const t of textes) { const r = t.getBoundingClientRect(); for (const [x, y] of [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.top + r.height / 2], [r.right - 6, r.top + r.height / 2]]) { const e = document.elementFromPoint(x, y); if (e && decor.includes(e)) { devant++; if (ex.length < 3) ex.push(nomEl(t)); break; } } }
            decor.forEach((d) => { d.style.pointerEvents = d.dataset.pe || ''; });
            if (devant) S.push(`décor de saison par-dessus ${devant} texte(s) du premier écran : ${ex.join(' ; ')}`);
          }
          // 3. Texte coupé (titre, bouton, lien) sans points de suspension voulus.
          // Veille du 14/12/2026 : en arabe (de droite à gauche), le reflet animé des boutons (::after poussé hors du bouton) gonflait
          // scrollWidth sans couper le texte. On mesure donc aussi le texte lui-même : coupé seulement s'il dépasse la place du contenu.
          const texteDeborde = (e) => { const rg = document.createRange(); rg.selectNodeContents(e); const w = rg.getBoundingClientRect().width, cs = getComputedStyle(e); return w > e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 2; };
          const coupes = [...document.querySelectorAll('h1, h2, h3, button, .bouton, nav a')].filter((e) => vis(e) && e.getBoundingClientRect().top < H * 2 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).textOverflow !== 'ellipsis' && /hidden|clip/.test(getComputedStyle(e).overflowX) && texteDeborde(e));
          if (coupes.length) S.push(`texte coupé : ${coupes.slice(0, 3).map(nomEl).join(' ; ')}`);
          // 4. Grand vide : plus de 40 % de la hauteur d'écran sans texte, image ni champ dans les 2 premiers écrans.
          // Questions de la FAQ (<summary> des <details> fermés) comptées comme du texte (veille du 14/12/2026 : fausse alerte /faq/).
          const blocs = [...document.querySelectorAll('h1, h2, h3, p, img, svg, input, button, a, li, video, iframe, canvas, figure, summary')].filter((e) => vis(e) && !e.closest('.decor-saison, canvas.decor-hero, [aria-hidden="true"].diaporama') && !getComputedStyle(e).position.match(/fixed|sticky/))
            .map((e) => { const r = e.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; }).filter(([t]) => t < H * 2).sort((a, b) => a[0] - b[0]);
          let fin = 0, vide = 0, ou = 0; for (const [t, bas] of blocs) { if (t - fin > vide) { vide = t - fin; ou = fin; } fin = Math.max(fin, bas); }
          if (vide > H * 0.4) S.push(`grand vide de ${Math.round(vide)} px (${Math.round(vide / H * 100)} % de l'écran) à ${Math.round(ou)} px du haut`);
          // 5. Pages d'agenda : au moins une vraie affiche de soirée visible au premier écran.
          if (agenda) { const aff = [...document.querySelectorAll('img:not(.fond-flou)')].filter((i) => /\/affiches\//.test(i.currentSrc || i.src)).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 40 && r.top < H && r.bottom > 0; }); if (!aff.length) S.push('aucune affiche de soirée visible au premier écran'); }
          // 6. Zones tactiles trop petites (téléphone).
          if (W < 760) { const petits = [...document.querySelectorAll('a, button')].filter((e) => { if (!vis(e) || e.closest('p, li, .fil, nav.ariane, footer')) return false; const r = e.getBoundingClientRect(); return r.top < H && (r.height < 32 || r.width < 32); }); if (petits.length > 2) S.push(`${petits.length} boutons ou liens trop petits pour le doigt (moins de 32 px), ex. ${petits.slice(0, 2).map(nomEl).join(' ; ')}`); }
          // 7. Image déformée (étirée hors de ses proportions sans recadrage).
          const def = [...document.querySelectorAll('img')].filter((i) => { if (!vis(i) || !i.naturalWidth) return false; const r = i.getBoundingClientRect(), of = getComputedStyle(i).objectFit; if (of && of !== 'fill') return false; return Math.abs(r.width / r.height - i.naturalWidth / i.naturalHeight) / (i.naturalWidth / i.naturalHeight) > 0.08; });
          if (def.length) S.push(`${def.length} image(s) déformée(s), ex. ${def[0].currentSrc.split('/').pop()}`);
          return S;
        }, { agenda: AGENDA.test(u) });
        fiches.push({ ecran, page: u || '/', image: `${nom}.jpg`, soucis: r });
        for (const s of r) soucis.push(`${ecran} /${u} : ${s}`);
      } catch (e) { soucis.push(`${ecran} /${u} : capture impossible (${String(e.message).split('\n')[0]})`); }
    }
    await c.close();
  }
  await b.close();
  fs.writeFileSync(path.join(OUT, 'rapport.json'), JSON.stringify({ date, site: B, pages: PAGES.length, fiches, soucis }, null, 1));
  const esc = (x) => String(x).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
  fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Revue visuelle ${date}</title>
<style>body{font:14px system-ui;background:#111;color:#eee;margin:16px}h1{font-size:20px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}figure{margin:0;background:#1c1c22;border-radius:10px;padding:8px}img{width:100%;border-radius:6px}figcaption{margin-top:6px}.s{color:#ff8a6a}.ok{color:#7be08a}</style>
<h1>Revue visuelle du ${date} : ${PAGES.length} pages × 2 écrans, ${soucis.length} souci(s)</h1><div class="g">${fiches.map((f) => `<figure><a href="${f.image}"><img src="${f.image}" loading="lazy" alt=""></a><figcaption><b>${f.ecran}</b> /${esc(f.page === '/' ? '' : f.page)}${f.soucis.length ? f.soucis.map((s) => `<div class="s">• ${esc(s)}</div>`).join('') : '<div class="ok">aucun souci détecté</div>'}</figcaption></figure>`).join('')}</div>`);
  console.log(`Revue visuelle : ${PAGES.length} pages × ${ECRANS.length} écrans. Planche : ${path.relative(ROOT, OUT)}/index.html`);
  if (soucis.length) { console.log(`✗ ${soucis.length} souci(s) :`); for (const s of soucis) console.log('- ' + s); process.exitCode = 1; } else console.log('✓ Aucun souci visuel détecté (à confirmer à l\'œil sur la planche).');
})();
