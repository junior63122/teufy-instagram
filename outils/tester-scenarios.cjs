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
  // 12/12/2026 : indépendant des soirées du moment : « this weekend techno » = les soirées de « this weekend » qui sont aussi dans
  // « techno » (ni plus ni moins), et autant qu'en français (« ce week-end techno »).
  { const ids = async (url, q) => { await p.goto(B + url, { waitUntil: 'networkidle' }); await p.locator('.filtres .recherche input, .hero-recherche input').first().fill(q); await p.waitForTimeout(900);
      // 30/12/2026 : les cartes au-delà du premier paquet (« Voir plus », .plus-loin) comptent aussi (36 résultats « this weekend » le 30/12).
      return p.evaluate(() => [...document.querySelectorAll('.liste .carte')].filter((c) => c.offsetParent || (!c.hidden && c.classList.contains('plus-loin'))).map((c) => c.dataset.id)); };
    const we = await ids('en/', 'this weekend'), te = await ids('en/', 'techno'), both = await ids('en/', 'this weekend techno'), fr = await ids('', 'ce week-end techno');
    const attendu = we.filter((x) => te.includes(x));
    // 02/01/2027 (contrôle terrain) : aucune soirée techno ce week-end : le site le dit (« Rien d'exact… », autre phrase que pour
    // « techno » seul) et propose les soirées techno les plus proches, aucune du week-end. Vérifié en anglais et en français.
    const phrase = async (url, q) => { await p.goto(B + url, { waitUntil: 'networkidle' }); await p.locator('.filtres .recherche input, .hero-recherche input').first().fill(q); await p.waitForTimeout(900); return p.evaluate(() => document.querySelector('.compris:not([hidden]) p')?.textContent.trim() || ''); };
    const honnete = !attendu.length && both.length > 0 && both.every((x) => !we.includes(x)) && (await phrase('en/', 'this weekend techno')) !== (await phrase('en/', 'techno')) && (await phrase('', 'ce week-end techno')) !== (await phrase('', 'techno'));
    ok('EN « this weekend techno » comprend (week-end ET techno, comme en français)', we.length > 0 && (honnete || (both.length === attendu.length && both.every((x) => attendu.includes(x)))) && fr.length === both.length,
      `${both.length} résultat(s), attendu ${attendu.length} (week-end ${we.length}, techno ${te.length}, français ${fr.length})`); }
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
    // 12/12/2026 : le bloc « Ce soir » de l'accueil n'existe plus (refonte, commit 7137b04f447) : c'est la pastille « Ce soir » du menu
    // de l'accueil qui annonce le nombre ; elle doit être celui de la page Ce soir.
    const x = await c.newPage(); await x.goto(B, { waitUntil: 'networkidle' }); await x.waitForTimeout(300);
    const nAcc = await x.evaluate(() => +(document.querySelector('.nav a[href$="ce-soir/"] .nb-notif')?.textContent || 0));
    await x.goto(B + 'ce-soir/', { waitUntil: 'networkidle' }); await x.waitForTimeout(300);
    const nPage = await x.evaluate(() => [...document.querySelectorAll('.ce-soir-liste .carte')].filter((k) => !k.hidden && !k.classList.contains('hors-ville')).length);
    ok('Ce soir : même nombre de soirées sur l\'accueil (pastille du menu) et sur la page Ce soir (ancienne ville choisie ignorée)', nAcc === nPage, `${nAcc} / ${nPage}`); await c.close(); }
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
  // 23/12/2026 (contrôle terrain, NAV-A01) : liste des favoris vide = « Aucun favori… », jamais « Aucune soirée ne correspond à ces filtres ».
  { const x = await b.newPage(); await x.goto(B + '#favoris', { waitUntil: 'networkidle' }); await x.waitForTimeout(600);
    const t = await x.evaluate(() => { const a = document.getElementById('aucune'); return a && !a.hidden ? a.textContent : '(caché)'; });
    ok('Favoris vides : le message parle des favoris, pas de filtres', !/filtres/.test(t), t.slice(0, 80)); await x.close(); }
  // 03/12/2026 (contrôle terrain) : fil d'Ariane des actus avec le titre ; aucun emoji dans le menu (temps forts).
  { const x = await b.newPage(); await x.goto(B + 'actus/', { waitUntil: 'networkidle' });
    const lien = await x.evaluate(() => document.querySelector('a[href*="actus/"][href$="/"]:not([href$="actus/"])')?.getAttribute('href'));
    if (lien) { await x.goto(new URL(lien, B + 'actus/').href, { waitUntil: 'networkidle' });
      const r = await x.evaluate(() => ({ ariane: document.querySelector('.ariane')?.textContent || '', h1: document.querySelector('h1')?.textContent.trim() || '' }));
      ok('Fil d\'Ariane des actus : titre de l\'actu présent', r.h1 && r.ariane.includes(r.h1.slice(0, 20)), r.ariane.slice(0, 120)); }
    await x.goto(B, { waitUntil: 'networkidle' });
    const emo = await x.evaluate(() => /(?![©®™])\p{Extended_Pictographic}/u.test([...document.querySelectorAll('nav, .menu-complet, .bandeau-saison, footer')].map((n) => n.textContent).join(' ')));
    // 19/12/2026 : « © » du pied de page (mention légale du 16/12) n'est pas un emoji, comme ® et ™.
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
  // Contrôle terrain du 12/12/2026 (lot B) : formulaires Ambassadeurs et BDE (nom rempli, message vide : le message parle du
  // message, pas du nom ; aucun envoi réel : tout appel vers l'extérieur est bloqué) ; compte à rebours d'une fiche à l'heure pile.
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
    await c.route('**/*', (r) => (r.request().url().startsWith(B) ? r.continue() : r.abort()));
    for (const [chemin, nomEn] of [['ambassadeurs/', ''], ['bde/', ''], ['en/ambassadeurs/', 'en']]) {
      const x = await c.newPage(); await x.goto(B + chemin, { waitUntil: 'domcontentloaded' });
      const f = x.locator('form.form-contact').first();
      if (!(await f.count())) { ok(`Formulaire ${chemin} présent`, false); await x.close(); continue; }
      await f.locator('input[name="nom"]').fill('Camille Test');
      await f.locator('[data-envoi="mail"], [data-envoi="ig"]').first().evaluate((a) => a.addEventListener('click', (e) => e.preventDefault(), { once: true }));
      await f.locator('[data-envoi="mail"], [data-envoi="ig"]').first().click();
      const r = await x.evaluate(() => [document.querySelector('.retour-form')?.textContent || '', document.activeElement?.name || '']);
      ok(`Formulaire ${chemin} : nom rempli, l'erreur désigne le message${nomEn ? ` (${nomEn})` : ''}`, r[1] === 'message' && !/\b(nom|name)\b/i.test(r[0]) && r[0].length > 0 && (!nomEn || !/[ÉéÈè]|\bton\b/.test(r[0])), `« ${r[0]} », focus ${r[1]}`);
      await x.close(); }
    const x = await c.newPage(); await x.goto(B, { waitUntil: 'domcontentloaded' });
    const fiche = await x.evaluate(() => [...document.querySelectorAll('.carte[data-id]')].map((k) => k.querySelector('a[href*="soiree/"]')?.getAttribute('href')).find(Boolean));
    if (fiche) { await x.goto(new URL(fiche, B).href, { waitUntil: 'domcontentloaded' });
      const d = await x.evaluate(() => [document.querySelector('.rebours[data-debut]')?.dataset.debut, document.querySelector('article.fiche')?.dataset.debut, JSON.parse([...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).find((t) => /startDate/.test(t)) || '{}')]);
      const ld = [].concat(d[2]).find((o) => o && o.startDate)?.startDate;
      ok('Fiche : même heure de début pour le compte à rebours, la fiche et les données', !d[0] || (Date.parse(d[0]) === Date.parse(d[1]) && (!ld || Date.parse(ld) === Date.parse(d[1]))), `${d[0]} / ${d[1]} / ${ld}`);
      if (d[0] && Date.parse(d[0]) - 9 * 3600e3 > Date.now() - 864e5) { const y = await c.newPage(); await y.clock.install({ time: new Date(Date.parse(d[0]) - 9 * 3600e3 + 500) });
        await y.goto(x.url(), { waitUntil: 'domcontentloaded' }); await y.waitForTimeout(300);
        const t = await y.evaluate(() => document.querySelector('.rebours')?.textContent || '');
        ok('Compte à rebours à 9 h pile du début : « 09 h 00 min »', /09\s*h\s*00\s*min/.test(t), t); await y.close(); } }
    await x.close(); await c.close(); }
  // 12/12/2026 (contrôle terrain, lot A) : un scénario par défaut confirmé.
  { const nuit = new Date(); nuit.setUTCHours(1, 0, 0, 0); if (nuit < new Date()) nuit.setUTCDate(nuit.getUTCDate() + 1); // 2 h à Paris
    const soir = new Date(nuit.getTime() - 2.5 * 3600e3); // 23 h 30 à Paris
    const ouvrir = async (url, { geo, w = 390, heure, init } = {}) => { const c = await b.newContext({ viewport: { width: w, height: 900 }, timezoneId: 'Europe/Paris', ...(geo ? { geolocation: { latitude: geo[0], longitude: geo[1] }, permissions: ['geolocation'] } : {}) });
      const x = await c.newPage(); if (init) await x.addInitScript(init); if (heure) await x.clock.install({ time: heure }); await x.goto(B + url, { waitUntil: 'networkidle' }); await x.waitForTimeout(400); return [c, x]; };
    // 1. « Près de moi » depuis Cannes : les fiches visibles sont les plus proches (aucune cachée plus proche qu'une visible).
    for (const [nom, geo, w] of [['Cannes', [43.5513, 7.0128], 390], ['Monaco', [43.7396, 7.427], 1440]]) {
      const [c, x] = await ouvrir('ce-soir/', { geo, w, heure: soir });
      await x.evaluate(() => document.querySelector('[data-pres]')?.click()); await x.waitForTimeout(1500);
      const r = await x.evaluate(() => { const l = [...document.querySelectorAll('#lieux-ce-soir > .fiche-lieu')].filter((y) => !y.hidden && y.dataset.dist != null);
        const vis = l.filter((y) => !y.classList.contains('en-trop')).map((y) => +y.dataset.dist), cach = l.filter((y) => y.classList.contains('en-trop')).map((y) => +y.dataset.dist);
        return { n: vis.length, max: Math.max(0, ...vis), min: cach.length ? Math.min(...cach) : Infinity }; });
      ok(`Ce soir, « Près de moi » depuis ${nom} : les lieux visibles sont les plus proches`, r.n > 0 && r.max <= r.min, `${r.n} visibles jusqu'à ${r.max} m, premier caché à ${r.min} m`); await c.close(); }
    // 2. Filtre ville en grand écran : aucune soirée d'une autre ville affichée.
    { const [c, x] = await ouvrir('ce-soir/', { w: 1440, heure: soir });
      const n = await x.evaluate(async () => { const v = [...document.querySelectorAll('.jc-villes [data-jc-ville]')].find((y) => y.dataset.jcVille === 'monaco') || [...document.querySelectorAll('.jc-villes [data-jc-ville]')].find((y) => y.dataset.jcVille); v?.click(); await new Promise((r) => setTimeout(r, 500));
        return [...document.querySelectorAll('.ce-soir-liste .carte.hors-ville')].filter((k) => getComputedStyle(k).display !== 'none').length; });
      ok('Ce soir, ville choisie (1440 px) : aucune soirée d\'une autre ville affichée', n === 0, `${n} carte(s) d'autres villes visibles`);
      // 5. « les boîtes et bars ouverts sont juste en dessous » seulement s'il y en a d'ouverts dans la ville.
      const faux = await x.evaluate(async () => { const r = []; for (const bt of [...document.querySelectorAll('.jc-villes [data-jc-ville]')].filter((y) => y.dataset.jcVille)) { bt.click(); await new Promise((z) => setTimeout(z, 60));
          const p = document.querySelector('[data-soir-ville-vide]'); if (!p || p.hidden || !/juste en dessous/.test(p.textContent)) continue;
          const v = bt.dataset.jcVille, ouv = [...document.querySelectorAll('#lieux-ce-soir .fiche-lieu')].filter((l) => l.dataset.ville === v && ['ouvert', 'soiree', 'bientot'].includes(l.dataset.statut)).length; if (!ouv) r.push(v); } return r; });
      ok('Ce soir : « boîtes et bars ouverts juste en dessous » jamais dans une ville sans boîte ni bar ouvert', !faux.length, faux.join(', '));
      // 10. « Ouverture non garantie » jamais sous « Fermés ce soir ».
      const mal = await x.evaluate(async () => { document.querySelector('.jc-villes [data-jc-ville=""]')?.click(); document.querySelector('.voir-fermes')?.click(); await new Promise((r) => setTimeout(r, 500));
        const h = [...document.querySelectorAll('.lieux-fermes > h3')].find((y) => /Fermés ce soir/.test(y.textContent)); const g = h?.nextElementSibling;
        return g ? [...g.querySelectorAll('.fiche-lieu')].filter((l) => /non garantie/.test(l.querySelector('.lieu-statut')?.textContent || '')).map((l) => l.querySelector('h3')?.textContent.trim()) : []; });
      ok('Ce soir : « ouverture non garantie » jamais rangé sous « Fermés ce soir »', !mal.length, mal.join(', '));
      // 11. Puces des rubriques : seulement les adresses ouvertes ce soir.
      const puce = await x.evaluate(() => { const b0 = document.querySelector('.jc-rubriques [data-rubrique="manger-tard"] .jc-n'); const n = +(b0?.textContent || 0);
        const ouv = [...document.querySelectorAll('section#manger-tard .fiche-lieu')].filter((l) => ['ouvert', 'soiree', 'bientot'].includes(l.dataset.statut)).length; return { n, ouv, present: !!b0 }; });
      ok('Ce soir : puce « Manger après » = adresses ouvertes ce soir', !puce.present || puce.n === puce.ouv, `${puce.n} / ${puce.ouv} ouvertes`); await c.close(); }
    // 3. Favori d'une soirée en ligne venue d'une autre page : jamais « n'est plus au programme ».
    { const [c, x] = await ouvrir('soirees-nice/', { w: 1440 });
      const id = await x.evaluate(async () => { const ici = new Set([...document.querySelectorAll('.carte[data-id]')].map((k) => k.dataset.id)); const idx = await (await fetch('../site/recherche-soirees.json')).json(); return idx.map((o) => o.u).find((u) => u && !ici.has(u)); });
      if (id) { await x.evaluate((i) => localStorage.setItem('teufy-favoris', JSON.stringify([i])), id); await x.reload({ waitUntil: 'networkidle' });
        const t = await x.evaluate(async () => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); document.querySelector('button[data-v="favoris"]')?.click(); await new Promise((r) => setTimeout(r, 1500)); return document.querySelector('.fav-ailleurs')?.textContent || ''; });
        ok('Favori en ligne venu d\'une autre page : listé, jamais « n\'est plus au programme »', t && !/plus au programme/.test(t), t.slice(0, 120)); }
      await c.close(); }
    // 4. et 14. Distances : rien de précis sur une position approximative ; format de la langue en anglais.
    { const [c, x] = await ouvrir('en/ce-soir/', { geo: [43.6965, 7.271], heure: soir });
      const r = await x.evaluate(async () => { document.querySelector('[data-pres]')?.click(); await new Promise((z) => setTimeout(z, 1500));
        return { approx: [...document.querySelectorAll('[data-approx] .dist-moi')].filter((s) => /\d/.test(s.textContent)).map((s) => s.textContent), virgule: [...document.querySelectorAll('.dist-moi')].filter((s) => /\d,\d/.test(s.textContent)).map((s) => s.textContent) }; });
      ok('Près de moi : aucune distance chiffrée sur une position approximative', !r.approx.length, r.approx.slice(0, 4).join(', '));
      ok('Près de moi en anglais : distances au point décimal', !r.virgule.length, r.virgule.slice(0, 4).join(', ')); await c.close(); }
    // 12. et 15. À 2 h : plus de soirée finie dans Ce soir ; les compteurs de l'accueil suivent l'agenda.
    { const [c, x] = await ouvrir('ce-soir/', { w: 1440, heure: nuit });
      const finies = await x.evaluate(() => [...document.querySelectorAll('.ce-soir-liste .carte')].filter((k) => !k.hidden && k.dataset.fin && Date.parse(k.dataset.fin) <= Date.now()).map((k) => k.querySelector('h3')?.textContent.trim()));
      ok('Ce soir à 2 h : aucune soirée dont la fin est passée', !finies.length, finies.join(', '));
      await x.goto(B, { waitUntil: 'networkidle' }); await x.waitForTimeout(400);
      // 23/12/2026 : depuis le 20/12, l'accueil ne montre que les 60 prochaines soirées (agenda complet sur /agenda/) : le compteur de
      // l'accueil et celui du menu (« Toute la Côte d'Azur et le Var ») suivent le nombre de soirées de /agenda/ à la même heure.
      const r0 = await x.evaluate(() => ({ hero: +((document.querySelector('[data-nb-avenir]')?.textContent || '').match(/\d+/)?.[0] || -1), nav: +(document.querySelector('a[href$="agenda/"] .nb-nav')?.textContent || -1) }));
      await x.goto(B + 'agenda/', { waitUntil: 'networkidle' }); await x.waitForTimeout(400);
      const r = { ...r0, agenda: await x.evaluate(() => [...document.querySelectorAll('.liste .carte')].filter((k) => !k.hidden).length) };
      ok('Accueil à 2 h : « N soirées à venir » et le menu = le compteur de l\'agenda', r.hero === r.agenda && r.nav === r.agenda, JSON.stringify(r)); await c.close(); }
    // 13. Recherche : « drum and bass » trouve les mêmes soirées que « drum & bass ».
    { const [c, x] = await ouvrir('', { w: 1440 });
      const res = async (q) => { await x.locator('.filtres .recherche input, .hero-recherche input').first().fill(q); await x.waitForTimeout(900); return x.evaluate(() => [...document.querySelectorAll('.liste .carte')].filter((k) => k.offsetParent).map((k) => k.dataset.id).sort().join(',')); };
      const a1 = await res('drum & bass'), a2 = await res('drum and bass');
      ok('Recherche « drum and bass » = « drum & bass »', a1 === a2, `${a1.split(',').filter(Boolean).length} / ${a2.split(',').filter(Boolean).length}`); await c.close(); }
  }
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
      // Veille du 27/12/2026 : thème du Nouvel An (data-saison=nouvel-an), mot en dégradé or découpé dans le texte (background-clip: text,
      // couleur transparente) : la couleur lue était « transparent » (noir) et le dégradé restait sur la capture. On mesure alors la
      // couleur la plus sombre du dégradé et on retire le dégradé avant la capture.
      const fg = await x.evaluate(() => { const e = document.querySelector('.hero h1 em'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const st = getComputedStyle(e);
        let m = st.color.match(/[\d.]+/g).map(Number);
        if (/text/.test(st.backgroundClip || st.webkitBackgroundClip || '') && /gradient/.test(st.backgroundImage)) { const L = (c) => c.reduce((s, v, k) => s + v * [0.2126, 0.7152, 0.0722][k], 0);
          const cs = [...st.backgroundImage.matchAll(/rgba?\(([^)]+)\)/g)].map((x) => x[1].split(',').slice(0, 3).map(Number)); if (cs.length) m = cs.sort((a, z) => L(a) - L(z))[0];
          e.style.setProperty('background', 'none', 'important'); }
        e.style.setProperty('color', 'transparent', 'important'); return m.slice(0, 3); });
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
  // Contrôle terrain du 24/12/2026 (agenda et recherche) : un contexte neuf par scénario (les filtres sont gardés dans la session).
  { const neuf = async (u) => { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const x = await c.newPage(); await x.goto(B + u, { waitUntil: 'networkidle' }); return x; };
    const tape = async (x, q) => { const i = x.locator('.filtres .recherche input, .hero-recherche input').first(); await i.fill(q); await i.press('Enter'); await x.waitForTimeout(900); };
    const choix = (x, f) => x.evaluate((f) => document.querySelector(`details[data-bloc="${f}"] .choix`)?.textContent.trim(), f);
    const ids = (x) => x.evaluate(() => [...document.querySelectorAll('.liste .carte')].filter((c) => c.offsetParent).map((c) => c.dataset.id).sort().join(' '));
    // B-01
    { const x = await neuf('agenda/'); await tape(x, 'house'); await x.click('.reinit-filtres'); await x.waitForTimeout(500);
      ok('B-01 : « Tout effacer » retire le bandeau « Compris : House »', await x.evaluate(() => !document.querySelector('.compris:not([hidden])'))); await x.context().close(); }
    // B-02
    { const x = await neuf('agenda/'); await x.evaluate(() => document.querySelector('.filtres .groupe[data-filtre="prix"] button[data-v="10"]')?.click()); await x.waitForTimeout(300); await tape(x, 'techno nice');
      const p = await x.evaluate(() => [...document.querySelectorAll('.liste .carte')].filter((c) => c.offsetParent).map((c) => c.dataset.prix));
      ok('B-02 : le filtre Prix posé à la main reste après « techno nice »', /10/.test(await choix(x, 'prix')) && p.every((v) => v !== '' && +v < 10), `${await choix(x, 'prix')} ; prix ${p.join(',')}`); await x.context().close(); }
    // B-07 et B-08
    { const x = await neuf('en/agenda/'); await tape(x, 'under 10 euros'); ok('B-07 : le menu Prix montre « Under €10 » tapé', /10/.test(await choix(x, 'prix') || ''), await choix(x, 'prix')); await x.context().close(); }
    for (const [u, v] of [['ar/agenda/', 'نيس، كان'], ['zh/agenda/', '尼斯、戛纳']]) { const x = await neuf(u);
      await x.evaluate(() => { for (const v of ['nice', 'cannes']) document.querySelector(`.filtres .groupe[data-filtre="ville"] button[data-v="${v}"]`).click(); }); await x.waitForTimeout(300);
      ok(`B-08 : virgule de la langue (${u})`, await choix(x, 'ville') === v, await choix(x, 'ville')); await x.context().close(); }
    // AG-03 : mêmes soirées par style dans les 6 langues
    for (const st of ['live', 'techno', 'rap', 'commercial']) { const r = {};
      for (const l of ['', 'en/', 'it/', 'es/', 'zh/', 'ar/']) { const x = await neuf(`${l}agenda/`); await x.evaluate((st) => document.querySelector(`.filtres .groupe[data-filtre="style"] button[data-v="${st}"]`)?.click(), st); await x.waitForTimeout(400); r[l || 'fr'] = await ids(x); await x.context().close(); }
      ok(`AG-03 : style ${st} identique dans les 6 langues`, new Set(Object.values(r)).size === 1, Object.entries(r).map(([k, v]) => `${k} ${v ? v.split(' ').length : 0}`).join(', ')); } }
  // Contrôle terrain du 23/12/2026, lot « Ce soir et lieux » (D-07, D-08, D-10, CL-03, T-D-02) : invariants, quelles que soient les données.
  { const aParis = (h, m = 0) => { const d = new Date(); d.setUTCHours(h - 1, m, 0, 0); if (d < new Date()) d.setUTCDate(d.getUTCDate() + 1); return d; }; // hiver : Paris = UTC+1
    const ouvrir = async (url, heure, init) => { const c = await b.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'Europe/Paris' }); const x = await c.newPage(); if (init) await x.addInitScript(init);
      await x.clock.install({ time: heure }); await x.goto(B + url, { waitUntil: 'networkidle' }); await x.waitForTimeout(400); return [c, x]; };
    const OUVS = ['ouvert', 'soiree', 'bientot'];
    // D-07 : à 2 h, aucune rubrique de /ce-soir/ affichée dont toutes les adresses sont fermées.
    { const [c, x] = await ouvrir('ce-soir/', aParis(2));
      const r = await x.evaluate(() => [...document.querySelectorAll('section[data-rubrique] > .lieux-tard')].filter((g) => g.parentElement.offsetParent && g.querySelector('.fiche-lieu') && !g.querySelector('.fiche-lieu:not([data-statut="ferme"])')).map((g) => g.parentElement.id));
      ok('D-07 : à 2 h, pas de rubrique « tout fermé » affichée sur /ce-soir/', !r.length, r.join(', '));
      // T-D-02 : après « Voir les lieux fermés », le groupe des fermés dit « maintenant » (des bars ouverts plus tôt dans la soirée y sont).
      await x.evaluate(() => document.querySelector('.voir-fermes:not([hidden])')?.click()); await x.waitForTimeout(300);
      const t = await x.evaluate(() => [...document.querySelectorAll('.lieux-fermes h3, .lieux-fermes .groupe-ville small')].filter((h) => h.offsetParent).map((h) => h.textContent.trim()));
      ok('T-D-02 : à 2 h, les fermés ne sont plus titrés « ce soir »', !t.some((s) => /ce soir/i.test(s)), t.slice(0, 4).join(' | ')); await c.close(); }
    // D-08 : à 23 h 30, /ce-soir/ et /manger-tard/ comptent les mêmes adresses (ouvertes et en tout).
    { const compter = async (url, sel) => { const [c, x] = await ouvrir(url, aParis(23, 30)); const r = await x.evaluate(([s, o]) => { const l = [...document.querySelectorAll(s)]; return [l.length, l.filter((e) => o.includes(e.dataset.statut)).length]; }, [sel, OUVS]); await c.close(); return r; };
      const a = await compter('ce-soir/', 'section#manger-tard .fiche-lieu'), m = await compter('manger-tard/', '.lieux-tard[data-par-ville] .fiche-lieu');
      ok('D-08 : /ce-soir/ et /manger-tard/ comptent les mêmes adresses pour manger tard', a[0] === m[0] && a[1] === m[1], `ce-soir ${a[1]}/${a[0]}, manger-tard ${m[1]}/${m[0]}`); }
    // CL-03 : à 15 h, un lieu qui ferme avant 20 h n'est ni rangé ni compté parmi les « ouverts ce soir ».
    { const [c, x] = await ouvrir('ce-soir/', aParis(15));
      const r = await x.evaluate((o) => [...document.querySelectorAll('#lieux-ce-soir .fiche-lieu')].filter((e) => o.includes(e.dataset.statut) && /jusqu'à (\d+)h/.test(e.querySelector('.lieu-statut')?.textContent || '') && +RegExp.$1 >= 6 && +RegExp.$1 < 20).map((e) => e.querySelector('h3')?.textContent.trim()), OUVS);
      ok('CL-03 : à 15 h, aucun lieu qui ferme avant 20 h compté « ouvert ce soir »', !r.length, r.join(', ')); await c.close(); }
    // D-10 : un favori terminé retiré est nommé dans le message, plutôt qu'« Aucun favori ».
    { const [c, x] = await ouvrir('#favoris', aParis(15), () => { localStorage.setItem('teufy-favoris', JSON.stringify(['soiree-test-2020-01-04'])); localStorage.setItem('teufy-favoris-info', JSON.stringify({ 'soiree-test-2020-01-04': { nom: 'Soirée test', url: '/', jour: '2020-01-04' } })); });
      await x.waitForTimeout(500); const t = await x.evaluate(() => [document.querySelector('.toast')?.textContent || '', document.getElementById('aucune')?.textContent || ''].join(' | '));
      ok('D-10 : le favori terminé est nommé (« Soirée test » est terminée)', /Soirée test/.test(t) && /terminée/.test(t), t.slice(0, 160)); await c.close(); } }
  // Contrôle terrain du 30/12/2026.
  { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const x = await c.newPage();
    // Clic à la souris au centre d'une affiche de carte : la fiche s'ouvre (le lien étiré du titre passait sous l'affiche à l'appui).
    await x.goto(B + 'soirees-nice/', { waitUntil: 'networkidle' });
    const a = x.locator('article.carte > a.affiche:not(.sans)').first();
    if (await a.count()) { await a.scrollIntoViewIfNeeded(); await x.waitForTimeout(300); const bb = await a.boundingBox(); const avant = x.url();
      await x.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await x.mouse.down(); await x.waitForTimeout(150); await x.mouse.up(); await x.waitForTimeout(1200);
      ok('T30-01 : clic souris sur l’affiche d’une carte = la fiche s’ouvre', x.url() !== avant && /\/soiree\//.test(x.url()), x.url()); }
    else ok('T30-01 : clic souris sur l’affiche d’une carte = la fiche s’ouvre', true, 'aucune carte avec affiche');
    // « Voir N soirées de plus » annonce ce que le bouton ajoute vraiment.
    await x.goto(B + 'agenda/', { waitUntil: 'networkidle' });
    { const r = await x.evaluate(() => { const b = document.querySelector('.voir-plus:not([hidden])'); if (!b) return null; const n = +(b.textContent.match(/\d+/) || [0])[0]; const v = () => [...document.querySelectorAll('.liste .carte')].filter((c) => c.offsetParent).length; const a = v(); b.click(); return [n, a, v()]; });
      ok('T30-02 : « Voir N de plus » ajoute bien N cartes', !r || r[2] - r[1] === r[0], JSON.stringify(r)); }
    // « Tout effacer » vide aussi le champ de date précise.
    await x.evaluate(() => { const i = document.querySelector('.choix-date input'); const d = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10); i.value = d; i.dispatchEvent(new Event('change', { bubbles: true })); });
    await x.waitForTimeout(300); await x.evaluate(() => document.querySelector('.reinit-filtres')?.click()); await x.waitForTimeout(300);
    ok('T30-03 : « Tout effacer » vide la date précise', await x.evaluate(() => [...document.querySelectorAll('.choix-date input')].every((i) => !i.value)));
    await c.close(); }
  { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); const x = await c.newPage(); await x.goto(B, { waitUntil: 'networkidle' });
    const e0 = await x.getAttribute('a.tete-btn[data-menu]', 'aria-expanded'); await x.click('a.tete-btn[data-menu]'); await x.waitForTimeout(300);
    const e1 = await x.getAttribute('a.tete-btn[data-menu]', 'aria-expanded'); await x.keyboard.press('Escape'); await x.waitForTimeout(300);
    const e2 = await x.getAttribute('a.tete-btn[data-menu]', 'aria-expanded');
    ok('T30-04 : bouton Menu aria-expanded false / true / false', e0 === 'false' && e1 === 'true' && e2 === 'false', `${e0} ${e1} ${e2}`); await c.close(); }
  // Retour depuis une fiche : on revient sur la carte quittée (l'accueil sautait 6 000 px plus bas, dans la grille Instagram).
  { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const x = await c.newPage(); await x.goto(B, { waitUntil: 'networkidle' }); await x.waitForTimeout(400);
    await x.evaluate(() => scrollTo(0, 2500)); await x.waitForTimeout(500);
    const r = await x.evaluate(() => { const a = [...document.querySelectorAll('.carte h3 a')].find((y) => { const q = y.getBoundingClientRect(); return q.top > 50 && q.bottom < innerHeight; }); if (!a) return null; a.dataset.t30 = 1; return [a.getAttribute('href'), Math.round(a.getBoundingClientRect().top)]; });
    if (r) { await x.goto(new URL(r[0], B).href, { waitUntil: 'networkidle' }); await x.goBack({ waitUntil: 'load' }); await x.waitForTimeout(1500);
      const t = await x.evaluate((h) => { const l = [...document.querySelectorAll('.carte h3 a')].filter((y) => y.getAttribute('href') === h).map((y) => Math.round(y.getBoundingClientRect().top)); return l.sort((m, n) => Math.abs(m) - Math.abs(n))[0]; }, r[0]);
      ok('T30-06 : Retour depuis une fiche = même carte à l’écran (accueil, ordinateur)', t != null && Math.abs(t - r[1]) < 300, `avant ${r[1]} px, après ${t} px`); }
    await c.close(); }
  // Onglet repris le lendemain sans rechargement : la page se recharge (« Ce soir » de la veille).
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris' }); const x = await c.newPage(); const t0 = new Date(); t0.setUTCHours(22, 30, 0, 0);
    await x.clock.install({ time: t0 }); await x.goto(B + 'ce-soir/', { waitUntil: 'networkidle' }); await x.evaluate(() => { window.__pasRecharge = 1; });
    await x.clock.setSystemTime(new Date(+t0 + 16 * 3600e3)); await x.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await x.waitForTimeout(1500); ok('T30-05 : onglet repris le lendemain = page rechargée', !(await x.evaluate(() => window.__pasRecharge).catch(() => undefined)));
    await c.close(); }
  // Suites du contrôle terrain du 30/12/2026 (CLS de 0,35 à 0,70 à 2 h) : une fois toutes les soirées du bloc « Ce soir » finies, le
  // bloc est caché avant le premier affichage, l'agenda ne remonte plus après coup (CLS < 0,1, ordinateur et téléphone).
  for (const u of ['soirees-nice/', 'soirees-cannes/']) for (const [w, hh] of [[1440, 900], [390, 844]]) {
    const html = await (await fetch(B + u)).text(); const i = html.indexOf('<section id="ce-soir" class="ce-soir">');
    const fins = i < 0 ? [] : [...html.slice(i, html.indexOf('</section>', i)).matchAll(/data-debut="([^"]+)"(?: data-fin="([^"]+)")?/g)].map((m) => (m[2] ? Date.parse(m[2]) : Date.parse(m[1]) + 216e5));
    if (!fins.length) { ok(`T30-07 : ${u} ${w} px, bloc « Ce soir » fini = pas de décalage`, true, 'aucun bloc « Ce soir » sur la page'); continue; }
    const c = await b.newContext({ viewport: { width: w, height: hh } }); const x = await c.newPage(); await x.clock.install({ time: new Date(Math.max(...fins) + 60e3) });
    await x.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    await x.goto(B + u, { waitUntil: 'load' }); await x.clock.runFor(3000); await x.waitForTimeout(800);
    const v = await x.evaluate(() => window.__cls); ok(`T30-07 : ${u} ${w} px, bloc « Ce soir » fini = pas de décalage`, v < 0.1, `CLS ${v.toFixed(3)}`); await c.close(); }
  console.log(out.join('\n')); await b.close();
  const ko = out.filter((x) => x.startsWith('KO')).length;
  console.log(ko ? `✗ ${ko} scénario(s) en échec.` : `✓ ${out.length} scénarios rejoués, tous bons.`);
  process.exit(ko ? 1 : 0);
})();
