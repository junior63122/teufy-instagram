const { chromium } = require('playwright');
// Scénarios rejoués à chaque contrôle (défauts trouvés par les testeurs du 23/11/2026, un par ligne ; tout « KO » = échec).
// Usage : node outils/serveur-local.cjs & puis node outils/tester-scenarios.cjs  (BASE=http://localhost:8765/ par défaut)
const B = process.env.BASE || 'http://localhost:8765/';
(async () => {
  const b = await chromium.launch(); const out = [];
  const ok = (n, v, d = '') => out.push(`${v ? 'OK ' : 'KO '} ${n}${d ? ' — ' + d : ''}`);
  // 1. Près de moi depuis Nice : aucune soirée du Var placée à Nice
  { const c = await b.newContext({ geolocation: { latitude: 43.7009, longitude: 7.2683 }, permissions: ['geolocation'], viewport: { width: 1440, height: 900 } }); const p = await c.newPage();
    await p.goto(B, { waitUntil: 'networkidle' });
    const r = await p.evaluate(() => [...document.querySelectorAll('.carte[data-ville="var"]')].filter((x) => x.dataset.lat).map((x) => Math.round(Math.hypot((+x.dataset.lat - 43.7009) * 111, (+x.dataset.lng - 7.2683) * 80))));
    ok('Var : plus aucune soirée placée à Nice (Saint-Raphaël est à 48 km)', r.every((km) => km > 30), `distances ${[...new Set(r)].slice(0, 8).join(', ')} km`); await c.close(); }
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const visibles = () => p.evaluate(() => [...document.querySelectorAll('.liste .carte')].filter((c) => c.offsetParent).length);
  await p.goto(B, { waitUntil: 'networkidle' });
  await p.locator('.filtres .recherche input, .hero-recherche input').first().fill('%'); await p.waitForTimeout(800);
  ok('Recherche « % » ne montre plus tout', (await visibles()) === 0, String(await visibles()));
  await p.goto(B + 'en/', { waitUntil: 'networkidle' }); await p.locator('.filtres .recherche input, .hero-recherche input').first().fill('this weekend techno'); await p.waitForTimeout(900);
  ok('EN « this weekend techno » comprend', (await visibles()) > 1, `${await visibles()} résultats`);
  // 02/12/2026 (contrôle terrain) : « nisse » (2 fautes) donnait 0 résultat ; la ville la plus proche est maintenant comprise.
  await p.goto(B, { waitUntil: 'networkidle' }); await p.locator('.filtres .recherche input, .hero-recherche input').first().fill('nisse'); await p.waitForTimeout(900);
  { const n = await visibles(); const nice = await p.evaluate(() => [...document.querySelectorAll('.liste .carte')].filter((c) => c.offsetParent).every((c) => /nice/i.test(c.dataset.ville || c.dataset.villeNom || c.dataset.q || '')));
    ok('Recherche « nisse » comprise comme Nice', n > 0 && nice, `${n} résultats, tous à Nice : ${nice}`); }
  ok('Bouton « Clear all » visible avec une recherche', await p.evaluate(() => !document.querySelector('.reinit-filtres').hidden));
  await p.click('.reinit-filtres'); await p.waitForTimeout(400);
  ok('Tout effacer remet tout', await p.evaluate(() => document.querySelector('.reinit-filtres').hidden && !document.querySelector('.filtres .recherche input, .hero-recherche input').value));
  await p.goto(B, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.querySelector('details[data-bloc="ville"]').setAttribute('open', ''));
  await p.click('details[data-bloc="ville"] button[data-v="nice"]'); await p.waitForTimeout(300);
  const avant = await visibles();
  const lien = await p.evaluate(() => [...document.querySelectorAll('.liste .carte')].find((c) => c.offsetParent)?.querySelector('a[href*="soiree/"]')?.href);
  await p.goto(lien, { waitUntil: 'networkidle' }); await p.goBack({ waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  ok('Filtre Nice gardé après retour', avant === (await visibles()), `${avant} → ${await visibles()}`);
  const z = await p.evaluate(() => [...document.querySelectorAll('.carte')].map((c) => [c.dataset.ville, c.textContent]).filter(([, t]) => /juan-les|mandelieu|la garde|farl[eè]de|saint-laurent-du-var/i.test(t)).map(([v, t]) => `${v}:${(t.match(/juan-les[- ]pins|mandelieu|la garde|farl[eè]de|saint-laurent-du-var/i) || [''])[0]}`));
  ok('Zones des villes', z.every((x) => /^(antibes:juan|cannes:mandelieu|var:(la garde|farl)|nice:saint-laurent)/i.test(x)), [...new Set(z)].join(' | '));
  const t = await (await b.newContext({ viewport: { width: 768, height: 1024 } })).newPage(); await t.goto(B, { waitUntil: 'networkidle' });
  const hors = [];
  for (const d of await t.$$('details.filtre')) {
    await d.evaluate((x) => { x.open = true; }); await t.waitForTimeout(150);
    const r = await d.evaluate((x) => { const g = x.querySelector(':scope>.groupe').getBoundingClientRect(); return [Math.round(g.left), Math.round(g.right)]; });
    if (r[0] < 0 || r[1] > 768) hors.push(r.join('→'));
    await d.evaluate((x) => { x.open = false; });
  }
  ok('Menus déroulants dans l\'écran à 768', !hors.length, hors.join(' '));
  const q = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await q.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  await q.goto(B + 'clubs-bars/', { waitUntil: 'networkidle' });
  for (let i = 0; i < 25; i++) { await q.mouse.wheel(0, 600); await q.waitForTimeout(120); }
  const cls = await q.evaluate(() => window.__cls); ok('CLS au défilement /clubs-bars/ < 0,1', cls < 0.1, cls.toFixed(3));
  await p.goto(B, { waitUntil: 'networkidle' });
  const mauvais = await p.evaluate(() => [...document.querySelectorAll('a.bouton')].filter((a) => /google\.|instagram\.com/.test(a.href) && /^(Billets|Tickets)$/i.test(a.textContent.trim())).length);
  ok('Aucun bouton « Billets » vers Google ou Instagram (accueil)', mauvais === 0, String(mauvais));
  // 26/11/2026 (directeur) : l'accueil disait 10 soirées ce soir, la page Ce soir 1 (ville gardée d'une visite précédente).
  { const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); await c.addInitScript(() => { try { localStorage.setItem('teufy-jc', JSON.stringify({ r: '', v: 'cannes' })); } catch {} });
    const x = await c.newPage(); await x.goto(B, { waitUntil: 'networkidle' });
    const nAcc = await x.evaluate(() => [...document.querySelectorAll('#ce-soir .carte')].filter((k) => !k.hidden).length);
    await x.goto(B + 'ce-soir/', { waitUntil: 'networkidle' }); await x.waitForTimeout(300);
    const nPage = await x.evaluate(() => [...document.querySelectorAll('.ce-soir-liste .carte')].filter((k) => !k.hidden && !k.classList.contains('hors-ville')).length);
    ok('Ce soir : même nombre de soirées sur l\'accueil et sur la page Ce soir (ancienne ville choisie ignorée)', nAcc === nPage, `${nAcc} / ${nPage}`); await c.close(); }
  // 27/11/2026 (audit d'accessibilité) : la feuille des filtres sur téléphone a un nom, garde le focus et se ferme avec Échap.
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const x = await c.newPage(); await x.goto(B, { waitUntil: 'networkidle' });
    await x.evaluate(() => { const f = document.querySelector('.flottant'); if (f) { f.hidden = false; f.querySelector('button').click(); } }); await x.waitForTimeout(400);
    const nom = await x.evaluate(() => document.querySelector('.feuille-filtres')?.getAttribute('aria-label') || '');
    let dehors = 0; for (let i = 0; i < 40; i++) { await x.keyboard.press('Tab'); if (!(await x.evaluate(() => !!document.activeElement.closest('.feuille-filtres')))) dehors++; }
    await x.keyboard.press('Escape'); await x.waitForTimeout(300);
    const ferme = await x.evaluate(() => !document.querySelector('.feuille-filtres') && document.activeElement !== document.body);
    ok('Feuille des filtres (téléphone) : nommée, Tab reste dedans, Échap ferme et rend le focus', !!nom && dehors === 0 && ferme, `nom « ${nom} », ${dehors} Tab dehors, fermée ${ferme}`); await c.close(); }
  // 28/11/2026 (contrôle terrain) : à 2 h du matin, la pastille « Ce soir » = soirées encore en cours sur la page Ce soir.
  { const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); const x = await c.newPage();
    const nuit = new Date(); nuit.setUTCHours(1, 0, 0, 0); if (nuit < new Date()) nuit.setUTCDate(nuit.getUTCDate() + 1);
    await x.clock.install({ time: nuit }); await x.goto(B + 'ce-soir/', { waitUntil: 'networkidle' }); await x.waitForTimeout(300);
    const r = await x.evaluate(() => ({ p: +(document.querySelector('.nav a[href$="ce-soir/"] .nb-notif')?.textContent || 0), n: [...document.querySelectorAll('.ce-soir-liste .carte')].filter((k) => !k.hidden).length }));
    ok('Pastille « Ce soir » à 2 h = soirées encore visibles sur la page', r.p === r.n, `${r.p} / ${r.n}`); await c.close(); }
  // 03/12/2026 (contrôle terrain) : fil d'Ariane des actus avec le titre ; aucun emoji dans le menu (temps forts).
  { const x = await b.newPage(); await x.goto(B + 'actus/', { waitUntil: 'networkidle' });
    const lien = await x.evaluate(() => document.querySelector('a[href*="actus/"][href$="/"]:not([href$="actus/"])')?.getAttribute('href'));
    if (lien) { await x.goto(new URL(lien, B + 'actus/').href, { waitUntil: 'networkidle' });
      const r = await x.evaluate(() => ({ ariane: document.querySelector('.ariane')?.textContent || '', h1: document.querySelector('h1')?.textContent.trim() || '' }));
      ok('Fil d\'Ariane des actus : titre de l\'actu présent', r.h1 && r.ariane.includes(r.h1.slice(0, 20)), r.ariane.slice(0, 120)); }
    await x.goto(B, { waitUntil: 'networkidle' });
    const emo = await x.evaluate(() => /\p{Extended_Pictographic}/u.test([...document.querySelectorAll('nav, .menu-complet, .bandeau-saison, footer')].map((n) => n.textContent).join(' ')));
    ok('Menu, bandeau et pied de page sans emoji', !emo, String(emo)); await x.close(); }
  // 09/12/2026 (contrôle terrain, navigation et visuel).
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const x = await c.newPage(); await x.goto(B, { waitUntil: 'networkidle' });
    const ids = await x.evaluate(() => [...new Set([...document.querySelectorAll('.liste .carte[data-id]')].map((k) => k.dataset.id))].slice(0, 3));
    // Liste partagée ouverte dans un onglet où l'accueil a déjà été vu (filtres mémorisés) : seules les soirées de la liste.
    await x.goto(`${B}?liste=${ids.join(',')}`, { waitUntil: 'networkidle' }); await x.waitForTimeout(400);
    const vis = await x.evaluate(() => [...document.querySelectorAll('.liste .carte')].filter((k) => k.offsetParent).map((k) => k.dataset.id));
    ok('Liste partagée après l\'accueil dans le même onglet : seulement ses soirées', vis.length === ids.length && vis.every((v) => ids.includes(v)), `${vis.length} cartes pour ${ids.length}`);
    await x.click('.liste-partagee button'); await x.waitForTimeout(300);
    const nb = await x.evaluate(() => [...document.querySelectorAll('.nb-fav:not(.nb-soir):not(.nb-actus)')].map((e) => [e.hidden, e.textContent]));
    ok('« Tout ajouter à mes favoris » met à jour le compteur de l\'en-tête', nb.length > 0 && nb.every(([h, t]) => !h && +t === ids.length), JSON.stringify(nb));
    // Exemple du champ de recherche entier sur téléphone.
    await x.goto(B, { waitUntil: 'networkidle' });
    const coupe = await x.evaluate(() => [...document.querySelectorAll('.recherche input')].filter((i) => i.offsetParent).map((i) => { const s = getComputedStyle(i), cv = document.createElement('canvas').getContext('2d'); cv.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return cv.measureText(i.placeholder).width - (i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)); }).filter((d) => d > 0));
    ok('Exemple du champ de recherche entier sur téléphone', coupe.length === 0, coupe.map((d) => `${Math.round(d)} px de trop`).join(', '));
    await c.close(); }
  { const x = await b.newPage(); await x.goto(B + '?q=techno', { waitUntil: 'networkidle' });
    await x.evaluate(() => { const d = document.querySelector('details.langues'); if (d) d.open = true; }); await x.click('details.langues a[hreflang="it"]'); await x.waitForLoadState('networkidle');
    ok('Changer de langue garde la recherche (?q=)', /\/it\/\?q=techno/.test(x.url()), x.url());
    for (const l of ['en', 'zh', 'ar']) { await x.goto(`${B}${l}/page-qui-nexiste-pas/`, { waitUntil: 'networkidle' });
      const t = await x.title(); ok(`404 en ${l} : titre de l'onglet traduit`, !/introuvable/i.test(t), t); }
    await x.goto(B + 'zh/', { waitUntil: 'networkidle' });
    ok('Menu zh : aria-label traduit', await x.evaluate(() => document.querySelector('nav.nav')?.getAttribute('aria-label') !== 'Menu'));
    await x.goto(B + 'ar/', { waitUntil: 'networkidle' });
    ok('Menu ar : « Occitanie » transcrit', await x.evaluate(() => ![...document.querySelectorAll('nav a[href$="occitanie/"]')].some((a) => /Occitanie/.test(a.textContent))));
    // Page Noël : le même nombre de soirées dans toutes les langues.
    const n = {}; for (const l of ['', 'en/', 'it/', 'es/', 'zh/', 'ar/']) { const r = await x.goto(`${B}${l}noel/`, { waitUntil: 'domcontentloaded' }); n[l || 'fr'] = r.status() === 200 ? await x.evaluate(() => document.querySelectorAll('.carte[data-id]').length) : -1; }
    ok('Page Noël : même nombre de soirées dans les 6 langues', new Set(Object.values(n)).size === 1, JSON.stringify(n));
    await x.close(); }
  { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const x = await c.newPage(); await x.goto(B, { waitUntil: 'networkidle' }); await x.waitForTimeout(500);
    const r = await x.evaluate(() => { const bt = document.querySelector('.bandeau-zone>.arret-decor'); if (!bt) return null; const ref = (document.querySelector('main .liste') || document.querySelector('header')).getBoundingClientRect(); return { b: Math.round(bt.getBoundingClientRect().right), c: Math.round(ref.right) }; });
    ok('Bouton du décor de saison dans la colonne de contenu (ordinateur)', !r || r.b <= r.c + 2, r ? `bouton ${r.b} px, colonne ${r.c} px` : 'pas de bouton'); await c.close(); }
  // 12/12/2026 (contrôle terrain, lot C visuel) ----------------------------------------------------------------------------------
  // 1. Carte texte du carrousel « Ce soir » : la pastille « Commence à 20h00 » ne recouvre plus la date (fr, ar ; 100 et 200 %).
  // 7. Liste ordinateur : le cœur ne touche plus l'accroche.
  { const recouvre = ({ a, sel1, sel2 }) => { const out = []; for (const c of document.querySelectorAll(a)) {
      const x = c.querySelector(sel1); if (!x || !x.getClientRects().length) continue; const r = x.getBoundingClientRect();
      for (const t of c.querySelectorAll(sel2)) { const g = document.createRange(); g.selectNodeContents(t);
        for (const q of g.getClientRects()) { const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left), iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (ix > 1 && iy > 1) out.push(`${(c.querySelector('.vt-nom,h3') || {}).textContent?.trim().slice(0, 24)} ${Math.round(ix)}x${Math.round(iy)}`); } } } return out; };
    for (const [l, w, z] of [['', 390, 0], ['ar/', 390, 0], ['', 1440, 0], ['ar/', 390, 1], ['', 768, 0]]) {
      const c = await b.newContext({ viewport: { width: w, height: 900 } }); const x = await c.newPage();
      if (z) { const s = await c.newCDPSession(x); await s.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } }); }
      await x.goto(`${B}${l}soirees-nice/`, { waitUntil: 'networkidle' }); await x.waitForTimeout(300);
      const r = await x.evaluate(recouvre, { a: '.affiche:has(>.vtypo)', sel1: '.statut', sel2: '.vt-date,.vt-h,.vt-num' });
      ok(`Carte texte « Ce soir » : pastille hors de la date (${l || 'fr/'}soirees-nice, ${w} px${z ? ', texte 200 %' : ''})`, !r.length, r.slice(0, 3).join(' | '));
      if (w === 1440) for (const l2 of ['', 'ar/', 'en/']) { await x.goto(`${B}${l2}soirees-nice/`, { waitUntil: 'networkidle' });
        const r2 = await x.evaluate(recouvre, { a: '.grille>.carte', sel1: '.coeur', sel2: '.accroche' });
        ok(`Cœur favori hors de l'accroche (${l2 || 'fr/'}soirees-nice, ordinateur)`, !r2.length, r2.slice(0, 3).join(' | ')); }
      await c.close(); } }
  // 2. Mot en corail des grands titres sur le bandeau : contraste mesuré sur les vrais pixels du fond (grand texte : 3:1).
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); const x = await c.newPage(); const bas = [];
    for (const u of ['', 'ar/', 'ce-week-end/', 'soirees-nice/', 'ar/clubs-bars/', 'en/ce-week-end/']) {
      await x.goto(B + u, { waitUntil: 'networkidle' });
      const fg = await x.evaluate(() => { const e = document.querySelector('.hero h1 em'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const m = getComputedStyle(e).color.match(/\d+/g).map(Number); e.style.setProperty('color', 'transparent', 'important'); return m.slice(0, 3); });
      if (!fg) continue; const png = (await (await x.$('.hero h1 em')).screenshot()).toString('base64');
      const med = await x.evaluate(async ({ png, fg }) => { const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode(); const cv = document.createElement('canvas'); cv.width = i.width; cv.height = i.height; const g = cv.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data;
        const L = (r, gg, bb) => [r, gg, bb].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, k) => s + v * [0.2126, 0.7152, 0.0722][k], 0);
        const lf = L(...fg), rs = []; for (let k = 0; k < d.length; k += 16) { const lb = L(d[k], d[k + 1], d[k + 2]); rs.push((Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05)); } rs.sort((a, z) => a - z); return rs[rs.length >> 1]; }, { png, fg });
      if (med < 3) bas.push(`/${u} ${med.toFixed(2)}:1`); }
    ok('Titres : mot en corail lisible sur le bandeau (contraste ≥ 3:1, téléphone)', !bas.length, bas.join(', ')); await c.close(); }
  // 3. Règle du directeur : zones tactiles de 44 px au moins sur téléphone pour les éléments principaux (en-tête, cœurs, boutons des
  // cartes, questions de la FAQ, pied de page, puces de filtres). Mesure au doigt : le point touché à ±21 px du centre doit
  // encore tomber sur l'élément (la zone agrandie par la feuille compte, pas seulement la boîte visible).
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const x = await c.newPage(); const petits = [];
    for (const u of ['', 'ar/', 'soirees-nice/', 'faq/', 'clubs-bars/', 'ar/clubs-bars/']) {
      await x.goto(B + u, { waitUntil: 'networkidle' });
      petits.push(...(await x.evaluate((u) => { const SEL = '.barre .marque,.tete-btn,.tete-soir,.carte .coeur,.carte .actions .bouton,.faq summary,.pied-colonnes a,.rapides .groupe.rapide button,.liens-styles .puce'; const res = [];
        for (const e of document.querySelectorAll(SEL)) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || e.closest('[hidden],[aria-hidden="true"]')) continue;
          e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }); const r = e.getBoundingClientRect(); if (r.width < 4 || r.top < 60 || r.bottom > innerHeight - 70 || r.left < 0 || r.right > innerWidth) continue;
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2, sur = (px, py) => { const t = document.elementFromPoint(px, py); return !!t && (t === e || e.contains(t)); };
          if (!sur(cx, cy)) continue; // caché par un autre élément à cet instant (barre flottante) : pas mesurable ici
          if (!(sur(cx, cy - 21) && sur(cx, cy + 21) && sur(cx - 21, cy) && sur(cx + 21, cy))) res.push(`/${u} ${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} « ${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 18)} » ${Math.round(r.width)}x${Math.round(r.height)}`); }
        return res; }, u))); }
    ok('Zones tactiles ≥ 44 px (téléphone, éléments principaux)', !petits.length, `${petits.length} : ${petits.slice(0, 5).join(' | ')}`); await c.close(); }
  // 4. Avantages, texte à 200 % : chiffre des étapes entier dans sa pastille.
  { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); const x = await c.newPage(); const s = await c.newCDPSession(x); await s.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
    await x.goto(B + 'avantages/', { waitUntil: 'networkidle' });
    const r = await x.evaluate(() => [...document.querySelectorAll('.av-mode b')].map((e) => { const r = e.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(); return t.width > r.width + 0.5 || t.height > r.height + 0.5 || r.width < r.height - 1 ? `${e.textContent} ${Math.round(t.width)}x${Math.round(t.height)} dans ${Math.round(r.width)}x${Math.round(r.height)}` : ''; }).filter(Boolean));
    ok('Avantages (texte 200 %) : chiffres des étapes dans leur pastille', !r.length, r.join(' | ')); await c.close(); }
  // 5. Images jamais agrandies au-delà de leurs pixels quand une version plus grande existe (recadrage 4:5 compris).
  { const flous = [];
    for (const [w, u, sel] of [[768, '', '.hero-prochaines img'], [390, 'soirees-nice/', '#ce-soir .affiche img.principale']]) {
      const c = await b.newContext({ viewport: { width: w, height: 1000 }, deviceScaleFactor: 1 }); const x = await c.newPage(); await x.goto(B + u, { waitUntil: 'networkidle' });
      flous.push(...(await x.evaluate(async (sel) => { const res = []; for (const i of [...document.querySelectorAll(sel)].slice(0, 4)) { i.scrollIntoView({ block: 'center' }); i.loading = 'eager'; try { await i.decode(); } catch { continue; }
        const r = i.getBoundingClientRect(); if (!r.width || !i.naturalWidth) continue; const fit = getComputedStyle(i).objectFit;
        const k = fit === 'cover' ? Math.max(r.width / i.naturalWidth, r.height / i.naturalHeight) : Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight);
        const plus = (i.srcset || '').split(',').map((x) => parseInt(x.trim().split(/\s+/)[1], 10)).filter((n) => n > i.naturalWidth);
        if (k > 1.15 && plus.length) res.push(`${sel.split(' ')[0]} x${k.toFixed(2)} (${i.currentSrc.split('/').pop()})`); } return res; }, sel)));
      await c.close(); }
    ok('Images : pas d\'agrandissement flou quand une version plus grande existe', !flous.length, flous.slice(0, 4).join(' | ')); }
  // 6. Clavier en arabe : la rangée de puces qui défile montre la puce qui a le focus.
  { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); const x = await c.newPage(); await x.goto(B + 'ar/clubs-bars/', { waitUntil: 'networkidle' });
    const r = await x.evaluate(async () => { const row = [...document.querySelectorAll('.filtre-types, .liens-styles')].find((p) => p.scrollWidth > p.clientWidth + 1); if (!row) return null;
      const last = [...row.querySelectorAll('a,button')].pop(); last.focus(); await new Promise((f) => setTimeout(f, 400));
      const a = last.getBoundingClientRect(), z = row.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(a.right, z.right) - Math.max(a.left, z.left)) / a.width * 100); });
    ok('Clavier (arabe) : la puce qui a le focus est visible dans sa rangée', r === null || r >= 95, `${r} % visible`); await c.close(); }
  console.log(out.join('\n')); await b.close();
  const ko = out.filter((x) => x.startsWith('KO')).length;
  console.log(ko ? `✗ ${ko} scénario(s) en échec.` : `✓ ${out.length} scénarios rejoués, tous bons.`);
  process.exit(ko ? 1 : 0);
})();
