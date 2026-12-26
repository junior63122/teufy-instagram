// Site Teufy : agenda (filtres multiples, recherche, près de moi, transports), « Ce soir / En ce moment », carte, favoris,
// Sécurité (12/11/2026) : le site ne s'affiche jamais à l'intérieur d'une autre page (anti-« clickjacking » : un faux
// site qui cacherait Teufy sous de faux boutons). GitHub Pages ne permet pas l'en-tête frame-ancestors, d'où ce garde-fou.
try { if (window.top !== window.self) window.top.location.replace(window.location.href); } catch { document.documentElement.innerHTML = ''; }
// Raccourcis (panel tour 32 : poids du script) : document.querySelector et document.querySelectorAll.
const qs = (s) => document.querySelector(s), qsa = (s) => document.querySelectorAll(s), byId = (i) => document.getElementById(i), DE = document.documentElement, PAS = { passive: true }, PSC = { preventScroll: true };
// Avertissement dans la console (escroquerie « colle ce code ici ») : la console ne modifie que l'écran de celui qui
// l'ouvre, jamais le site ; on prévient quand même.
try { console.log('%cStop !', 'color:#ff5a3c;font-size:42px;font-weight:900'); console.log('%cCette console est réservée aux développeurs. Si quelqu\'un t\'a demandé d\'y coller du code, c\'est une arnaque. Rien de ce qui est fait ici ne modifie teufyparty.com.', 'font-size:15px'); } catch {}
// filtres en feuille sur mobile, partage et animations. Les soirées sont déjà dans la page (bon pour Google) :
// le script ne fait que trier, masquer et animer.
// --- Décor de saison (08/12/2026) : fonctions pures, testées par tests/neige-hero.test.mjs -------------------------------
const mk = (t) => document.createElement(t);
// Texte dans la langue L, sinon en français (panel tour 32 : poids du script).
const tx = (o, L) => o[L] || o.fr;
const PERIODES_SAISON = [['nouvel-an', '12-27', '01-02'], ['noel', '12-01', '12-26'], ['halloween', '10-20', '11-01'], ['saint-valentin', '02-07', '02-15'], ['fete-musique', '06-14', '06-22'], ['hiver', '12-21', '03-10'], ['ete', '06-15', '08-31']];
function saisonDu(mmjj, voulu) {
  if (PERIODES_SAISON.some(([k]) => k === voulu)) return voulu;
  const dans = (a, b) => (a <= b ? mmjj >= a && mmjj <= b : mmjj >= a || mmjj <= b);
  return (PERIODES_SAISON.find(([, a, b]) => dans(a, b)) || [])[0] || null;
}
// Motif, couleur et nombre (ordinateur, téléphone) de chaque saison ; l'été n'a qu'une lumière chaude (style.css).
const MOTIFS_SAISON = { noel: ['flocon', '#ffffff', 160, 100], hiver: ['flocon', '#eef4ff', 70, 44], 'nouvel-an': ['etoile', '#f6e27a', 50, 30], 'saint-valentin': ['coeur', '#ff5c8a', 26, 16], 'fete-musique': ['note', '#ffd6a8', 26, 16], halloween: ['chauve', '#ff7a00', 14, 9] };
// Pages d'agenda seulement (accueil, villes, styles, week-end, Ce soir) : jamais une fiche soirée, un lieu ou une page d'info.
function pageAgenda(doc) { return !!(doc.getElementById('agenda') || doc.getElementById('lieux-ouverts')); }
// Distance d'un point au plus proche bloc de texte (0 dedans) : le décor s'efface en approchant d'un texte.
// 09/12/2026 (panel tour 11 : flocons sur le titre et les boutons) : le décor reste hors du rectangle qui englobe TOUS les
// textes du haut de page (titre, phrase, recherche, boutons), entre les lignes comprises : il ne tombe que sur les bords.
function zoneTexte(rects) { if (!rects.length) return null; return { l: Math.min(...rects.map((r) => r.l)), r: Math.max(...rects.map((r) => r.r)), t: Math.min(...rects.map((r) => r.t)), b: Math.max(...rects.map((r) => r.b)) }; }
// distance (px) sur laquelle un motif s'efface en approchant d'un texte
const MARGE_DECOR = 28;
function distanceTexte(x, y, rects) { let m = Infinity; for (const r of rects) { const dx = Math.max(r.l - x, 0, x - r.r), dy = Math.max(r.t - y, 0, y - r.b); m = Math.min(m, Math.hypot(dx, dy)); if (!m) return 0; } return m; }
// Position d'un motif au temps t (secondes) : il tombe en se balançant, puis se pose au sol (neige) ou disparaît.
// Tout est fini à DUREE_DECOR secondes au plus (WCAG 2.2.2 : pas de mouvement automatique de plus de 5 s).
const DUREE_DECOR = 4.8;
function etatFlocon(f, t) {
  const u = Math.min(1, Math.max(0, (t - f.delai) / f.chute));
  // ralentit un peu en se posant
  const e = 1 - (1 - u) * (1 - u) * 0.35 - 0.65 * (1 - u);
  return { x: f.x + Math.sin(f.phase + u * f.tours) * f.ampl * (1 - u * 0.6), y: f.y0 + (f.sol - f.y0) * e, pose: u >= 1, angle: f.rot * u };
}
function creerFlocons(n, W, H, alea = Math.random) {
  return Array.from({ length: n }, () => {
    const delai = alea() * 1.4, chute = 2.2 + alea() * (DUREE_DECOR - 2.2 - delai);
    const bas = 3 + alea() * 12;
    return { x: alea() * W, y0: -20 + alea() * H * 0.55 - H * 0.15, bas, sol: H - bas, delai, chute, phase: alea() * 6.28, tours: 2 + alea() * 3, ampl: 6 + alea() * 16, r: 1.6 + alea() * alea() * 5.4, rot: (alea() - 0.5) * 4, a: 0.55 + alea() * 0.45 };
  });
}
// 09/12/2026 (panel tour 9 : « neige sans bouton pause ») : un bouton discret « Masquer la neige » retire le décor tout de suite
// et pour les visites suivantes (préférence gardée dans ce navigateur, si le stockage est permis). « Réduire les animations » :
// la neige est déjà posée, sans mouvement.
const CLE_SANS_DECOR = 'teufy-sans-decor';
// Message prérempli par le lien « Tu as l'affiche ? Envoie-la » d'une fiche sans affiche (panel tour 10).
const MESSAGE_AFFICHE = { fr: "Voici l'affiche officielle de cette soirée (lien ci-dessus, ou en pièce jointe).", en: 'Here is the official poster for this party (link above, or attached).', it: 'Ecco la locandina ufficiale di questa serata (link qui sopra, o in allegato).', es: 'Aquí está el cartel oficial de esta fiesta (enlace arriba, o adjunto).', zh: '这是本场派对的官方海报（链接见上方，或作为附件）。', ar: 'هذا هو الملصق الرسمي لهذه الحفلة (الرابط أعلاه، أو مرفق).' };
// 09/12/2026 (panel tour 11 : « No snow » se lisait comme la météo) : verbe d'action, « Couper la neige » / « Remettre la neige ».
const TEXTES_DECOR = { flocon: { fr: 'Couper la neige', en: 'Turn off snow', it: 'Togli la neve', es: 'Quitar la nieve', zh: '关闭飘雪动画', ar: 'إيقاف تساقط الثلج' },
  autre: { fr: 'Couper le décor', en: 'Turn off decoration', it: 'Togli le decorazioni', es: 'Quitar la decoración', zh: '关闭装饰动画', ar: 'إيقاف الزينة' } };
// 09/12/2026 (panel tour 10 : « Sans neige » sans retour possible) : le bouton est une bascule. Neige coupée : il devient
// « Remettre la neige » et la relance. Le libellé change avec l'état (donc pas d'aria-pressed, qui contredirait le libellé).
const TEXTES_REMETTRE = { flocon: { fr: 'Remettre la neige', en: 'Turn snow back on', it: 'Rimetti la neve', es: 'Volver a poner la nieve', zh: '重新开启飘雪', ar: 'إعادة تساقط الثلج' },
  autre: { fr: 'Remettre le décor', en: 'Turn decoration back on', it: 'Rimetti le decorazioni', es: 'Volver a poner la decoración', zh: '重新开启装饰', ar: 'إعادة الزينة' } };
// choix de cette visite, si le stockage du navigateur est refusé
let decorCoupe = null;
const sansDecor = () => { if (decorCoupe !== null) return decorCoupe; try { return localStorage.getItem(CLE_SANS_DECOR) === '1'; } catch { return false; } };
const choisirDecor = (coupe) => { decorCoupe = coupe; try { if (coupe) localStorage.setItem(CLE_SANS_DECOR, '1'); else localStorage.removeItem(CLE_SANS_DECOR); } catch {} };
// Panel tour 29 (curieux : /ar/ « → » dans la liste de résultats alors que la loupe affiche « ← ») : la flèche suit le sens de lecture.
const flecheLecture = (doc = typeof document === 'undefined' ? null : document) => (doc?.documentElement?.dir === 'rtl' ? '←' : '→');
const TOILE_DECOR = 'position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
const toileAgrandit = (avant, apres) => Math.abs((apres || 0) - (avant || 0)) > 1;
function decorSaison(hero, saison, reduit, focus = false) {
  const [motif, couleur, nOrdi, nTel] = MOTIFS_SAISON[saison];
  const L0 = langueCourte(), k0 = motif === 'flocon' ? 'flocon' : 'autre';
  const placer = (b) => { const z = qs('.bandeau-zone'); if (z) z.append(b); else { b.classList.add('dans-hero'); hero.append(b); } if (focus) b.focus(); };
  if (sansDecor()) {
    const remettre = mk('button'); remettre.type = 'button'; remettre.className = 'arret-decor remettre';
    remettre.textContent = TEXTES_REMETTRE[k0][L0] || TEXTES_REMETTRE[k0].fr;
    remettre.addEventListener('click', () => { choisirDecor(false); remettre.remove(); decorSaison(hero, saison, reduit, true); });
    placer(remettre); return;
  }
  const toile = mk('canvas'); toile.className = 'decor-hero'; toile.setAttribute('aria-hidden', 'true');
  // Panel tour 29 (P0 du tour 28 : une accolade en trop dans la feuille de style avait fait sauter la règle .decor-hero ; la toile, restée
  // dans le flux, faisait grandir l'en-tête de 1 100 à 5 300 px pendant 5 s) : la toile est posée PAR-DESSUS l'en-tête par son style en
  // ligne, sans dépendre de la feuille de style ; elle prend la taille de l'en-tête sans jamais la changer.
  toile.style.cssText = TOILE_DECOR;
  if (getComputedStyle(hero).position === 'static') hero.style.position = 'relative';
  (hero.querySelector('.hero-deco') || hero.firstElementChild)?.after(toile);
  if (!toile.isConnected) hero.prepend(toile);
  const ctx = toile.getContext && toile.getContext('2d'); if (!ctx) return;
  const L = langueCourte(), arret = mk('button'); arret.type = 'button'; arret.className = 'arret-decor';
  arret.textContent = (TEXTES_DECOR[motif === 'flocon' ? 'flocon' : 'autre'])[L] || TEXTES_DECOR.autre.fr;
  let arrete = false;
  arret.addEventListener('click', () => { arrete = true; toile.remove(); arret.remove(); choisirDecor(true); try { localStorage.setItem(CLE_SANS_DECOR, '1'); } catch {} decorSaison(hero, saison, reduit, true); });
  // Dans le bandeau de saison (hauteur fixe : rien ne bouge), sinon dans un coin de la grande image.
  placer(arret);
  let W = 0, H = 0, rects = [], flocons = [], debut = 0, images = 0;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const mesurer = () => {
    const b = hero.getBoundingClientRect(); W = b.width; H = b.height;
    if (toile.width !== Math.round(W * dpr) || toile.height !== Math.round(H * dpr)) { toile.width = Math.round(W * dpr); toile.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Garde-fou : si l'en-tête a changé de taille parce que la toile a grandi (toile dans le flux), le décor est retiré tout de suite.
      if (toileAgrandit(H, hero.getBoundingClientRect().height)) { arrete = true; toile.remove(); arret.remove(); W = H = 0; return; } }
    // Tout ce qui porte du texte ou une image (titres, phrases, recherche, boutons, affiches), avec une marge.
    rects = [...hero.querySelectorAll('h1,h2,h3,p,li,a,button,label,.recherche,.etiquette,.collage img,img:not(.hero-photo)')].map((el) => el.getBoundingClientRect())
      .filter((r) => r.width && r.height).map((r) => ({ l: r.left - b.left - 12, r: r.right - b.left + 12, t: r.top - b.top - 10, b: r.bottom - b.top + 10 }));
    const z = zoneTexte(rects); if (z) rects.push(z);
  };
  const dessiner = (f, x, y, ang, alpha) => {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = ctx.strokeStyle = couleur;
    if (motif === 'flocon') {
      if (f.r < 3) { ctx.beginPath(); ctx.arc(0, 0, f.r * 0.7, 0, 6.283); ctx.fill(); }
      else { ctx.lineWidth = Math.max(1, f.r / 4); ctx.lineCap = 'round'; ctx.beginPath(); for (let k = 0; k < 6; k++) { const c = Math.cos(k * 1.0472), s = Math.sin(k * 1.0472); ctx.moveTo(0, 0); ctx.lineTo(c * f.r * 1.5, s * f.r * 1.5); ctx.moveTo(c * f.r, s * f.r); ctx.lineTo(c * f.r + (c * 0.5 - s * 0.45) * f.r * 0.6, s * f.r + (s * 0.5 + c * 0.45) * f.r * 0.6); } ctx.stroke(); }
    } else if (motif === 'etoile') { const r = f.r * 1.4; ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.quadraticCurveTo(0, 0, 0, r); ctx.quadraticCurveTo(0, 0, -r, 0); ctx.quadraticCurveTo(0, 0, 0, -r); ctx.fill(); }
    else if (motif === 'coeur') { const r = f.r * 1.3; ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(-r * 1.6, -r * 0.2, -r * 0.6, -r * 1.4, 0, -r * 0.4); ctx.bezierCurveTo(r * 0.6, -r * 1.4, r * 1.6, -r * 0.2, 0, r * 0.9); ctx.fill(); }
    else if (motif === 'note') { const r = f.r * 1.2; ctx.beginPath(); ctx.ellipse(0, r, r * 0.75, r * 0.55, -0.4, 0, 6.283); ctx.fill(); ctx.fillRect(r * 0.55, -r * 1.8, r * 0.28, r * 2.8); }
    else { const r = f.r * 1.6; ctx.beginPath(); ctx.moveTo(0, -r * 0.2); ctx.quadraticCurveTo(-r * 0.6, -r * 0.8, -r * 1.6, -r * 0.4); ctx.quadraticCurveTo(-r, 0, -r * 1.1, r * 0.5); ctx.quadraticCurveTo(-r * 0.5, r * 0.1, 0, r * 0.4); ctx.quadraticCurveTo(r * 0.5, r * 0.1, r * 1.1, r * 0.5); ctx.quadraticCurveTo(r, 0, r * 1.6, -r * 0.4); ctx.quadraticCurveTo(r * 0.6, -r * 0.8, 0, -r * 0.2); ctx.fill(); }
    ctx.restore();
  };
  // Seule la neige se pose ; les autres motifs s'effacent en arrivant en bas.
  const image = (t) => {
    ctx.clearRect(0, 0, W, H);
    for (const f of flocons) {
      const e = etatFlocon(f, t); if (t < f.delai) continue;
      let alpha = f.a * Math.min(1, distanceTexte(e.x, e.y, rects) / MARGE_DECOR);
      if (motif !== 'flocon') alpha *= 1 - Math.max(0, (t - f.delai) / f.chute - 0.75) * 4;
      if (alpha > 0.02 && e.y > -10) dessiner(f, e.x, e.y, e.angle, Math.min(1, alpha));
    }
  };
  mesurer();
  flocons = creerFlocons(innerWidth < 760 ? nTel : nOrdi, W, H);
  // Après la chute : on redessine la neige posée si la taille change (rotation du téléphone, recherche ouverte).
  let attente = 0;
  addEventListener('resize', () => { clearTimeout(attente); attente = setTimeout(() => { if (!debut || performance.now() - debut > DUREE_DECOR * 1000) { const w = W; mesurer(); flocons.forEach((f) => { f.x = f.x * W / (w || W); f.sol = H - f.bas; }); image(DUREE_DECOR + 1); } }, 150); });
  // pas de mouvement : la neige est déjà posée
  if (reduit) { image(DUREE_DECOR + 1); return; }
  const pas = (ts) => {
    if (!debut) debut = ts;
    const t = (ts - debut) / 1000;
    if (++images % 12 === 0) { const w = W, h = H; mesurer(); if (w !== W || h !== H) flocons.forEach((f) => { f.sol = H - f.bas; }); }
    // panel tour 21 : en-tête sorti de l'écran, la neige est posée d'un coup
    if (horsVue && !arrete) { image(DUREE_DECOR + 1); return; }
    if (arrete) return;
    image(t);
    if (t < DUREE_DECOR + 0.2) requestAnimationFrame(pas);
  };
  // Panel tour 21 (directeur : « le site est lent » sur téléphone) : l'animation (4,8 s, une image par trame) ne démarre qu'une fois
  // la page chargée, et s'arrête dès que l'en-tête quitte l'écran : le premier affichage et le défilement ne la portent plus.
  let horsVue = false;
  try { new IntersectionObserver((l) => { horsVue = !l[0].isIntersecting; }).observe(hero); } catch {}
  demarrerApresChargement(() => requestAnimationFrame(pas));
}
function demarrerApresChargement(f, doc = document, w = window) {
  const go = () => w.setTimeout(f, 250);
  if (doc.readyState === 'complete') go(); else w.addEventListener('load', go, { once: true });
}

// --- Textes courts écrits par le script, dans les 6 langues du site (08/12/2026 : it, es, zh et ar affichaient de l'anglais) ---
function langueCourte(doc = document) { const l = (doc.documentElement.lang || 'fr').slice(0, 2); return ['fr', 'en', 'it', 'es', 'zh', 'ar'].includes(l) ? l : 'fr'; }
const MOTS_VILLE = {
  adresses: { fr: ['adresse', 'adresses'], en: ['place', 'places'], it: ['locale', 'locali'], es: ['lugar', 'lugares'], zh: ['个地点', '个地点'], ar: ['مكان', 'أماكن'] },
  ouverts: { fr: ['ouvert', 'ouverts'], en: ['open', 'open'], it: ['aperto', 'aperti'], es: ['abierto', 'abiertos'], zh: ['家营业中', '家营业中'], ar: ['مفتوح', 'مفتوحة'] },
  fermes: { fr: 'fermés ce soir', en: 'closed tonight', it: 'chiusi stasera', es: 'cerrados esta noche', zh: '今晚不营业', ar: 'مغلقة الليلة' },
  fermesM: { fr: 'fermés maintenant', en: 'closed now', it: 'chiusi ora', es: 'cerrados ahora', zh: '现已打烊', ar: 'مغلقة الآن' },
};
function motVille(cle, n, L) {
  const m = MOTS_VILLE[cle][L] || MOTS_VILLE[cle].fr;
  if (typeof m === 'string') return m;
  return L === 'zh' ? `${n}${m[0]}` : `${n} ${n > 1 ? m[1] : m[0]}`;
}
// Compte à rebours discret de la fiche (panel tour 4) : jours et heures, ou heures et minutes le jour même ; jamais de secondes.
function texteRebours(r, [uj, uh, um] = ['j', 'h', 'min']) {
  const j = Math.floor(r / 864e5), h = Math.floor(r / 3600e3) % 24, m = Math.floor(r / 60e3) % 60, deux = (n) => String(n).padStart(2, '0');
  return j ? `${j} ${uj} ${deux(h)} ${uh}` : `${deux(h)} ${uh} ${deux(m)} ${um}`;
}
// Envoi de soirée (panel tour 4) : date, billetterie et affiche, une ligne par champ rempli (« Date de la soirée : … »).
// Panel tour 24 (organisateurs : « 2026-12-11 » dans le message copié) : une date est écrite en clair, dans la langue de la page
// (« vendredi 11 décembre 2026 ») ; le motif déjà repris en tête du message n'est pas répété.
function dateClaire(x, L = 'fr') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x)) return x;
  const loc = { fr: 'fr-FR', en: 'en-GB', it: 'it-IT', es: 'es-ES', zh: 'zh-CN', ar: 'ar' }[L] || 'fr-FR';
  try { return new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${x}T12:00:00Z`)); } catch { return x; }
}
function lignesExtra(f, motifEnTete = '') {
  const L = (f.ownerDocument?.documentElement?.lang || 'fr').slice(0, 2);
  return [...f.querySelectorAll('label.extra')].map((l) => { const c = l.querySelector('input, select, textarea'); let x = (c?.value || '').trim();
    if (c?.name === 'motif' && x && x === motifEnTete) return '';
    if (c?.type === 'date' || c?.name === 'date') x = dateClaire(x, L);
    return x ? `${l.querySelector('span').textContent} : ${x}` : ''; }).filter(Boolean);
}
// Objet du message : le motif choisi (« Corriger une fiche ») plutôt que l'objet général du formulaire (« Demande de partenariat »).
function objetForm(f) { const m = f.elements?.motif; return (m && m.value && m.selectedOptions?.[0]?.textContent.trim()) || f.dataset.objet; }
// Panel tour 26 (organisateurs) : ?motif=avant / premium / partenaire ne présélectionnaient rien : noms courants acceptés.
const ALIAS_MOTIFS = { premium: 'avant', partenaire: 'avant', partenariat: 'avant', promo: 'avant', pub: 'avant', mise_en_avant: 'avant', corriger: 'fiche', correction: 'fiche', organisateur: 'orga', ajouter: 'ajout', annulee: 'annule' };
function cleMotif(brut) { const c = String(brut || '').trim().toLowerCase().replace(/-/g, '_'); return /^[a-z_]{3,14}$/.test(c) ? (ALIAS_MOTIFS[c] || c) : ''; }
// Panel tour 26 (organisateurs : « Indique ton nom » alors que le nom était rempli ; « Corriger une fiche » avec un message vide
// accepté) : le premier champ qui manque, [message à dire, champ à viser], ou null. Un motif suffit, sauf les motifs « Corriger… »
// (aPreciser) : sans message, Teufy ne sait pas quoi corriger.
// Panel tour 31 (organisateurs : « Je suis l'organisateur » avec la soirée, la date et la billetterie déjà remplies depuis la fiche) : la soirée
// est identifiée, le message devient facultatif (soiree : nom ou date de la soirée rempli).
function champManquant({ nom = '', message = '', motif = '', aPreciser = [], soiree = '' } = {}) {
  if (!String(nom).trim()) return ['nom', 'nom'];
  if (motif === 'orga' && String(soiree).trim()) return null;
  // Panel tour 27 : « Je suis l'organisateur » (orga) sans message : son propre message (dire ce qu'il veut faire).
  if (!String(message).trim() && (!motif || aPreciser.includes(motif))) return [motif === 'orga' ? 'orga' : motif ? 'correction' : 'message', 'message'];
  return null;
}
// Panel tour 24 (concurrents : trous de 340 à 400 px sous La Spicy / Je-Dis-Techno et Shaï Hulud / Honey, accueil sur ordinateur) :
// la grille tassée en colonnes posait chaque carte sous la colonne la plus courte, dans l'ordre, et laissait le bas des colonnes
// très inégal. planGrille choisit la répartition des cartes d'un jour (et, au besoin, une carte en grand format sur toute la largeur
// en bas) qui égalise le bas des colonnes ; le petit écart restant est comblé en agrandissant la zone d'affiche des dernières cartes
// (fond flou de l'affiche ou billet typographique, jamais une carte crème étirée), au plus `cap` px par carte. Rien n'est inventé ni
// retiré ; l'ordre du document (clavier, lecteur d'écran) ne change pas. Pure : testée sans navigateur (tests/panel24-pages).
// cartes : [{ h, hLarge, cap }] (hauteur naturelle, hauteur en grand format, agrandissement possible) ; rend la position de chacune.
function planGrille(cartes, cols, ecart = 24) {
  const n = cartes.length;
  const hL = (c, k) => (c.hLarge && typeof c.hLarge === 'object' ? c.hLarge[k] || 0 : k === cols ? c.hLarge || 0 : 0);
  // large = [indice, 1re colonne, nombre de colonnes] : la carte en grand format, en bas des colonnes qu'elle couvre.
  const evaluer = (col, L) => {
    const [li, la, lk] = L || [-1, 0, 0];
    const bas = Array(cols).fill(0), nb = Array(cols).fill(0), cap = Array(cols).fill(0), der = Array(cols).fill(-1);
    for (let i = 0; i < n; i++) { if (i === li) continue; const c = col[i]; bas[c] += (nb[c] ? ecart : 0) + cartes[i].h; nb[c]++; cap[c] += cartes[i].cap || 0; der[c] = i; }
    const couvre = (c) => li >= 0 && c >= la && c < la + lk;
    const besoin = Array(cols).fill(0);
    let fin = bas.slice(), reste = 0;
    if (li >= 0) { const T = Math.max(...bas.slice(la, la + lk)); for (let c = la; c < la + lk; c++) { besoin[c] = T - bas[c]; fin[c] = T + ecart + hL(cartes[li], lk); } }
    const M = Math.max(...fin);
    // au-dessus du grand format, les colonnes couvertes grandissent ensemble
    for (let c = 0; c < cols; c++) { if (!nb[c] && !couvre(c) && n < cols) continue; if (couvre(c)) besoin[c] += M - fin[c]; else besoin[c] = M - fin[c]; }
    const grandir = Array(n).fill(0); let somme = 0;
    for (let c = 0; c < cols; c++) { const d = besoin[c]; if (!d) continue; const pris = Math.min(d, cap[c]); reste = Math.max(reste, d - pris); somme += pris;
      // l'agrandissement est réparti sur les cartes de la colonne, selon ce que chacune peut prendre
      if (pris > 0) { let r = pris; for (let i = 0; i < n; i++) if (i !== li && col[i] === c && cartes[i].cap > 0) { const p = Math.min(cartes[i].cap, Math.floor(pris * cartes[i].cap / cap[c])); grandir[i] = p; r -= p; }
        for (let i = 0; i < n && r > 0; i++) if (i !== li && col[i] === c) { const p = Math.min(r, cartes[i].cap - grandir[i]); grandir[i] += p; r -= p; } }
    }
    // positions avec les cartes agrandies
    const top = Array(n).fill(0), b2 = Array(cols).fill(0), nb2 = Array(cols).fill(0);
    for (let i = 0; i < n; i++) { if (i === li) continue; const c = col[i]; top[i] = b2[c] + (nb2[c] ? ecart : 0); b2[c] = top[i] + cartes[i].h + grandir[i]; nb2[c]++; }
    if (li >= 0) top[li] = Math.max(...b2.slice(la, la + lk)) + ecart;
    // ordre de lecture (haut puis gauche) le plus proche possible de l'ordre des dates
    const colDe = (i) => (i === li ? la : col[i]);
    const lecture = [...Array(n).keys()].sort((a, b) => (top[a] - top[b]) || (colDe(a) - colDe(b)));
    let inv = 0; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (lecture[a] > lecture[b]) inv++;
    return { col: col.map((c, i) => (i === li ? la : c)), top, large: li, largeDe: la, largeSur: lk, grandir, trou: reste, cout: reste * 1e4 + somme + inv * 40 };
  };
  const glouton = (L) => { const li = L ? L[0] : -1, bas = Array(cols).fill(0), col = Array(n).fill(0); for (let i = 0; i < n; i++) { if (i === li) continue; const c = bas.indexOf(Math.min(...bas)); col[i] = c; bas[c] += cartes[i].h + ecart; } return evaluer(col, L); };
  let best = glouton(null);
  if (n < 2 || cols < 2) return best;
  const essayer = (p) => { if (p.cout < best.cout) best = p; };
  // Grand format possible pour une carte qui n'est pas de la 1re rangée (les premières soirées restent en tête), sur 2 colonnes ou plus.
  const choix = [null];
  for (let i = cols; i < n; i++) for (let k = 2; k <= cols; k++) if (hL(cartes[i], k) > 0) for (let a = 0; a + k <= cols; a++) choix.push([i, a, k]);
  for (const L of choix) {
    const li = L ? L[0] : -1, reste = [...Array(n).keys()].filter((i) => i !== li);
    if (L) essayer(glouton(L));
    // au-delà, recherche locale depuis la répartition gloutonne (déplacer ou échanger deux cartes)
    if (reste.length > 8) {
      if (L && L[2] !== cols) continue;
      let cur = glouton(L);
      for (let tour = 0; tour < 40; tour++) { let mieux = null;
        for (const i of reste) for (let c = 0; c < cols; c++) if (c !== cur.col[i]) { const col = cur.col.slice(); col[i] = c; const p = evaluer(col, L); if (p.cout < (mieux || cur).cout) mieux = p; }
        for (const i of reste) for (const j of reste) if (i < j && cur.col[i] !== cur.col[j]) { const col = cur.col.slice(); [col[i], col[j]] = [col[j], col[i]]; const p = evaluer(col, L); if (p.cout < (mieux || cur).cout) mieux = p; }
        if (!mieux) break; cur = mieux; }
      essayer(cur); continue;
    }
    const col = Array(n).fill(0), k = reste.length;
    for (let m = 0; m < cols ** k; m++) { let x = m; for (const i of reste) { col[i] = x % cols; x = Math.floor(x / cols); }
      // symétrie : la 1re carte toujours dans la 1re colonne
      if (col[reste[0]] !== 0) continue;
      essayer(evaluer(col, L));
    }
  }
  return best;
}
// Encadré « pas de soirée annoncée ce soir » (accueil et Ce soir seulement) : une vraie réponse, jamais un chiffre inventé.
const TEXTES_PAS_CE_SOIR = {
  fr: { titre: 'Pas de soirée annoncée ce soir.', ouverts: (n) => `${n} ${n > 1 ? 'boîtes et bars sont ouverts ou ouvrent' : 'boîte ou bar est ouvert ou ouvre'} ce soir.`, lien: 'Voir les clubs et bars ouverts ce soir', prochaine: 'Prochaine soirée :', ouvertsTitre: 'Ouverts ce soir', tous: 'Tous les lieux ouverts ce soir' },
  en: { titre: 'No party listed tonight.', ouverts: (n) => `${n} ${n > 1 ? 'clubs and bars are open or opening' : 'club or bar is open or opening'} tonight.`, lien: 'See the clubs and bars open tonight', prochaine: 'Next party:', ouvertsTitre: 'Open tonight', tous: 'All places open tonight' },
  it: { titre: 'Nessuna serata annunciata stasera.', ouverts: (n) => `${n} ${n > 1 ? 'discoteche e bar sono aperti o aprono' : 'discoteca o bar è aperto o apre'} stasera.`, lien: 'Vedi discoteche e bar aperti stasera', prochaine: 'Prossima serata:', ouvertsTitre: 'Aperti stasera', tous: 'Tutti i locali aperti stasera' },
  es: { titre: 'No hay fiesta anunciada esta noche.', ouverts: (n) => `${n} ${n > 1 ? 'discotecas y bares están abiertos o abren' : 'discoteca o bar está abierto o abre'} esta noche.`, lien: 'Ver discotecas y bares abiertos esta noche', prochaine: 'Próxima fiesta:', ouvertsTitre: 'Abiertos esta noche', tous: 'Todos los locales abiertos esta noche' },
  zh: { titre: '今晚暂无已公布的派对。', ouverts: (n) => `今晚有 ${n} 家夜店和酒吧营业或即将开门。`, lien: '查看今晚营业的夜店和酒吧', prochaine: '下一场派对：', ouvertsTitre: '今晚营业', tous: '今晚营业的全部场所' },
  ar: { titre: 'لا توجد حفلة معلنة الليلة.', ouverts: (n) => `${n} من النوادي والحانات مفتوحة أو تفتح الليلة.`, lien: 'شاهد النوادي والحانات المفتوحة الليلة', prochaine: 'الحفلة القادمة:', ouvertsTitre: 'مفتوحة الليلة', tous: 'كل الأماكن المفتوحة الليلة' },
};
// Contrôle terrain 09/12 : ville choisie sans soirée à venir : les soirées montrées sont ailleurs, et le titre le dit.
const AILLEURS_COTE = { fr: 'Pas de soirée annoncée à {v} : les prochaines ailleurs sur la Côte', en: 'No party listed in {v}: the next ones elsewhere on the Riviera', it: 'Nessuna serata annunciata a {v}: le prossime altrove in Costa Azzurra', es: 'No hay fiesta anunciada en {v}: las próximas en otros lugares de la Costa Azul', zh: '{v}暂无已公布的派对：蔚蓝海岸其他地方接下来的派对', ar: 'لا توجد حفلة معلنة في {v}: الحفلات القادمة في أماكن أخرى من الكوت دازور' };
const texteAilleurs = (L, v) => tx(AILLEURS_COTE, L).replace('{v}', v);
// Contrôle terrain 09/12 : premier champ lien (type url) ou date (type date) rempli mais invalide, ou date passée. auj : AAAA-MM-JJ.
const DATE_PASSEE = { fr: 'Cette date est déjà passée.', en: 'This date has already passed.', it: 'Questa data è già passata.', es: 'Esta fecha ya ha pasado.', zh: '该日期已过。', ar: 'هذا التاريخ قد مضى.' };
const LIEN_INVALIDE = { fr: 'Colle un lien complet qui commence par https://', en: 'Paste a full link starting with https://', it: 'Incolla un link completo che inizia con https://', es: 'Pega un enlace completo que empiece por https://', zh: '请粘贴以 https:// 开头的完整链接', ar: 'الصق رابطًا كاملًا يبدأ بـ https://' };
function champInvalide(f, auj, L = 'fr') {
  for (const c of f.querySelectorAll('input[type="url"], input[type="date"]')) {
    const val = String(c.value || '').trim(); c.setCustomValidity?.('');
    if (!val) continue;
    if (c.type === 'url' && !/^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}/i.test(val)) { c.setCustomValidity?.(LIEN_INVALIDE[L] || LIEN_INVALIDE.fr); return c; }
    if (c.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(val) || val < auj)) { c.setCustomValidity?.(DATE_PASSEE[L] || DATE_PASSEE.fr); return c; }
  }
  return null;
}
const PROCHAINES_SOIREES = { fr: 'Pas de soirée ce soir : les prochaines', en: 'No party tonight: the next ones', it: 'Nessuna serata stasera: le prossime', es: 'Ninguna fiesta esta noche: las próximas', zh: '今晚没有派对：接下来的派对', ar: 'لا حفلة الليلة: الحفلات القادمة' };
// 09/12/2026 (panel tour 10 : à 2 h 19 le mercredi, la soirée du mercredi soir était annoncée sous « No party tonight: the
// next ones » avec la date du jour) : entre minuit et 6 h, la nuit en cours compte comme « ce soir » ; une soirée du jour
// même (au calendrier) est donc « plus tard aujourd'hui », pas « la prochaine après ce soir ».
const PLUS_TARD_AUJ = { fr: "Plus tard aujourd'hui : les prochaines soirées", en: 'Later today: the next parties', it: 'Più tardi oggi: le prossime serate', es: 'Más tarde hoy: las próximas fiestas', zh: '今天稍晚：接下来的派对', ar: 'لاحقًا اليوم: الحفلات القادمة' };
function titreSuite(L, maintenant, premierJour) {
  const jour = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
  // entre minuit et 6 h (heure de Paris)
  const nuit = jour(new Date(maintenant - 6 * 3600e3)) !== jour(new Date(maintenant));
  const T = nuit && premierJour === jour(new Date(maintenant)) ? PLUS_TARD_AUJ : PROCHAINES_SOIREES;
  return T[L] || T.fr;
}
// Panel tour 3 (08/12/2026) : un soir sans soirée, le titre de l'accueil promettait encore « ce soir » (« Where to party
// tonight »). Il dit « cette semaine » s'il y a une soirée dans les 7 jours, sinon une question sans moment.
const H1_SANS_SOIR = {
  fr: ["Où sortir cette semaine sur la <em>Côte d'Azur</em>&nbsp;?", "Où sortir sur la <em>Côte d'Azur</em>&nbsp;?"],
  en: ['Where to party this week on the <em>French Riviera</em>?', 'Where to party on the <em>French Riviera</em>?'],
  it: ['Dove uscire questa settimana in <em>Costa Azzurra</em>?', 'Dove uscire in <em>Costa Azzurra</em>?'],
  es: ['¿Dónde salir esta semana en la <em>Costa&nbsp;Azul</em>?', '¿Dónde salir en la <em>Costa&nbsp;Azul</em>?'],
  zh: ['本周在<em>蔚蓝海岸</em>去哪里玩？', '在<em>蔚蓝海岸</em>去哪里玩？'],
  ar: ['أين تسهر هذا الأسبوع على <em>الكوت دازور</em>؟', 'أين تسهر على <em>الكوت دازور</em>؟'],
};
// Pistes quand une recherche ne trouve aucune soirée (panel tour 8) : Ce soir, Toutes les soirées, puis deux styles.
const PISTES_RECHERCHE = { fr: ['Ce soir', 'Toutes les soirées', 'Rap', 'Latino'], en: ['Tonight', 'All parties', 'Rap', 'Latin'], it: ['Stasera', 'Tutte le serate', 'Rap', 'Latino'], es: ['Esta noche', 'Todas las fiestas', 'Rap', 'Latino'], zh: ['今晚', '全部派对', '说唱', '拉丁'], ar: ['الليلة', 'كل السهرات', 'راب', 'لاتيني'] };
const h1SansSoir = (L, cetteSemaine) => (H1_SANS_SOIR[L] || H1_SANS_SOIR.fr)[cetteSemaine ? 0 : 1];
// 08/12/2026 (panel tour 2, P0) : avec des lieux ouverts ce soir (`lieux` = HTML de cartes déjà calculées à l'heure de Paris),
// la réponse vient d'abord (« Ouverts ce soir » + photos, noms, villes, horaires), le message honnête en petit à la fin.
// Panel tour 16 (jeunes : /ce-soir/ disait deux fois qu'il n'y a pas de soirée) : `dejaDit` quand le titre « Pas de soirée ce soir :
// les prochaines » est déjà affiché : l'encadré ne redit pas « Pas de soirée annoncée ce soir », il donne seulement les lieux ouverts.
function htmlPasCeSoir(L, { ouverts = null, lienLieux, prochaine = null, lieux = [], dejaDit = false }, echap) {
  const t = TEXTES_PAS_CE_SOIR[L] || TEXTES_PAS_CE_SOIR.fr;
  const phrase = ouverts > 0 ? ` ${t.ouverts(ouverts)}` : '';
  if (dejaDit && !lieux.length) return `${phrase ? `<span class="pcs-titre">${phrase.trim()}</span>` : ''}<span class="pcs-actions"><a class="bouton petit" href="${echap(lienLieux)}">${t.lien}</a>${prochaine ? `<a class="pcs-prochaine" href="${echap(prochaine.url)}"><b>${t.prochaine}</b><bdi>${echap(prochaine.nom)}</bdi>${prochaine.quand ? ` · <bdi>${echap(prochaine.quand)}</bdi>` : ''}</a>` : ''}</span>`;
  const proch = prochaine ? `<a class="pcs-prochaine" href="${echap(prochaine.url)}"><b>${t.prochaine}</b><bdi>${echap(prochaine.nom)}</bdi>${prochaine.quand ? ` · <bdi>${echap(prochaine.quand)}</bdi>` : ''}</a>` : '';
  // Panel tour 18 (jeunes : « Pas de soirée annoncée ce soir » relégué en petite ligne grise de 13 px sous les bars, 1 s de plus pour
  // comprendre) : la réponse redevient le titre du bloc, lisible tout de suite ; les lieux ouverts viennent juste dessous.
  if (lieux.length) return `<p class="pcs-alerte">${t.titre}</p><p class="pcs-h">${t.ouvertsTitre}</p><div class="pcs-lieux">${lieux.join('')}</div><span class="pcs-actions"><a class="bouton petit" href="${echap(lienLieux)}">${t.tous}</a>${proch}</span>`;
  return `<span class="pcs-titre">${t.titre}${phrase}</span><span class="pcs-actions"><a class="bouton petit" href="${echap(lienLieux)}">${t.lien}</a>${proch}</span>`;
}
// Lieux de la source cachée de l'accueil, ouverts ou qui ouvrent ce soir (statut calculé par le script), les ouverts d'abord.
// 08/12/2026 (panel tour 3) : à statut égal, Nice d'abord (Monaco et Toulon passaient avant, dans l'ordre de la source) ;
// avec une ville choisie dans les filtres, seulement les lieux de cette ville (le bloc ne disparaît plus).
// Panel tour 26 (jeunes : à 11 h 30, Les Incompris, lounge de Menton « ouvert maintenant », 2e avant Le Kosma) : en journée
// (heure de Paris de 6 h à 18 h, quand on prépare sa soirée), les lieux de nuit (data-nuit : « club », ou « 1 » pour un bar qui
// ferme à 2 h ou plus tard) d'abord, puis Nice, puis les clubs, puis le statut ; le soir, les lieux ouverts d'abord, comme avant. `heure` : heure de Paris (0 à 23).
const enJournee = (heure) => heure >= 6 && heure < 18;
// Panel tour 27 (jeunes : l'accueil disait « Pas de soirée annoncée ce soir » mercredi, la recherche « ce soir » donnait La Spicy, datée
// jeudi 10 « minuit », qui commence en fait vendredi 11 à 0 h : la nuit de jeudi) : une seule règle partout, sur l'heure de début réelle
// (debut, en ms) : « ce soir » = ce qui commence entre 17 h et 6 h (heure de Paris) pendant la nuit en cours (auj : AAAA-MM-JJ).
const jourParisMs = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(ms));
const soireeDeCeSoir = (debut, auj) => { if (!Number.isFinite(debut)) return false; const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(new Date(debut));
  return (h >= 17 || h < 6) && jourParisMs(debut - 6 * 3600e3) === auj; };
function lieuxOuvertsSource(doc, n = 6, villes = null, heure = 21) {
  const RANG = { soiree: 0, ouvert: 0, bientot: 1 };
  const tete = (x) => (x.dataset.ville === 'nice' ? 0 : 1), nuit = (x) => (x.dataset.nuit ? 0 : 1), club = (x) => (x.dataset.nuit === 'club' ? 0 : 1);
  const ordre = enJournee(heure) ? (a, b) => nuit(a) - nuit(b) || tete(a) - tete(b) || club(a) - club(b) || RANG[a.dataset.statut] - RANG[b.dataset.statut]
    : (a, b) => RANG[a.dataset.statut] - RANG[b.dataset.statut] || tete(a) - tete(b);
  return [...doc.querySelectorAll('#soir-lieux-source .fiche-lieu')]
    .filter((x) => x.dataset.statut in RANG && (!villes || !villes.size || villes.has(x.dataset.ville)))
    .sort(ordre).slice(0, n).map((x) => x.outerHTML);
}
const heureParisMaintenant = () => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
const MIN_OUVERTS = 2;
const assezDeLieux = (l) => (l.length >= MIN_OUVERTS ? l : []);
// Panel tour 15 (jeunes : « Prochaine soirée : Gare Croisette » répétait la 1re carte juste en dessous) : la ligne n'est gardée que
// si la soirée annoncée n'est pas déjà la 1re carte visible de la liste.
// Panel tour 21 (directeur : « le six » proposait les lieux de Six-Fours avant la boîte « Le Six » de Nice) : un nom de lieu exact passe
// avant un nom qui commence par la recherche, puis avant un mot trouvé ailleurs (ville, description). 0, 1 ou 2.
function rangNom(n, q) {
  const f = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(le|la|les|l|the|il|el)\s+/, '');
  const a = f(n), b = f(q); if (!b) return 2;
  return a === b ? 0 : a.startsWith(`${b} `) ? 1 : 2;
}
function masquerFermes(doc) {
  doc.querySelectorAll('[data-ouverts-seuls]').forEach((g) => {
    const l = [...g.querySelectorAll(':scope > .fiche-lieu')];
    for (const x of l) x.hidden = x.dataset.statut === 'ferme';
    const sec = g.closest('section'); if (sec) sec.hidden = !l.some((x) => !x.hidden);
  });
}
const prochaineUtile = (prochaine, premiereUrl) => (prochaine && prochaine.url !== premiereUrl ? prochaine : null);
// Panel tour 15 (jeunes : /ce-soir/ affichait « Boîtes de nuit · 0 » un mercredi) : le prochain jour où au moins une boîte ouvre,
// d'après les horaires déjà relevés (j : 1 = lundi … 7 = dimanche) ou une soirée datée du lieu. Écart en jours (1 à 7), sinon null.
// Contrôle terrain 09/12 (La Seyne : « Boîtes de nuit · rouvrent demain » alors que No Stresss est fermé hors saison) : un lieu hors
// saison (saison publiée, mmjj = jour du calendrier « MM-JJ ») ne compte pas.
function prochainJourOuverture(lieux, jour, auj = '', mmjj = '') {
  let best = null;
  for (const { plages: pl0 = [], soirs = [], saison = null } of lieux) {
    // une soirée datée du lieu compte toujours
    const plages = saison && mmjj && dansSaisonDe(saison, mmjj) === false ? [] : pl0;
    for (let k = 1; k <= 7; k++) { const j = ((jour - 1 + k) % 7) + 1; if (plages.some((p) => (p.j || []).includes(j))) { if (best === null || k < best) best = k; break; } }
    for (const s of soirs) { const d = String(s?.[0] || ''); if (auj && d > auj) { const k = Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${auj}T12:00:00Z`)) / 864e5); if (k >= 1 && k <= 7 && (best === null || k < best)) best = k; } }
  }
  return best;
}
const ROUVRENT = { fr: (j) => `rouvrent ${j}`, en: (j) => `reopen ${j}`, it: (j) => `riaprono ${j}`, es: (j) => `reabren el ${j}`, zh: (j) => `${j}重新营业`, ar: (j) => `تفتح ${j}` };
// Panel tour 15 (recherche « rap nice », listes à thème : vignettes sans affiche en tête) : pendant une recherche, dans chaque
// journée, les soirées avec une vraie affiche d'abord, puis l'ordre d'origine (heures) ; sans recherche, l'ordre d'origine.
// Panel tour 24 : st = rang de style (rangStyle : le genre affiché correspond à la recherche d'abord), avant tout le reste.
const ordreRecherche = (cartes, recherche) => cartes.map((c, i) => [c, i]).sort((a, b) => ((a[0].st || 0) - (b[0].st || 0)) || (recherche ? Number(!!a[0].sans) - Number(!!b[0].sans) : 0) || (a[0].rang ?? a[1]) - (b[0].rang ?? b[1])).map(([c]) => c);
// Accueil (toutes langues) : d'après l'adresse canonique de la page.
function estAccueil(doc) { let u = ''; try { u = new URL(doc.querySelector('link[rel="canonical"]')?.href || doc.location.href).pathname; } catch { u = ''; } return /^\/((en|it|es|zh|ar)\/?)?(index\.html)?$/.test(u); }
// Panel tour 13 (jeunes : « neige et bouton Couper la neige sur toutes les pages, fait site de mairie ») : le décor de saison
// (et donc son bouton) seulement sur l'accueil et sur la page de la saison (celle du bandeau « Noël · Toutes les soirées »).
function pageDecor(doc) {
  if (estAccueil(doc)) return true;
  const a = doc.querySelector('.bandeau-saison:not(.bandeau-nouveau)'); if (!a) return false;
  const chemin = (h) => { try { return new URL(h, doc.location.href).pathname.replace(/index\.html$/, '').replace(/\/?$/, '/'); } catch { return ''; } };
  const ici = chemin(doc.querySelector('link[rel="canonical"]')?.href || doc.location.href), saison = chemin(a.getAttribute('href') || '');
  return !!ici && ici === saison;
}
// Panel tour 13 (curieux, page « Manger tard » : « Open now · until 7 pm » sur Multari à 15 h) : sur une adresse de nuit,
// la pastille « Ouvert » ne s'affiche qu'entre 22 h et 6 h (min = minutes depuis minuit, 1440 et plus entre minuit et 6 h).
const VT = (x) => !x.classList.contains('hors-ville') && !x.classList.contains('hors-type');
const lireSaison = (v) => { if (!v) return null; if (v === '1') return true; try { return JSON.parse(v); } catch { return true; } };
const OUV = (x) => ['ouvert', 'soiree', 'bientot'].includes(x.dataset.statut);
function pastilleNuit(estTard, cls, min) { return !estTard || cls !== 'ouvert' || min >= 1320; }
// Panel tour 22 (curieux, 9 h 26 : « Opens tonight at 11 am », « Ouvre ce soir à 11h ») : une ouverture avant 17 h n'est pas
// « ce soir » : « Ouvre à 11h » (clé ouvreAJour) ; « ce soir » seulement à partir de 17 h (de = minutes depuis minuit).
function cleOuverture(de) { return de < 17 * 60 ? 'ouvreAJour' : 'ouvreA'; }
// Panel tour 23 (jeunes : « bar ouvert tard Cannes », « boite ce soir nice » : lieux sans heure, pas filtrés sur ce soir) : le statut d'un
// lieu ce soir, d'après ses horaires publiés (même calcul pour les fiches des pages et pour la couche de la loupe). Jamais deviné :
// sans horaires, cls = '' (inconnu). Rend { cls: 'ouvert' | 'bientot' | 'ferme' | 'soiree' | '', cle (texte à afficher), h (heure), fin (minutes) }.
const JOUR_ISO = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
function instantParis(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  let jour = JOUR_ISO[p.weekday], min = +p.hour * 60 + +p.minute;
  // entre minuit et 6 h : c'est encore « ce soir »
  if (min < 360) { jour = jour === 1 ? 7 : jour - 1; min += 1440; }
  const mmjj = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit' }).format(new Date(ms)).replace('/', '-');
  return { jour, min, mmjj };
}
// contrôle terrain 09/12 : ancien index
const enMinutes = (h) => { if (/^(minuit|midnight)$/i.test(String(h).trim())) return 0; const [a, b] = String(h).replace('h', ':').split(':').map(Number); return a * 60 + (b || 0); };
// Heure d'un horaire (« 02:00 ») dans le format de la langue : « 2h » en français, « 2 am » en anglais, « 02:00 » ailleurs, « minuit ».
// panel tour 23 : minuit, un seul mot
// terrain 16/12
const accMin = (x) => (x + '').replace(/\balle mezzanotte\b/g, 'a mezzanotte').replace(/\blas medianoche\b/g, 'la medianoche');
function heureLangue(h, LG) { if (/^(00:00|23:5[5-9]|24:00|minuit|midnight)$/i.test(String(h).trim())) return ({ fr: 'minuit', en: 'midnight', it: 'mezzanotte', es: 'medianoche', zh: '午夜', ar: 'منتصف الليل' })[LG] || 'minuit';
  if (LG === 'fr') return h.replace(/^0/, '').replace(':00', 'h').replace(':', 'h');
  const [H, M] = h.split(':').map(Number);
  return LG === 'en' ? `${H % 12 || 12}${M ? `:${String(M).padStart(2, '0')}` : ''} ${H < 12 ? 'am' : 'pm'}` : `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`; }
const TEXTE_H24 = { fr: 'Ouvert 24 h/24', en: 'Open 24/7', it: 'Aperto 24 ore su 24', es: 'Abierto 24 horas', zh: '24小时营业', ar: 'مفتوح 24 ساعة' };
function texteStatutLieu(r, T, LG) {
  if (!r.cle) return '';
  if (r.cle === 'h24') return TEXTE_H24[LG] || TEXTE_H24.fr;
  if (r.cle === 'horsSaison') return T.horsSaison || T.fermeCeSoir || '';
  if (r.cle === 'fermeMaint' || r.cle === 'fermeCeSoir') return T[r.cle] || '';
  return accMin((T[r.cle] || (r.cle === 'ouvreAJour' ? T.ouvreA : '') || '{h}').replace('{h}', heureLangue(r.h, LG)));
}
// true : en saison (ou pas de saison) ; null : saisonnier sans dates, en été ; false : hors saison.
const dansSaisonDe = (saison, mmjj) => (!saison ? true : saison === true ? (+mmjj.slice(0, 2) >= 5 && +mmjj.slice(0, 2) <= 9 ? null : false) : (saison.de <= saison.a ? mmjj >= saison.de && mmjj <= saison.a : mmjj >= saison.de || mmjj <= saison.a));
// Contrôle terrain 09/12 (305 Vice Club, OSM « We-Su 00:00-07:00 » : « Fermé maintenant » à 15 h et 23 h 30, puis ouvert à minuit) :
// une plage qui commence à 00:00 (hors 24 h/24) est la nuit de la VEILLE : elle devient « 24:00 » la veille (comme Bisous Bisous).
const plagesMinuit = (plages) => plages && plages.map((x) => (x.de === '00:00' && x.a !== '24:00' && x.a !== '00:00' ? { ...x, j: (x.j || []).map((k) => (k === 1 ? 7 : k - 1)), de: '24:00' } : x));
function statutLieu({ plages = null, saison = null, soir = null } = {}, { jour, min, mmjj }) {
  plages = plagesMinuit(plages);
  let r = { cls: '', cle: '', h: '', fin: null };
  const dansSaison = dansSaisonDe(saison, mmjj);
  // 02/12/2026 (contrôle terrain) : plusieurs plages le même jour (midi et soir) : celle en cours, sinon la prochaine, sinon la dernière.
  const bornes = (x) => { const d = enMinutes(x.de); let f = enMinutes(x.a); if (f <= d) f += 1440; return [d, f]; };
  const pl = dansSaison !== false && plages && (() => { const l = plages.filter((x) => x.j.includes(jour)); if (l.length < 2) return l[0];
    return l.find((x) => { const [d, f] = bornes(x); return min >= d && min < f; }) || l.filter((x) => min < bornes(x)[0]).sort((x, y) => bornes(x)[0] - bornes(y)[0])[0] || l[l.length - 1]; })();
  if (dansSaison === false && saison !== true) r = { cls: 'ferme', cle: 'horsSaison', h: '', fin: null };
  // Lot vérité (09/12/2026, Amazónico Monte-Carlo fermé pour l'hiver sans rien l'indiquer) : saisonnier sans dates publiées, hors
  // été : on ne dit ni ouvert ni fermé, on prévient que l'ouverture n'est pas garantie (aucune date inventée).
  else if (dansSaison === false) r = { cls: 'ferme', cle: 'horsSaisonFlou', h: '', fin: null };
  else if (pl) {
    const [de, a] = bornes(pl);
    if (pl.de === '00:00' && pl.a === '24:00') r = { cls: 'ouvert', cle: 'h24', h: '', fin: 2880 };
    else if (min < de) r = { cls: 'bientot', cle: cleOuverture(de), h: pl.de, fin: a };
    // T-D-01 : plages qui se suivent fusionnées
    else if (min < a) { let p = pl, f = a, q; while (f <= 1440 && (q = plages.find((x) => x.j.includes(jour) && enMinutes(x.de) === f))) [p, f] = [q, bornes(q)[1]]; r = { cls: 'ouvert', cle: 'ouvertJusqua', h: p.a, fin: f }; }
    else r = { cls: 'ferme', cle: 'fermeMaint', h: '', fin: null };
  } else if (plages && dansSaison !== false) r = { cls: 'ferme', cle: 'fermeCeSoir', h: '', fin: null };
  // Entre minuit et 6 h, la journée d'aujourd'hui a peut-être déjà commencé (boulangerie ouverte dès 4 h le samedi :
  // vue comme « fermée » avec les horaires de la veille, 18/11/2026). On regarde aussi les horaires du vrai jour.
  if (plages && dansSaison !== false && r.cls !== 'ouvert' && min >= 1440) {
    const vrai = jour === 7 ? 1 : jour + 1, m2 = min - 1440, p2 = plages.find((x) => x.j.includes(vrai));
    if (p2) { const [de2, a2] = bornes(p2); if (m2 >= de2 && m2 < a2) r = { cls: 'ouvert', cle: 'ouvertJusqua', h: p2.a, fin: a2 + 1440 }; }
  }
  // Entre 6 h et la fin d'une nuit qui a commencé la veille (after jusqu'à 7 h) : encore ouvert.
  if (plages && dansSaison !== false && r.cls !== 'ouvert' && min < 1440) {
    const veille = jour === 1 ? 7 : jour - 1, p0 = plages.find((x) => x.j.includes(veille) && bornes(x)[1] > 1440 + min && bornes(x)[0] <= 1440 + min);
    if (p0) r = { cls: 'ouvert', cle: 'ouvertJusqua', h: p0.a, fin: bornes(p0)[1] - 1440 };
  }
  if (soir && r.cls !== 'ouvert') r = { cls: 'soiree', cle: 'soireeA', h: soir[1], fin: r.fin };
  return r;
}
// Adresses de nuit triées : celles qui ferment à 2 h ou plus tard d'abord (data-ferme : minutes après minuit par jour).
function fermeTard(el) { try { return Math.max(0, ...Object.values(JSON.parse(el.dataset.ferme || '{}')).map(Number)) >= 120; } catch { return false; } }
// Proposition de langue : navigateur en en/it/es/zh/ar (et pas en français) sur une page française qui existe dans cette langue.
const TEXTES_LANGUE = { en: ['This page exists in English', 'View', 'Close'], it: ['Questa pagina esiste in italiano', 'Apri', 'Chiudi'], es: ['Esta página existe en español', 'Ver', 'Cerrar'], zh: ['本页面有中文版', '查看', '关闭'], ar: ['هذه الصفحة متوفرة بالعربية', 'عرض', 'إغلاق'] };
// 09/12/2026 (panel tour 10 : rien pour un navigateur en allemand, néerlandais, russe ou portugais, l'Erasmus allemand restait
// sur le français) : navigateur ni en français ni dans une langue du site : on propose l'anglais.
function langueProposee(langPage, langues) {
  if (!String(langPage || '').startsWith('fr')) return null;
  const l = (langues || []).filter(Boolean);
  for (const x of l) { const c = String(x).toLowerCase().slice(0, 2); if (c === 'fr') return null; if (TEXTES_LANGUE[c]) return c; }
  return l.length ? 'en' : null;
}
// Pastilles « nouveautés » : comptées depuis la visite précédente ; rien à la toute première visite (08/12/2026).
function depuisVisite(stockLocal, stockSession, maintenant) {
  const lire = (st, k) => { try { return +st?.getItem(k) || 0; } catch { return 0; } };
  const ecrire = (st, k, v) => { try { st?.setItem(k, String(v)); } catch {} };
  let depuis = lire(stockSession, 'teufy-depuis');
  if (!depuis) { depuis = lire(stockLocal, 'teufy-derniere-visite') || maintenant; ecrire(stockSession, 'teufy-depuis', depuis); }
  ecrire(stockLocal, 'teufy-derniere-visite', maintenant);
  return Math.max(depuis, lire(stockLocal, 'teufy-actus-vu'));
}

// --- Raccourcis de la recherche (page de rubrique), 6 langues (08/12/2026) ---------------------------------------------------
// [expression (texte sans accents), libellés fr/en/it/es/zh/ar, page]. La recherche est normalisée en a-z0-9 : les mots
// chinois et arabes ne passent pas par ici (ils trouvent les lieux et soirées par l'index).
const MOT_RACCOURCI = { fr: 'Rubrique', en: 'Section', it: 'Sezione', es: 'Sección', zh: '栏目', ar: 'قسم' };
// Panel tour 31 (organisateurs : « faire de la pub », « mettre en avant ma soirée », « corriger ma soirée », « prix story », « promoter »,
// « promotor ») : demandes d'organisateur, la page partenaires seule (pagePro), même sans le mot « teufy ».
const CUISINES_S = 'sushi|maki|japonais|japanese|giappones|japones|ramen|thai|indien|indian|italien|italian|libanais|lebanese|chinois|chinese|vietnam|poke|brasserie|steak|vegan|vegetarien|vegetarian|gastronom|bistro|creperie|fruits de mer|seafood|cuisine', RESTOS_N = ['Restos du soir avant de sortir', 'Dinner before going out', 'Cena prima di uscire', 'Cenar antes de salir', '出门前吃晚餐', 'عشاء قبل السهرة'];
const PRO_S = 'faire (de la )?pub|mettre en avant( (ma|mon|une|notre) (soiree|evenement|event|lieu|club|bar))?|promouvoir|(corriger|modifier) (ma|mon|une|notre) (soiree|fiche|evenement)|(prix|tarifs?)( d une| de la| des)? stor(y|ies)|\\bstor(y|ies)\\b|post dedie|\\bpromot(er|ers|or|ores|ore|ori)\\b|anunciar( mi fiesta)?|pubblicizzare|premium|abonnements?|abbonament\\w*|suscripcion\\w*|subscriptions?|resili\\w*|factur\\w*|fattur\\w*|invoices?|statisti\\w*|estadistic\\w*|kit media|media kit|sponsor\\w*|je suis (un |une )?(organisat\\w*|promoteur|club|bar|collectif)|i am an? (organi[sz]er|promoter|club|venue)|(supprimer|retirer|enlever) (ma|mon|notre) (soiree|evenement|fiche)|(remove|delete) (my|our) (party|event|listing)|(prix|combien coute) d? ?(un|une) (post|reel|story)|(ma|mon|notre|envoyer) affiches?|^affiches?$', RE_PRO = new RegExp(PRO_S);
const RACCOURCIS_BASE = [
  ['festiv|festival', ['Les festivals', 'Festivals', 'Festival', 'Festivales', '音乐节', 'المهرجانات'], 'festivals/'],
  // Panel tour 20 : un mot de cuisine mène aux restos du soir (en
  // premier), et la page « manger tard » est aussi proposée (même mots dans l'entrée suivante). Aucun restaurant inventé.
  [CUISINES_S, RESTOS_N, 'restaurants/'],
  [CUISINES_S + '|mang|faim|bouf|kebab|pizz|snack|burger|grec|tacos|food|eat|hungry|apres (la )?boite|apres le club|after the club|mangiare|comer', ['Où manger après la boîte (ouvert de 2 h à 5 h)', 'Late-night food (open 2am–5am)', 'Mangiare dopo la discoteca (aperto dalle 2 alle 5)', 'Comer después de la discoteca (abierto de 2 a 5 h)', '散场后吃宵夜（凌晨2点至5点营业）', 'أين تأكل بعد السهرة (من 2 إلى 5 صباحًا)'], 'manger-tard/'],
  ['resto|restaurant|ristorant|diner|dinner|cena|avant de sortir', RESTOS_N, 'restaurants/'],
  ['after|finir la nuit|au matin|6 ?h|lever du soleil', ['Les afters : finir la nuit', 'After-parties', 'Gli after', 'Los afters', '续摊派对', 'حفلات ما بعد السهرة'], 'after/'],
  // Panel tour 14 : une boîte ou un bar « ce soir », ce sont les
  // lieux ouverts ce soir (les boîtes d'abord), avant les soirées de ce soir.
  ['(boite|club|discotheque|discoteca|nightclub)s? (de nuit )?(ouvertes? )?(ce soir|tonight|maintenant|now|stasera|esta noche)|(club|nightclub)s? (open )?tonight', ['Boîtes de nuit ouvertes ce soir', 'Nightclubs open tonight', 'Discoteche aperte stasera', 'Discotecas abiertas esta noche', '今晚营业的夜店', 'النوادي الليلية المفتوحة الليلة'], 'ce-soir/?type=club#lieux-ouverts'],
  ['(bar|pub)s? (ouverts? )?(ce soir|tonight|maintenant|now|stasera|esta noche)|(bar|pub)s? (open )?tonight', ['Bars ouverts ce soir', 'Bars open tonight', 'Bar aperti stasera', 'Bares abiertos esta noche', '今晚营业的酒吧', 'الحانات المفتوحة الليلة'], 'ce-soir/?type=bar#lieux-ouverts'],
  ['ce soir|tonight|maintenant|now|stasera|esta noche', ['Les soirées de ce soir', 'Tonight', 'Stasera', 'Esta noche', '今晚', 'الليلة'], 'ce-soir/'],
  ['week(?<!(next|prossimo|proximo) week)(?!.*(prochain|prossim|proxim))', ['Les soirées du week-end', 'This weekend', 'Questo fine settimana', 'Este fin de semana', '本周末', 'نهاية هذا الأسبوع'], 'ce-week-end/'],
  // Panel tour 9 : « new years eve » + Entrée restait sur l'accueil (seul « new year » menait à la page).
  ['nouvel an|reveillon(?: du nouvel an| de la saint sylvestre)?(?! de noel)|saint sylvestre|new years?(?: s)?(?: eve)?(?: party| parties)?|nye(?: party)?|31 dec(?:embre|ember)?|capodanno|nochevieja|fin de ano', ['Le Nouvel An sur la Côte', 'New Year\'s Eve', 'Capodanno', 'Nochevieja', '跨年夜', 'ليلة رأس السنة'], 'nouvel-an/'],
  ['gratuit|free(?! ?part)|gratis', ['Soirées gratuites', 'Free parties', 'Serate gratuite', 'Fiestas gratis', '免费派对', 'حفلات مجانية'], 'soirees-gratuites/'],
  ['etudiant|student|bde|studenti|estudiant', ['Soirées étudiantes', 'Student parties', 'Serate universitarie', 'Fiestas universitarias', '学生派对', 'حفلات الطلاب'], 'soirees-etudiantes/'],
  ['activite|activit|que faire|things to do', ['Activités', 'Activities', 'Attività', 'Actividades', '活动', 'أنشطة'], 'activites/'],
  // Panel tour 3 : « date », « cita », « 约会 » ne trouvaient pas la page des idées de date ; « christmas » / « Noël »
  // pas la page de Noël (qui existe toute l'année). « date » seul : la page ; « date du concert » reste une recherche.
  ['\\bdates?\\b|date night|rendez vous|rencard|en amoureux|romanti|\\bcita\\b|appuntamento', ['Idées de sorties pour un date', 'Date spots', 'Per un appuntamento', 'Para una cita', '约会好去处', 'أماكن للمواعيد'], 'dates/'],
  ['\\bnoel\\b|christmas|xmas|natale|navidad', ['Les soirées de Noël', 'Christmas parties', 'Serate di Natale', 'Fiestas de Navidad', '圣诞派对', 'حفلات عيد الميلاد'], 'noel/'],
  // Panel tour 4 : « bar ouvert » répondait « Aucune soirée » sans montrer les lieux ouverts ce soir.
  ['(bar|boite|club|lieu|pub)s? ouverts?|ouverts? (ce soir|maintenant|tard)|ouverts?|(bar|club)s? open|open (now|tonight)|still open|aperti?|abiertos?', ['Clubs et bars ouverts ce soir', 'Clubs and bars open tonight', 'Club e bar aperti stasera', 'Clubs y bares abiertos esta noche', '今晚营业的夜店和酒吧', 'النوادي والحانات المفتوحة الليلة'], 'ce-soir/#lieux-ouverts'],
  // Panel tour 19 : l'accessibilité a sa page (ce que Teufy sait et ne
  // sait pas encore des accès, honnêtement).
  ['wheelchair|fauteuil( roulant)?|accessib[a-z]*|accesib[a-z]*|handicap[a-z]*|disabled|disabilit[a-z]*|\\bpmr\\b|sedia a rotelle|carrozzina|silla de ruedas|discapacidad|轮椅|无障碍|كرسي متحرك', ['Accessibilité : accès des lieux et du site', 'Accessibility: venue access and this site', 'Accessibilità: accesso ai locali e al sito', 'Accesibilidad: acceso a los locales y al sitio', '无障碍：场所与网站', 'إمكانية الوصول: الأماكن والموقع'], 'accessibilite/'],
  // Panel tour 30 (organisateurs, curieux : « partenaire », « tarifs », « ajouter ma soirée », « organisateur », « avantages », « contact »,
  // « qui est teufy », « what is Teufy » finissaient sur « Où manger après la boîte » ou une soirée au hasard) : les pages pro et Teufy.
  ['partenaires?|partenariats?|\\bpartners?\\b|partnerships?|partenariato|organisateurs?|organiser|organizers?|organisers?|organizzator[ei]|organizador(es)?|promoteurs?|ajouter (ma|une|mon) (soiree|evenement|event|lieu|club|bar)|publier (ma|une|mon) (soiree|evenement|event)|annoncer (ma|une) soiree|(add|list|promote) (my|a|an|our) (party|event|venue|club)|^tarifs?( teufy)?$|teufy tarifs?|pricing|publicite|pubblicita|publicidad|advertis[a-z]*|pub teufy|visibilite|mise en avant|' + PRO_S, ['Devenir partenaire : faire connaître ta soirée', 'Become a partner: promote your party', 'Diventa partner: fai conoscere la tua serata', 'Hazte socio: da a conocer tu fiesta', '成为合作伙伴：推广你的派对', 'كن شريكًا: عرّف بحفلتك'], 'partenaires/'],
  ['avantages?|\\bbenefits?\\b|\\bperks?\\b|codes? promo|promo codes?|codice sconto|codigos? (de )?descuento|code (de )?reduction|\\breductions?\\b|discounts?|\\bsconti\\b|descuentos?', ['Avantages : codes promo et offres', 'Perks: promo codes and offers', 'Vantaggi: codici promo e offerte', 'Ventajas: códigos promo y ofertas', '优惠：优惠码与福利', 'المزايا: رموز الخصم والعروض'], 'avantages/'],
  ['\\bbde\\b|associations? etudiantes?|asso etudiante|student unions?', ['BDE et associations étudiantes', 'Student unions', 'Associazioni studentesche', 'Asociaciones de estudiantes', '学生会', 'الاتحادات الطلابية'], 'bde/'],
  ['\\bcontacts?\\b|contacter|contact us|joindre teufy|e ?mail teufy|teufy e ?mail|adresse (e ?)?mail|contatti|contattare|contatto|contactar|contacto|ecrire a teufy|write to teufy', ['Contact', 'Contact', 'Contatti', 'Contacto', '联系我们', 'اتصل بنا'], 'contact/'],
  ['^teufy$|(qui est|qui sont|qui gere|c est quoi|qu est ce que|what is|what s|whats|who is|who are|who runs|who owns|que es|quien es|quienes son|cos e|cosa e|che cos e|chi e|chi sono)( [a-z]+)? teufy|teufy (c est quoi|what is)|a propos|about (us|teufy)|qui sommes nous|chi siamo|quienes somos|sobre (nosotros|teufy)', ['Qui est derrière Teufy', 'Who runs Teufy', 'Chi c’è dietro Teufy', 'Quién está detrás de Teufy', 'Teufy 是谁在运营', 'من يقف وراء Teufy'], 'a-propos/'],
  ['club|boite|bar|rooftop|discotheque|discoteca|discoth|nightclub', ['Tous les clubs et bars', 'All clubs and bars', 'Tutti i club e i bar', 'Todos los clubes y bares', '所有夜店和酒吧', 'كل النوادي والحانات'], 'clubs-bars/'],
];
// Panel tour 16 : un mot de boîte / club / bar
// (6 langues, écrit en lettres latines) + une ville connue (dans n'importe quel ordre) : les clubs et bars de cette ville.
const MOTS_CLUB = /^(clubs?|boites?|boite de nuit|discotheques?|discoteca|discoteche|discotecas|disco|nightclubs?|night clubs?|bars?|locali|locale|nachtclubs?|lieux|venues?)$/;
const MOTS_LIEN = /^(a|au|aux|in|en|di|de|du|des|le|la|les|l|the|at|a|el|los|las|il|i|nel|dans|sur)$/;
const VILLES_CLUBS = { nice: ['nice', 'Nice'], nizza: ['nice', 'Nice'], niza: ['nice', 'Nice'], cannes: ['cannes', 'Cannes'], monaco: ['monaco', 'Monaco'], 'monte carlo': ['monaco', 'Monaco'], montecarlo: ['monaco', 'Monaco'], antibes: ['antibes', 'Antibes'], 'juan les pins': ['juan-les-pins', 'Juan-les-Pins'], toulon: ['toulon', 'Toulon'], tolone: ['toulon', 'Toulon'], 'saint tropez': ['saint-tropez', 'Saint-Tropez'], 'st tropez': ['saint-tropez', 'Saint-Tropez'], menton: ['menton', 'Menton'], mentone: ['menton', 'Menton'], bandol: ['bandol', 'Bandol'], hyeres: ['hyeres', 'Hyères'], frejus: ['frejus', 'Fréjus'], ramatuelle: ['ramatuelle', 'Ramatuelle'], beausoleil: ['beausoleil', 'Beausoleil'] };
function clubsDeLaVille(q) {
  const m = ` ${String(q || '').trim()} `;
  const k = Object.keys(VILLES_CLUBS).sort((a, b) => b.length - a.length).find((v) => m.includes(` ${v} `)); if (!k) return null;
  let reste = m.replace(` ${k} `, ' ').trim();
  for (const x of ['boite de nuit', 'night club', 'night clubs']) reste = reste.replace(x, 'club');
  const mots = reste.split(' ').filter((w) => w && !MOTS_LIEN.test(w));
  return mots.length && mots.every((w) => MOTS_CLUB.test(w)) ? { slug: VILLES_CLUBS[k][0], nom: VILLES_CLUBS[k][1] } : null;
}
// Panel tour 25 : un mot de boîte
// sans mot de bar mène aux seules boîtes de la ville (filtre « Boîtes de nuit » de la page, ?type=club), libellé « Boîtes de nuit à … ».
const RE_MOT_BAR_VILLE = /(^| )(bars?|pubs?|locali|locale|lieux|venues?)( |$)/;
const seulementClubs = (q) => !RE_MOT_BAR_VILLE.test(` ${String(q || '').trim()} `);
const lienClubsVille = (cv, q) => `clubs-bars/${seulementClubs(q) ? '?type=club' : ''}#v-${cv.slug}`;
const BOITES_A = { fr: 'Boîtes de nuit à {v}', en: 'Nightclubs in {v}', it: 'Discoteche a {v}', es: 'Discotecas en {v}', zh: '{v}的夜店', ar: 'النوادي الليلية في {v}' };
const nomClubsVille = (cv, q, L) => ((seulementClubs(q) ? BOITES_A : CLUBS_A)[L] || (seulementClubs(q) ? BOITES_A : CLUBS_A).fr).replace('{v}', cv.nom);
const CLUBS_A = { fr: 'Clubs et bars à {v}', en: 'Clubs and bars in {v}', it: 'Discoteche e bar a {v}', es: 'Discotecas y bares en {v}', zh: '{v}的夜店和酒吧', ar: 'النوادي والحانات في {v}' };
function raccourcisRecherche(L) { const i = Math.max(0, ['fr', 'en', 'it', 'es', 'zh', 'ar'].indexOf(L)); return RACCOURCIS_BASE.map(([re, noms, u]) => [new RegExp(re), noms[i], u]); }
// La recherche ne contient qu'un nom de rubrique (« restaurant », « festival », « les clubs », « manger ») : sa page.
// « techno club » ou « festival jazz » restent des recherches dans l'agenda.
function raccourciSeul(q, raccourcis) {
  const t = String(q || '').replace(/^(les|le|la|l|un|une|des|the|a|i|il|el|los|las|gli)\s+/, '').trim();
  if (!t) return null;
  for (const [re, , u] of raccourcis) if (new RegExp(`^(?:${re.source})[a-z]{0,3}$`).test(t)) return u;
  return null;
}

// Panel tour 4 : « after », « bar ouvert » : la rubrique qui répond vraiment s'affiche en tête des résultats
// (avant : seulement dans les suggestions, et Entrée menait à des soirées de 18 h). q : texte normalisé (a-z0-9).
function reponseRaccourci(q, L) {
  const r = raccourcisRecherche(L), u = raccourciSeul(q, r);
  if (!u) return null;
  return { u, n: r.find((x) => x[2] === u)[1] };
}
// Panel tour 21 (curieux, jeunes : « sushi nice » montrait 34 soirées de Nice sans parler de sushi ; « christmas market », « museum » : rien
// d'utile) : une piste honnête en tête des résultats. Mot de cuisine (avec ou sans ville) : les restos du soir ; marché de Noël : la
// page de Noël ; musée ou exposition : la page des activités. La phrase honnête (« Teufy recense les soirées… ») reste affichée.
const RE_CUISINE_MOT = new RegExp(`^(?:${RACCOURCIS_BASE.find((x) => x[2] === 'restaurants/' && /sushi/.test(x[0]))[0]})[a-z]{0,3}$`);
function pisteRecherche(q, L) {
  const direct = reponseRaccourci(q, L); if (direct) return direct;
  const r = raccourcisRecherche(L), page = (u) => ({ u, n: r.find((x) => x[2] === u)[1] });
  // Panel tour 26 : un mot de festival dans la phrase propose la page.
  if (/(^| )(festiv\w*|音乐节|مهرجان\w*)/.test(` ${q}`)) return page('festivals/');
  if (RE_MARCHE_NOEL.test(q)) return page('noel/');
  if (RE_CULTURE.test(q)) return page('activites/');
  // B-03 (terrain 24/12) : « soirée étudiante », « student party » : la page Soirées étudiantes, comme le mot seul.
  if (String(q).split(' ').some((w) => SYN_RECHERCHE.theme[w] === 'teufyetudiant')) return page('soirees-etudiantes/');
  let m = ` ${String(q || '')} `; for (const v of Object.keys(VILLES_CLUBS).sort((a, b) => b.length - a.length)) m = m.replace(` ${v} `, ' ');
  const mots = m.trim().split(' ').filter((w) => w && !MOTS_LIEN.test(w));
  return mots.length && mots.some((w) => RE_CUISINE_MOT.test(w)) && mots.every((w) => RE_CUISINE_MOT.test(w) || /^(restos?|restaurants?)$/.test(w)) ? page('restaurants/') : null;
}

// Panel tour 3 : les suggestions de recherche montraient « Bar à cocktails », « Ville · agenda », « Artiste » (index
// en français) et un bouton « Eat after » en anglais sur les pages it, es, zh et ar. Libellés de l'index et boutons en 6 langues.
const MOTS_INDEX = {
  'Bar à cocktails': ['Cocktail bar', 'Cocktail bar', 'Coctelería', '鸡尾酒吧', 'بار كوكتيل'], 'Salle de concert': ['Concert hall', 'Sala concerti', 'Sala de conciertos', '音乐厅', 'قاعة حفلات'],
  Club: ['Club', 'Club', 'Club', '夜店', 'كلوب'], Bar: ['Bar', 'Bar', 'Bar', '酒吧', 'بار'], Rooftop: ['Rooftop', 'Rooftop', 'Rooftop', '高空露台', 'روف توب'], 'Beach club': ['Beach club', 'Beach club', 'Beach club', '海滩俱乐部', 'نادي شاطئ'],
  Pub: ['Pub', 'Pub', 'Pub', '酒吧', 'حانة'], Lounge: ['Lounge', 'Lounge', 'Lounge', '酒廊', 'لاونج'], Lieu: ['Venue', 'Locale', 'Local', '场所', 'مكان'], Artiste: ['Artist', 'Artista', 'Artista', '艺人', 'فنان'], Organisateur: ['Organiser', 'Organizzatore', 'Organizador', '主办方', 'منظّم'],
  Festival: ['Festival', 'Festival', 'Festival', '音乐节', 'مهرجان'], Ville: ['City', 'Città', 'Ciudad', '城市', 'مدينة'], agenda: ['listings', 'agenda', 'agenda', '活动', 'الأجندة'],
  // Panel tour 26 : adresses où manger aussi.
  Restaurant: ['Restaurant', 'Ristorante', 'Restaurante', '餐厅', 'مطعم'], 'Resto du soir': ['Dinner spot', 'Ristorante per cena', 'Restaurante para cenar', '晚餐餐厅', 'مطعم للعشاء'],
  'Manger tard': ['Late-night food', 'Cibo a tarda notte', 'Comida de madrugada', '深夜美食', 'أكل في وقت متأخر'],
};
const TEXTES_SUGG = {
  apres: ['Manger en sortant', 'Grab a bite after', 'Mangiare dopo', 'Comer al salir', '散场后吃点东西', 'الأكل بعد الخروج'],
  soiree: ['Soirée', 'Party', 'Serata', 'Fiesta', '派对', 'حفلة'],
  soirees: ['soirées', 'parties', 'serate', 'fiestas', '场派对', 'حفلات'],
  soireesA: ['Soirées à {v}', 'Parties in {v}', 'Serate a {v}', 'Fiestas en {v}', '{v}的派对', 'حفلات في {v}'],
  vide: ["Rien de trouvé tout de suite : appuie sur Entrée pour chercher dans l'agenda.", 'Nothing yet: press Enter to search the agenda.', "Nessun risultato per ora: premi Invio per cercare nell'agenda.", 'Nada por ahora: pulsa Intro para buscar en la agenda.', '暂无结果：按回车键在活动日历中搜索。', 'لا نتائج الآن: اضغط Enter للبحث في الأجندة.'],
  // Marché de Noël : la page de Noël ne parle que des soirées ; on le dit au lieu de laisser croire qu'on recense les marchés.
  marche: ['Teufy recense les soirées, pas les marchés de Noël.', 'Teufy lists parties, not Christmas markets.', 'Teufy elenca le serate, non i mercatini di Natale.', 'Teufy recoge fiestas, no mercadillos de Navidad.', 'Teufy 只收录派对，不收录圣诞市集。', 'يعرض Teufy الحفلات، لا أسواق عيد الميلاد.'],
  // Panel tour 19 : Teufy ne recense pas les musées ni les expositions ; on le dit.
  culture: ['Teufy recense les soirées et les sorties de nuit, pas les musées ni les expositions.', 'Teufy lists parties and nights out, not museums or exhibitions.', 'Teufy elenca le serate e le uscite notturne, non i musei né le mostre.', 'Teufy recoge fiestas y salidas nocturnas, no museos ni exposiciones.', 'Teufy 只收录派对和夜生活，不收录博物馆或展览。', 'يعرض Teufy الحفلات والسهرات، لا المتاحف ولا المعارض.'],
  // « gay », « LGBT » : seulement les lieux que leurs sources décrivent ainsi (index) ; sinon on le dit.
  lgbt: ["Aucun lieu LGBTQ+ identifié pour l'instant ici : Teufy ne l'indique que quand la source du lieu le dit.", 'No LGBTQ+ venue identified here for now: Teufy only shows it when the venue’s own source says so.', 'Nessun locale LGBTQ+ individuato qui per ora: Teufy lo indica solo quando la fonte del locale lo dice.', 'Ningún local LGBTQ+ identificado aquí por ahora: Teufy solo lo indica cuando la fuente del local lo dice.', '暂未在此找到 LGBTQ+ 场所：只有场所自己的来源注明时，Teufy 才会标出。', 'لم يُحدَّد هنا أي مكان LGBTQ+ حتى الآن: لا يذكر Teufy ذلك إلا عندما يقوله مصدر المكان نفسه.'],
};
// Panel tour 14 : le raccourci « Manger en sortant »
// seulement quand la recherche parle de manger ou d'after, ou quand le lieu ferme vraiment au petit matin (estVraiAfter côté
// serveur : champ « a » de l'index), et toujours pour un club ou un bar.
const RE_MANGER_RECH = /mang|faim|bouf|kebab|pizz|snack|burger|tacos|food|eat|hungry|apres|after|mangiare|comer|cena|dinner/;
const apresUtile = (q, x) => /^(club|bar|rooftop|discoth|beach club|pub|lounge)/i.test(x?.d || '') && (RE_MANGER_RECH.test(q || '') || x?.a === 1);
const indiceLangue = (L) => Math.max(0, ['fr', 'en', 'it', 'es', 'zh', 'ar'].indexOf(L));
const texteSugg = (k, L) => TEXTES_SUGG[k][indiceLangue(L)];
// Description d'une entrée de l'index (« Bar à cocktails · Nice », « Ville · agenda », « 12 soirées · France ») dans la langue.
function descIndex(d, L) {
  const i = indiceLangue(L) - 1; if (i < 0) return String(d || '');
  return String(d || '').split(' · ').map((m) => (MOTS_INDEX[m] ? MOTS_INDEX[m][i] : m.replace(/^(\d+) soirées?$/, (x, n) => `${n} ${TEXTES_SUGG.soirees[i + 1]}`))).join(' · ');
}
const nomIndex = (n, L) => { const m = String(n || '').match(/^Soirées à (.+)$/); return m && L !== 'fr' ? texteSugg('soireesA', L).replace('{v}', m[1]) : n; };
const RE_MARCHE_NOEL = /(marche|market|mercatin|mercado).*(noel|christmas|xmas|natale|navidad)|(noel|christmas|xmas|natale|navidad).*(marche|market|mercatin|mercado)/;
const RE_LGBT = /\b(gay|lgbt\w*|queer|lesbi\w*)\b/;
// Panel tour 31 : un mot tapé correspond au DÉBUT d'un mot du texte.
const debutMot = (t, m) => new RegExp(`(^|[^a-z0-9])${m.replace(/[^a-z0-9 ]/g, '\\$&')}`).test(t || '');
// Panel tour 20 (concurrents, curieux, jeunes : /ce-soir/, un soir sans soirée, « Prochaines soirées » ouvrait sur le billet texte de
// Gare Croisette : le serveur mettait l'affiche de Pony Pony en tête, mais le navigateur re-triait par heure) : ordre des jours
// d'abord (jamais une carte d'un autre jour), puis, dans un même jour, les cartes avec visuel (data-visuel), puis l'heure.
function ordreSuite(cartes, debut = (c) => Date.parse(c.dataset.debut)) {
  return [...cartes].sort((a, b) => String(a.dataset.jour || '').localeCompare(String(b.dataset.jour || '')) || (+!!b.dataset.visuel) - (+!!a.dataset.visuel) || (debut(a) - debut(b)) || 0);
}
// Jour du mois (panel tours 20, 21, 31) : « 31 », « le 31 », « 1er » = la prochaine date de ce numéro ; « 19 décembre », « december 19th »,
// « 26/12 », « 12月19日 », « 19 ديسمبر » = cette date (l'an prochain si passée). Jamais un prix, un âge (« 17 ans », « 17 year old »),
// une heure, ni un nombre d'un nom connu (« frigo 16 »). Rend { date, mot, reste } ou null.
const MOIS_RECH = 'janvier january gennaio enero janv jan gen ene|fevrier february febbraio febrero fev feb|mars march marzo|avril april aprile abril avr apr|mai may maggio mayo|juin june giugno junio jun|juillet july luglio julio juil jul|aout august agosto aug ago|septembre september settembre septiembre sept sep|octobre october ottobre octubre oct ott|novembre november noviembre nov|decembre december dicembre diciembre dec dic'.split('|').map((x) => x.split(' '));
const RE_DATE_ECRITE = (() => { const m = MOIS_RECH.flat().sort((a, b) => b.length - a.length).join('|'); return new RegExp(`\\s(?:(\\d{1,2})(?:er|st|nd|rd|th)?\\s(?:de\\s|di\\s|del\\s)?(${m})|(${m})\\s(\\d{1,2})(?:st|nd|rd|th)?|(\\d{1,2})/(\\d{1,2}))(?=\\s)`); })();
function jourDuMois(reste, jPlus, noms = []) {
  const e = String(reste || '').match(RE_DATE_ECRITE);
  if (e) { const j = +(e[1] || e[4] || e[5]), mo = e[2] || e[3] ? MOIS_RECH.findIndex((l) => l.includes(e[2] || e[3])) + 1 : +e[6], auj = jPlus(0);
    for (const a of [+auj.slice(0, 4), +auj.slice(0, 4) + 1]) { const d = new Date(Date.UTC(a, mo - 1, j)), iso = d.toISOString().slice(0, 10); if (d.getUTCDate() === j && d.getUTCMonth() === mo - 1 && iso >= auj) return { date: iso, mot: e[0].trim(), reste: String(reste).replace(e[0], ' ') }; } return null; }
  const m = String(reste || '').match(/\s(\d{1,2})(?:er)?\s(?!(?:€|e\s|eur\w*|euros?|ans?|anni|anos?|years?|yo|h\d*|heures?|min\w*|km|pers\w*|places?)(?:\s|$))/);
  if (!m) return null;
  const n = +m[1]; if (n < 1 || n > 31) return null;
  const avant = String(reste).slice(0, m.index).trim().split(' ').pop(), apres = String(reste).slice(m.index + m[0].length).trim().split(' ')[0];
  const dansUnNom = (x) => (avant && x.includes(` ${avant} ${m[1]} `)) || (apres && x.includes(` ${m[1]} ${apres} `));
  if ((avant || apres) && noms.some((x) => dansUnNom(` ${String(x || '').replace(/[^a-z0-9]+/g, ' ')} `))) return null;
  for (let k = 0; k < 62; k++) { const d = jPlus(k); if (+d.slice(8, 10) === n) return { date: d, mot: m[1], reste: String(reste).replace(m[0], ' ') }; }
  return null;
}
// Panel tour 20 : les sous-styles (« hard techno », « tech house », « deep house »…) choisissent le style ET gardent leur premier mot
// comme mot cherché (« hard »), pour que « hard techno » ne réponde pas avec toutes les soirées techno.
const SOUS_STYLES = { 'hard techno': 'hard', 'hard trance': 'hard', 'tech house': 'tech', 'deep house': 'deep', psytrance: 'psytrance', 'acid techno': 'acid', salsa: 'salsa', bachata: 'bachata' };
const RE_CULTURE = /\b(muse\w*|museo|musei|expos?|expositions?|exhibitions?|esposizion\w*|exposicion\w*|galerie|gallery|galleria|monuments?|monumento)\b|博物馆|متحف/;
// Panel tour 13 :
// avec un mot LGBTQ+, les mots généraux (bar, club, boîte, soirée…) ne filtrent plus ; ils servent seulement à classer.
// Le mot LGBTQ+ lui-même doit être un mot entier du texte (jamais « Agay » ni une faute rapprochée) : l'étiquette vient
// seulement des lieux que leurs sources décrivent ainsi (index), sinon la phrase honnête.
const RE_MOT_GENERAL = /^(bars?|clubs?|boites?|discotheques?|soirees?|lieux?|party|parties|night|nightclubs?|friendly|pubs?)$/;
function motsRecherche(mots) { const l = mots.filter(Boolean); return l.some((m) => RE_LGBT.test(m)) ? l.filter((m) => !RE_MOT_GENERAL.test(m)) : l; }
// « lgbtq » : étiquette des lieux sourcés
const motLgbtEntier = (texte, m) => [m.replace(/[^a-z0-9]/g, ''), 'lgbtq'].some((x) => new RegExp(`(^|[^a-z0-9])${x}([^a-z0-9]|$)`).test(texte || ''));
// Panel tour 16 : filtre des lieux : « club », « bar », ou « lgbt » (seulement les lieux marqués par leurs sources).
// Panel tour 32 : la puce choisie est aussi annoncée « enfoncée » (aria-pressed posé par le gabarit).
const choisirPuce = (l, b) => l.forEach((x) => { x.classList.toggle('actif', x === b); if (x.hasAttribute('aria-pressed')) x.setAttribute('aria-pressed', x === b); });
function horsTypeLieu(v, d) { if (!v) return false; if (v === 'lgbt') return d.lgbt !== '1'; return (v === 'club') !== (d.type === 'club'); }
// (fin des aides de recherche LGBTQ+)

// Titre « Les soirées de ce soir · N » (page Ce soir), avec ou sans ville choisie. Panel tour 3 : jamais « · 0 soirées »
// (le filtre par ville l'écrivait encore) : sans soirée nulle part, rien (l'encadré « pas de soirée » le dit) ; sans soirée dans la
// ville choisie, « pas de soirée annoncée à Nice (5 au total) ».
const MOTS_COMPTE_SOIR = { a: { fr: 'à', it: 'a', es: 'en', zh: '', ar: 'في' }, total: { fr: 'au total', it: 'in tutto', es: 'en total', zh: '共', ar: 'إجمالاً' },
  aucune: { fr: 'pas de soirée annoncée', en: 'no party listed', it: 'nessuna serata annunciata', es: 'ninguna fiesta anunciada', zh: '暂无已公布的派对', ar: 'لا توجد حفلة معلنة' } };
function texteCompteSoir(L, { vis, tot, ville = '' }, nb) {
  const m = (k) => MOTS_COMPTE_SOIR[k][L] ?? MOTS_COMPTE_SOIR[k].en ?? (k === 'a' ? 'in' : 'in total');
  const ou = ville ? (L === 'zh' ? ` ${ville}` : ` ${m('a')} ${ville}`) : '';
  if (!tot) return '';
  if (!vis) return ville ? `· ${m('aucune')}${ou} (${tot} ${m('total')})` : '';
  return ville && tot !== vis ? `· ${nb(vis)}${ou} (${tot} ${m('total')})` : `· ${nb(vis)}`;
}

// Accord du mot « résultat » en arabe (08/12/2026, panel tour 2 : « 4 نتيجة » au lieu de « 4 نتائج ») : 2 → نتيجتان, 3 à 10 → نتائج.
const accordArabe = (txt, n) => (/نتيجة/.test(txt) ? (n === 2 ? txt.replace(/2\s*نتيجة/, 'نتيجتان') : n % 100 >= 3 && n % 100 <= 10 ? txt.replace('نتيجة', 'نتائج') : txt) : txt);
// Panel tour 7 : singulier ou pluriel selon le nombre, dans les
// 6 langues (« résultat(s) », « result(s) », « resultado(s) », « risultato/i » ; l'arabe garde son accord).
// Panel tour 18 : les textes au pluriel passent au singulier pour 1.
const SINGULIERS = [[/\brésultats\b/, 'résultat'], [/\bresults\b/, 'result'], [/\brisultati\b/, 'risultato'], [/\bresultados\b/, 'resultado']];
// Contrôle terrain du 09/12/2026 : nombre de soirées accordé selon les règles de chaque langue
// (Intl.PluralRules) : « 0 soirée » en français, « حفلتان » (2) et « 5 حفلات » (3 à 10) en arabe. un : « 1 soirée », plusieurs : « {n} soirées ».
function accordSoirees(n, un, plusieurs, L = 'fr') {
  if (n === 1) return un;
  let r = 'other'; try { r = new Intl.PluralRules(L).select(n); } catch {}
  if (r === 'one' && /1/.test(un || '')) return String(un).replace('1', String(n));
  const t = String(plusieurs || '{n}').replace('{n}', n);
  if (L === 'ar' && r === 'two') return t.replace(/2\s*حفلة/, 'حفلتان');
  if (L === 'ar' && r === 'few') return t.replace('حفلة', 'حفلات');
  return t;
}
const accordResultats = (txt, n) => accordArabe(SINGULIERS.reduce((x, [re, un]) => (n === 1 ? x.replace(re, un) : x), String(txt || '').replace(/(\p{L}+)\(s\)/gu, (x, m) => (n === 1 ? m : `${m}s`)).replace(/risultato\/i/g, n === 1 ? 'risultato' : 'risultati')), n);
// Bouton sous la liste (panel tour 7 : « Show more parties · 1 left », « quedan 1 » se lisaient comme « 1 place restante ») :
// on dit combien de soirées de plus la liste va montrer, sans ambiguïté, au singulier ou au pluriel.
const VOIR_PLUS = {
  fr: ['Voir 1 soirée de plus', 'Voir {n} soirées de plus'], en: ['Show 1 more party', 'Show {n} more parties'],
  it: ['Mostra 1 altra serata', 'Mostra altre {n} serate'], es: ['Ver 1 fiesta más', 'Ver {n} fiestas más'],
  zh: ['再显示 1 场派对', '再显示 {n} 场派对'], ar: ['عرض حفلة أخرى', 'عرض حفلتين أخريين', 'عرض {n} حفلات أخرى', 'عرض {n} حفلة أخرى'],
};
function texteVoirPlus(L, n) {
  const v = VOIR_PLUS[L] || VOIR_PLUS.fr;
  const i = n === 1 ? 0 : L !== 'ar' ? 1 : n === 2 ? 1 : n % 100 >= 3 && n % 100 <= 10 ? 2 : 3;
  return v[i].replace('{n}', n);
}
// Style en grand de la carte texte (panel tour 7, concurrents : « DRUM & BASS » coupé en bas sur la fiche en 375 px, « DRUM &… »
// dans les vignettes) : le texte déborde s'il lui faut plus de lignes que permis (2), ou si sa dernière ligne dépasse la boîte
// de plus d'un quart de la taille du texte (les capitales ont naturellement 2 ou 3 px de jeu, sans être coupées).
const styleDeborde = ({ lignes, basTexte, basBoite, taille, max = 2 }) => lignes > max || basTexte - basBoite > taille * 0.25;
// Recherche relancée sans les filtres posés avant (panel tour 7 : après « techno toulon », « brodinski » répondait « Aucune
// soirée » avec Var + Techno restés actifs) : on le dit, avec les filtres retirés.
const SANS_FILTRES = { fr: 'Trouvé sans tes filtres', en: 'Found without your filters', it: 'Trovato senza i tuoi filtri', es: 'Encontrado sin tus filtros', zh: '去掉筛选条件后找到', ar: 'وُجدت بدون عوامل التصفية' };
const texteSansFiltres = (L, retires) => `${SANS_FILTRES[L] || SANS_FILTRES.fr}${retires.length ? ` (${retires.join(L === 'zh' ? '、' : ', ')})` : ''}${{ fr: ' :', zh: '：' }[L] ?? ':'}`;
// Résultat de l'index trouvé seulement par un mot caché (« lgbt » → Le Swing) : on montre ce mot, pour que le résultat
// s'explique. Les tags gay / lgbt / queer de l'index s'affichent « LGBTQ+ ».
// Panel tour 26 : un mot de type (resto, bar, club), d'heure ou de moment est
// déjà dit par le type affiché : jamais répété entre guillemets (et jamais en français sur une page d'une autre langue).
const RE_MOT_TYPE_CACHE = /^(restos?|restaurants?|ristorant[ei]|restaurantes?|manger|mange|diner|dinner|cena|cenar|comer|mangiare|eat|food|soirs?|soiree|tard|late|ouverts?|ouvertes?|open|bars?|pubs?|clubs?|boites?|discotheques?|discoteca|nightclubs?|cocktails?|rooftops?|lounges?)$/;
function motTrouveCache(mots, visible, cache) {
  // seulement l'étiquette sourcée de l'index
  if (mots.some((m) => RE_LGBT.test(m)) && motLgbtEntier(cache, 'lgbtq')) return 'LGBTQ+';
  const caches = mots.filter((m) => m.length >= 3 && !RE_MOT_TYPE_CACHE.test(m) && !visible.includes(m) && cache.includes(m));
  if (!caches.length) return '';
  // Panel tour 27 : le mot qui explique le résultat, sans guillemets.
  return caches.some((m) => RE_LGBT.test(m)) ? 'LGBTQ+' : caches.join(' ');
}
// Recherche en chinois et en arabe (08/12/2026, panel « curieux » tour 2 : « 尼斯 » donnait Hyères, « 餐厅 » / « مطعم » rien,
// aucune suggestion) : les noms de villes, de rubriques et de styles sont ramenés à leur mot latin avant la recherche
// (« 尼斯 » → nice, « مطعم » → restaurant), qui marche alors comme en français.
const JOURS_RECH = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOTS_LATINS = {
  // Panel tour 32 : demain, les jours, « prochain ».
  ...Object.fromEntries('الأحد الاثنين الثلاثاء الأربعاء الخميس الجمعة السبت'.split(' ').map((w, i) => [w, JOURS_RECH[i]])), 'غدا': 'demain', 'غداً': 'demain', 'بكرة': 'demain', '明天': 'demain', '明晚': 'demain', '晚上': '', 'يوم': '', 'عطلة': '', '下周末': 'week end prochain', 'القادمة': 'prochain', 'القادم': 'prochain', 'المقبل': 'prochain',
  '会员': 'premium', '订阅': 'abonnement', '发票': 'facture', '统计': 'statistiques', 'اشتراك': 'abonnement', 'فاتورة': 'facture', 'إحصائيات': 'statistiques', 'حلال': 'halal', '清真': 'halal',
  '尼斯': 'nice', '戛纳': 'cannes', '康城': 'cannes', '摩纳哥': 'monaco', '蒙特卡洛': 'monte carlo', '昂蒂布': 'antibes', '瑞昂莱潘': 'juan les pins', '土伦': 'toulon', '圣特罗佩': 'saint tropez', '芒通': 'menton', '弗雷瑞斯': 'frejus', '耶尔': 'hyeres', '蔚蓝海岸': 'cote azur', '瓦尔': 'var',
  '餐厅': 'restaurant', '饭店': 'restaurant', '餐馆': 'restaurant', '晚餐': 'restaurant', '宵夜': 'manger', '吃': 'manger', '夜店': 'club', '俱乐部': 'club', '酒吧': 'bar', '屋顶': 'rooftop', '今晚': 'ce soir', '周末': 'week end', '免费': 'gratuit', '学生': 'etudiant', '音乐节': 'festival', '活动': 'activite', '续摊': 'after',
  '电子': 'techno', '浩室': 'house', '说唱': 'rap', '非洲': 'afro', '拉丁': 'latino', '新年': 'nouvel an', '跨年': 'nouvel an',
  'نيس': 'nice', 'كان': 'cannes', 'موناكو': 'monaco', 'مونتي كارلو': 'monte carlo', 'أنتيب': 'antibes', 'جوان لي بان': 'juan les pins', 'تولون': 'toulon', 'سان تروبيه': 'saint tropez', 'منتون': 'menton', 'مونتون': 'menton', 'فريجوس': 'frejus', 'الكوت دازور': 'cote azur',
  'مطعم': 'restaurant', 'مطاعم': 'restaurant', 'المطاعم': 'restaurant', 'عشاء': 'restaurant', 'أكل': 'manger', 'طعام': 'manger', 'نادي': 'club', 'نوادي': 'club', 'النوادي': 'club', 'ملهى': 'club', 'حانة': 'bar', 'حانات': 'bar', 'بار': 'bar', 'الليلة': 'ce soir', 'نهاية الأسبوع': 'week end', 'مجاني': 'gratuit', 'مجانية': 'gratuit', 'طلاب': 'etudiant', 'الطلاب': 'etudiant', 'طلابية': 'etudiant', 'مهرجان': 'festival', 'مهرجانات': 'festival', 'المهرجانات': 'festival', 'أنشطة': 'activite',
  // Panel tour 28 : mot vide ; sécurité et
  // enfants ramenés au mot latin que comprend la recherche (« 安全 » → sécurité, « أطفال » → enfants).
  // Panel tour 29 : « ليلي » (nocturne) est un adjectif, jamais
  // un mot cherché ; « مطعم ليلي » (resto de nuit) : manger tard.
  'مطعم ليلي': 'manger tard', 'مطاعم ليلية': 'manger tard', 'المطاعم الليلية': 'manger tard',
  'في': '', 'إلى': '', 'ليلي': '', 'ليلية': '', 'الليلي': '', 'الليلية': '', '安全': 'securite', 'آمن': 'securite', 'آمنة': 'securite', 'أمان': 'securite', 'خطير': 'dangereux',
  '孩子': 'enfants', '儿童': 'enfants', '小孩': 'enfants', '家庭': 'famille', 'أطفال': 'enfants', 'الأطفال': 'enfants', 'عائلة': 'famille', 'عائلي': 'famille',
  // Panel tour 30 : pages pro et Teufy (« 联系 », « اتصال » → contact ; « Teufy 是什么 », « ما هو Teufy » → qui est Teufy ; partenaire).
  '轮椅': 'wheelchair', '无障碍': 'accessibility', 'كرسي متحرك': 'wheelchair', 'ذوي الإعاقة': 'handicap', '年龄': 'age', '最低年龄': 'age', 'العمر': 'age', 'عمر': 'age', 'السن': 'age', '着装': 'dress code', 'لباس': 'tenue', 'اللباس': 'tenue',
  '联系方式': 'contact', '联系': 'contact', 'اتصال': 'contact', 'اتصل': 'contact', 'تواصل': 'contact', '是什么': 'what is', 'ما هو': 'what is', 'ما هي': 'what is', '合作伙伴': 'partenaire', '合作': 'partenaire', 'شريك': 'partenaire', 'شراكة': 'partenaire', '优惠码': 'code promo', 'خصم': 'discount',
  '约会': 'date', 'موعد': 'date', 'مواعيد': 'date', '爵士': 'jazz', 'جاز': 'jazz', '圣诞节': 'noel', '圣诞': 'noel', 'عيد الميلاد': 'noel', '同志': 'gay', 'مثليين': 'gay',
  // panel tour 31
  'تكنو': 'techno', 'هاوس': 'house', 'راب': 'rap', 'أفرو': 'afro', 'لاتيني': 'latino', 'رأس السنة': 'nouvel an', 'ديسمبر': 'decembre', 'يناير': 'janvier', 'تيوفي': 'teufy', 'من هو': 'who is',
  // Panel tour 25 : « 音乐 派对 », « حفلة موسيقى » (musique, soirée, concert) ne cassent plus la recherche par style.
  '音乐会': 'concert', '演唱会': 'concert', '音乐': 'musique', '派对': 'soiree', '聚会': 'soiree', 'حفلة موسيقية': 'concert', 'حفل موسيقي': 'concert', 'موسيقى': 'musique', 'حفلة': 'soiree', 'سهرة': 'soiree',
};
// un mot arabe entier seulement (« بار » pas dans « أخبار »)
const RE_LATINS = new RegExp(`(?<![\\u0600-\\u06ff])(?:${Object.keys(MOTS_LATINS).sort((a, b) => b.length - a.length).join('|')})(?![\\u0600-\\u06ff])`, 'g');
const versLatin = (x) => String(x || '').replace(/(\d{1,2})月(\d{1,2})[日号]?/g, ' $2/$1 ').replace(/(?:周|星期|礼拜)([日一二三四五六天])/g, (m, d) => ` ${JOURS_RECH['日一二三四五六天'.indexOf(d) % 7]} `).replace(RE_LATINS, (m) => ` ${MOTS_LATINS[m]} `).replace(/\s+/g, ' ').trim();

// --- Fluidité des changements de page (08/12/2026) : fonctions pures, testées par tests/fluidite.test.mjs -------------
// Identifiant de la soirée d'une adresse de fiche (…/soiree/<id>/, dans toutes les langues), sinon null.
function idSoiree(adresse) {
  try { return (new URL(adresse, 'https://teufyparty.com/').pathname.match(/\/soiree\/([^/]+)\/?$/) || [])[1] || null; } catch { return null; }
}
// Retour en arrière (bouton « précédent » ou geste) : la page glisse dans l'autre sens. activation = navigation.activation.
function estRetour(activation) {
  const de = activation?.from?.index, vers = activation?.entry?.index;
  return activation?.navigationType === 'traverse' && Number.isInteger(de) && Number.isInteger(vers) && vers < de;
}
// Barre de chargement finie à l'arrivée : seulement si elle a eu le temps d'apparaître (plus de 150 ms) et pour une
// navigation récente partie d'un lien du site (pas un ancien onglet rouvert).
function finirBarre(depart, maintenant) { const d = maintenant - depart; return Number.isFinite(d) && d > 150 && d < 15000; }
// Élément qui s'enfonce sous le doigt : dans une carte de soirée, toute la carte (sauf le cœur et le bouton Billets,
// qui réagissent seuls) ; ailleurs, le lien ou le bouton touché.
const TOUCHABLES = 'a[href], button, summary, label, [role=button]';
const CARTES_TOUCHABLES = '.carte, .carte-texte, .actu, .fiche-lieu, .vitrine-item, .spot-carte, .orga-carte, .hp-soiree';
function cibleAppui(cible) {
  const t = cible?.closest?.(TOUCHABLES); if (!t || t.disabled) return null;
  if (t.matches('button, .bouton, label, summary')) return t;
  return t.closest(CARTES_TOUCHABLES) || t;
}

// --- Recherche par phrase et couche de recherche (panel tour 22, plainte du directeur sur iPhone : « avant on pouvait taper une
// phrase, ça comprenait les mots ») : fonctions pures, testées par tests/panel22-recherche.test.mjs. q : texte normalisé a-z0-9.
const netRech = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const RE_T_CLUB = /(^| )(boites?|clubs?|discotheques?|discoteca|discoteche|discotecas|disco|nightclubs?|night clubs?)( |$)/;
const RE_T_BAR = /(^| )(bars?|pubs?|cocktails?|rooftops?|lounges?|speakeasy|beach clubs?)( |$)/;
const RE_T_RESTO = /(^| )(restos?|restaurants?|ristorant[ei]|restaurantes?|manger|mange|bouffer|diner|dinner|cena|cenar|comer|mangiare|eat|food|faim|kebabs?|pizzas?|pizzeria|burgers?|tacos|sushis?|snacks?|grecs?)( |$)/;
const RE_TARD = /(^| )(tard|late|tardi|tarde|nuit|after|matin|[0-6] ?h\d*|[0-6] heures?|[2-5] ?am|minuit|midnight)( |$)/;
// Une phrase qui parle d'une soirée (style, jour, « soirée ») : les soirées restent en tête, les lieux viennent juste après.
const RE_SOIREE_MOT = /(^| )(soirees?|party|parties|fete|fetes|teufs?|techno|tekno|house|rap|afro|shatta|latino|reggaeton|dj|concerts?|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday|demain|tomorrow|week end|weekend|nouvel an|reveillon|etudiante?s?)( |$)/;
// Panel tour 23 : « ouvert », « ce soir », « maintenant », « tard » (6 langues en lettres latines) : seulement les lieux ouverts ce soir.
const RE_CE_SOIR = /(^| )(ce soir|tonight|maintenant|now|ouverts?|ouvertes?|open|stasera|aperti|aperto|aperta|esta noche|abiertos?|abiertas?|abierto|abierta)( |$)/;
// Intention « lieu » : « bar ouvert tard Cannes », « boite ce soir nice », « bar lgbt nice », « sushi Antibes ».
function intentionLieu(q) {
  const m = ` ${netRech(q)} `;
  if (m.trim().length < 3) return null;
  const club = RE_T_CLUB.test(m), sport = RE_SPORT.test(m), bar = RE_T_BAR.test(m) || sport, lgbt = RE_LGBT.test(m);
  const cuisine = m.trim().split(' ').filter((w) => (RE_CUISINE_MOT.test(w) || /^(kebabs?|pizzas?|pizzeria|burgers?|tacos|grecs?|snacks?)$/.test(w)) && w !== 'cuisine');
  const resto = RE_T_RESTO.test(m) || cuisine.length > 0;
  if (!club && !bar && !resto && !lgbt) return null;
  const k = Object.keys(VILLES_CLUBS).sort((a, b) => b.length - a.length).find((v) => m.includes(` ${v} `));
  // Panel tour 23 : manger après la boîte = des adresses où manger, pas des boîtes.
  const type = (resto && !club && !bar) || destinationEntree(q) ? 'resto' : club && bar ? 'nuit' : club ? 'club' : bar ? 'bar' : 'nuit';
  // Panel tour 25 : « boîte de nuit » nomme une boîte, pas une heure tardive.
  return { type, ville: k ? VILLES_CLUBS[k][0] : '', villeNom: k ? VILLES_CLUBS[k][1] : '', lgbt, tard: RE_TARD.test(m.replace(/ (boites?|clubs?|discotheques?) de nuit /g, ' $1 ')), cuisine, sport, soiree: type !== 'resto' && RE_SOIREE_MOT.test(m), ceSoir: RE_CE_SOIR.test(m) || /(^| )(tard|late|tardi|tarde)( |$)/.test(m), mangeNuit: !!destinationEntree(q) };
}
const RE_SNACK_MOT = /^(kebabs?|grecs?|snacks?)$/;
// Panel tour 28 : une étiquette cite un mot tapé, ou plusieurs seulement s'ils forment un nom connu
// (« pony pony run run ») ; jamais un bout de phrase. noms : textes cherchables des soirées et des lieux.
const etiquetteMots = (rest, noms = []) => { const r = String(rest || '').trim(); if (!r) return ''; if (!r.includes(' ')) return r; const t = ` ${netRech(r)} `; return (noms || []).some((n) => ` ${netRech(n)} `.includes(t)) ? r : ''; };
// Panel tour 28 : la liste complète reprend la réponse de la couche quand elle est dédiée (phrase qui répond à la question) ou qu'elle
// donne les lieux ouverts le jour tapé ; r : résultat de reponseRecherche.
// Panel tour 28 : les lieux LGBTQ+ du guide (marqués par leurs
// sources), présentés pour ce qu'ils sont.
const SANS_SOIREE_LGBT = { fr: 'Pas de soirée LGBTQ+ annoncée pour l’instant ; les lieux LGBTQ+ du guide (d’après leurs sources) :', en: 'No LGBTQ+ party listed for now; the LGBTQ+ places in our guide (according to their sources):', it: 'Nessuna serata LGBTQ+ annunciata per ora; i locali LGBTQ+ della guida (secondo le loro fonti):', es: 'Ninguna fiesta LGBTQ+ anunciada por ahora; los locales LGBTQ+ de la guía (según sus fuentes):', zh: '暂无 LGBTQ+ 派对；指南中的 LGBTQ+ 场所（依据其来源）：', ar: 'لا توجد حفلة LGBTQ+ معلنة حاليًا؛ أماكن LGBTQ+ في الدليل (حسب مصادرها):' };
// panel tour 31 : un lieu nommé (« le six »)
const teteActive = (r) => !!(r && (r.infoDediee || r.oJ?.length || r.lieuSeul || r.nommes?.length || r.pro));
const villeDuLieu = (x) => String(x?.d || '').split(' · ')[1] || '';
function grouperParVille(l) {
  const ordre = [];
  for (const x of l) { const v = villeDuLieu(x); if (!ordre.includes(v)) ordre.push(v); }
  ordre.sort((a, b) => (+(netRech(a) !== 'nice')) - (+(netRech(b) !== 'nice')));
  return ordre.flatMap((v) => l.filter((x) => villeDuLieu(x) === v));
}
const groupesVille = (l) => { const m = new Map(); for (const x of l || []) { const v = villeDuLieu(x); if (!m.has(v)) m.set(v, []); m.get(v).push(x); } return [...m]; };
const TYPES_INTENTION = { club: /^Club\b/, bar: /^(Bar|Pub|Rooftop|Lounge|Beach club)\b/, nuit: /^(Club|Bar|Pub|Rooftop|Lounge|Beach club)\b/, resto: /^(Resto du soir|Restaurant|Manger tard)\b/ };
// Contrôle terrain du 09/12/2026 : une recherche de soirée
// sans mot de cuisine ne propose jamais un restaurant dans les lieux trouvés par les mots.
const lieuHorsSujet = (x, q) => { const m = ` ${netRech(q)} `; return RE_SOIREE_MOT.test(m) && !RE_T_RESTO.test(m) && TYPES_INTENTION.resto.test(x?.d || ''); };
const MOTS_HORS_NOM = new Set(('ouvert ouverts ouverte ouvertes open ce cet cette soir tonight now maintenant ou where de nuit night tard late a au aux the in at le la les l un une des du d en pour avec et je veux cherche trouver un bon good best meilleur meilleurs pas cher cheap is there any some quel quels quelle bien sympa near me pres moi apres after matin manger eat food faim'
  // Panel tour 27 : mots d'une question pratique (match, prix d'entrée), jamais pris pour un nom de lieu ni une chose « annoncée ».
  + ' watch watching regarder voir mater guardare ver football foot soccer match matchs matches rugby sport sports calcio partita futbol partido how much combien prix tarif tarifs price prices cost costs entry entree entrance fee ingresso entrada prezzo precio cuanto quanto').split(' '));
// Lieux de l'index qui répondent à l'intention : type + ville ; LGBTQ+ seulement si marqués par leurs sources ; « tard » : fermeture la
// plus tardive d'abord ; cuisine : les adresses qui la nomment, sinon les restos de la ville (repli dit). Panel tour 23 : avec « ce soir »,
// les lieux fermés ce soir sont retirés, les ouverts passent devant les horaires non publiés. Jamais deviné.
function lieuxPourIntention(index, it, q = '', max = 8, statutDe = null) {
  if (!it || !Array.isArray(index)) return { lieux: [], repli: false, statuts: new Map() };
  const villeN = it.villeNom ? netRech(it.villeNom) : '';
  const dansVille = (x) => !villeN || ` ${netRech(`${x.d} ${x.q}`)} `.includes(` ${villeN} `);
  const typeRe = it.lgbt ? TYPES_INTENTION.nuit : TYPES_INTENTION[it.type];
  let l = index.filter((x) => x && typeRe.test(x.d || '') && dansVille(x) && (!it.lgbt || motLgbtEntier(x.q, 'lgbtq')));
  // Manger après la boîte : seulement les adresses « manger tard » de la ville tapée (sans ville : la page /manger-tard/ suffit).
  if (it.mangeNuit) { if (!villeN) return { lieux: [], repli: false, statuts: new Map() }; l = l.filter((x) => /^Manger tard/.test(x.d || '')); }
  const motsQ = netRech(q).split(' ').filter(Boolean);
  const ville = new Set(villeN.split(' '));
  // Panel tour 28 : les mots vides (soirée, fête, sortir…)
  // ne sont jamais pris pour un nom de lieu.
  const restants = motsQ.filter((w) => w.length > 1 && !ville.has(w) && !MOTS_HORS_NOM.has(w) && !VIDES_RECHERCHE.has(w) && !RE_T_CLUB.test(` ${w} `) && !RE_T_BAR.test(` ${w} `) && !RE_T_RESTO.test(` ${w} `) && !RE_TARD.test(` ${w} `) && !RE_LGBT.test(w) && !it.cuisine.includes(w) && !Object.keys(VILLES_CLUBS).some((v) => v.split(' ').includes(w)));
  let repli = false;
  if (it.type === 'resto' && it.cuisine.length) {
    // Panel tour 28 : kebab, grec et snack se valent.
    const exactC = (x) => +!it.cuisine.some((w) => x.q.includes(w.replace(/s$/, ''))), nuitC = (x) => +!/^Manger tard/.test(x.d || ''), niceC = (x) => +(!villeN && !` ${netRech(x.d)} `.includes(' nice '));
    const c = l.filter((x) => it.cuisine.some((w) => (RE_SNACK_MOT.test(w) ? ['kebab', 'snack', 'grec'] : [w.replace(/s$/, '')]).some((v) => ` ${x.q} `.includes(v))))
      .map((x, i) => [x, i]).sort((a, b) => exactC(a[0]) - exactC(b[0]) || nuitC(a[0]) - nuitC(b[0]) || niceC(a[0]) - niceC(b[0]) || a[1] - b[1]).map((x) => x[0]);
    if (c.length) l = c; else if (villeN) repli = true; else l = [];
  }
  // Panel tour 26 (concurrents : « glass club » ne trouvait pas le Glass Club, classé « Bar à cocktails » : le mot « club » écrasait le
  // nom) : un nom de lieu tapé avec un mot courant (« club », « bar ») trouve ce lieu, quel que soit son type.
  if (restants.length) { const n = l.filter((x) => restants.every((w) => x.q.includes(w)));
    if (n.length) l = n;
    else { const nom = index.filter((x) => x && (TYPES_INTENTION.nuit.test(x.d || '') || TYPES_INTENTION.resto.test(x.d || '')) && dansVille(x) && restants.every((w) => ` ${x.q} `.includes(` ${w} `))); if (nom.length) l = nom; } }
  // Panel tour 24 : sans ville, avec « ce soir / ouvert »,
  // les lieux OUVERTS ce soir d'après leurs horaires publiés (Nice d'abord) ; jamais un lieu sans horaires.
  const sansVilleSoir = !villeN && !restants.length && !!(it.ceSoir && statutDe) && it.type !== 'resto';
  if (!villeN && !restants.length && !it.lgbt && !(it.type === 'resto' && it.cuisine.length) && !sansVilleSoir) return { lieux: [], repli: false, statuts: new Map() };
  const statuts = new Map();
  let fermes = 0;
  // Panel tour 25 : avec une ville, les boîtes fermées ce
  // soir restent (après les ouvertes, avec « Fermé ce soir » et leur prochaine soirée) ; de même quand plus rien ne resterait.
  if (it.ceSoir && statutDe) { for (const x of l) statuts.set(x, statutDe(x) || { cls: '' }); const n0 = l.length, ouverts = l.filter((x) => statuts.get(x).cls !== 'ferme'); fermes = n0 - ouverts.length;
    if (!(villeN && (it.type === 'club' || !ouverts.length))) l = ouverts; }
  const OUVERT = new Set(['ouvert', 'soiree', 'bientot']), st = (x) => statuts.get(x) || { cls: '' };
  if (sansVilleSoir) l = l.filter((x) => OUVERT.has(st(x).cls));
  const nice = (x) => (sansVilleSoir && !` ${netRech(x.d)} `.includes(' nice ') ? 1 : 0);
  // Panel tour 26 :
  // les lieux ouverts MAINTENANT d'abord, puis ceux qui ouvrent ce soir (sauf « tard » : l'heure de fermeture range).
  const rangSt = (x) => (!statuts.size ? 0 : st(x).cls === 'ouvert' || (it.tard && OUVERT.has(st(x).cls)) ? 0 : OUVERT.has(st(x).cls) ? 1 : st(x).cls === 'ferme' ? 8 : 6);
  const finSt = (x) => (it.tard && statuts.size && OUVERT.has(st(x).cls) ? -(st(x).fin ?? 0) : 0);
  const precis = motsQ.filter((w) => /^(cocktails?|rooftops?|pubs?|lounges?|beach|clubs?|bars?)$/.test(w)).map((w) => w.replace(/s$/, ''));
  // Panel tour 26 : le type précis tapé (rooftop, pub, lounge, cocktail,
  // beach) passe avant le mot général (bar, club).
  const manque = (x, w) => !netRech(x.d).includes(w), general = (w) => w === 'bar' || w === 'club';
  const rang = (x) => (it.tard && !(x.a === 1 || /^Manger tard/.test(x.d || '')) ? 4 : 0) + precis.filter((w) => !general(w) && manque(x, w)).length * 6 + precis.filter((w) => general(w) && manque(x, w)).length * 2 + (it.type === 'club' && /^Club/.test(x.d) ? 0 : 1) + (it.sport && !/^Pub\b/.test(x.d || '') ? 1 : 0);
  // Panel tour 29 : un lieu fermé pour la saison (dates publiées)
  // passe après tous les autres, avec sa mention.
  const horsSaisonL = (x) => (statutDe ? +/^horsSaison/.test((statuts.get(x) || statutDe(x) || {}).cle || '') : 0);
  const tries = l.map((x, i) => [x, i]).sort((a, b) => (+!!a[0].ro) - (+!!b[0].ro) || horsSaisonL(a[0]) - horsSaisonL(b[0]) || rangSt(a[0]) - rangSt(b[0]) || finSt(a[0]) - finSt(b[0]) || nice(a[0]) - nice(b[0]) || rang(a[0]) - rang(b[0]) || a[1] - b[1]).map((x) => x[0]).slice(0, max);
  // Panel tour 28 : sans ville, les lieux sont groupés par ville (Nice
  // d'abord, puis les villes dans l'ordre où elles arrivent), l'ordre de chaque ville gardé.
  // « tard » : l'heure de fermeture la plus tardive reste le premier critère.
  const parVille = sansVilleSoir && !it.tard;
  return { lieux: parVille ? grouperParVille(tries) : tries, repli, statuts, fermes, parVille };
}
// Panel tour 27 : le nom d'un lieu tapé avec des mots que
// Teufy n'a pas (dress code, entrée) : la fiche du lieu. Un mot de 4 lettres ou plus, entier dans le nom, ou début du nom collé (« jimmyz »
// pour « Jimmy'z Monte-Carlo », 5 lettres ou plus) ; jamais une ville, un style, un mot courant ni un mot de type de lieu.
function lieuxNommes(index, mots) {
  const ms = (mots || []).filter((w) => w.length >= 4 && !MOTS_HORS_NOM.has(w) && !VIDES_RECHERCHE.has(w) && !SYN_RECHERCHE.ville[w] && !SYN_RECHERCHE.style[w] && !NOMS_CLUB_COMMUNS.test(w) && ![RE_T_CLUB, RE_T_BAR, RE_T_RESTO, RE_TARD].some((re) => re.test(` ${w} `)));
  if (!ms.length || !Array.isArray(index)) return [];
  return index.filter((x) => x && !/^artistes\//.test(x.u || '') && (TYPES_INTENTION.nuit.test(x.d || '') || TYPES_INTENTION.resto.test(x.d || '')) && ms.some((w) => { const n = netRech(x.n).replace(/^(le|la|les|l|the) /, '');
    return ` ${n} `.includes(` ${w} `) || (w.length >= 5 && n.replace(/ /g, '').startsWith(w)); }));
}
// Panel tour 30 : un nom de lieu de plusieurs mots tapé
// en entier (« high club », « le six ») est reconnu même si un de ses mots est court ou un mot de type de lieu (« club »).
function lieuxNomEntier(index, q) {
  const m = ` ${netRech(q)} `; if (!Array.isArray(index)) return [];
  return index.filter((x) => { if (!x || /^artistes\//.test(x.u || '') || !(TYPES_INTENTION.nuit.test(x.d || '') || TYPES_INTENTION.resto.test(x.d || ''))) return false;
    const n = netRech(x.n), n0 = n.replace(/^(le|la|les|l|the) /, '');
    if (n.split(' ').length < 2 || n0.split(' ').every((w) => NOMS_CLUB_COMMUNS.test(w) || VIDES_RECHERCHE.has(w) || MOTS_HORS_NOM.has(w) || SYN_RECHERCHE.ville[w])) return false;
    return m.includes(` ${n} `) || (n0.includes(' ') && m.includes(` ${n0} `)); });
}
// « Ce détail n'est pas sur Teufy » seulement si un mot tapé n'est ni le nom du lieu, ni un moment (« ce soir », un jour), ni une ville
// (panel tour 30 : « high club ce soir » commençait par cette phrase hors sujet).
const MOTS_MOMENT = /^(soir|soiree|ce|cet|cette|ce soir|tonight|today|demain|tomorrow|domani|manana|stasera|noche|hoy|oggi|aujourd|hui|maintenant|now|week|end|weekend)$/;
const detailDemande = (mots, nommes) => (mots || []).some((w) => w.length > 1 && !(nommes || []).some((x) => ` ${netRech(x.n)} `.includes(` ${w} `)) && !MOTS_HORS_NOM.has(w) && !VIDES_RECHERCHE.has(w) && !SYN_RECHERCHE.ville[w]
  && !MOTS_MOMENT.test(w) && !RE_CE_SOIR.test(` ${w} `) && !JOURS_RECH.includes(w) && !JOURS_LANGUES.some((l) => l.includes(w)) && ![RE_T_CLUB, RE_T_BAR, RE_T_RESTO].some((re) => re.test(` ${w} `)));
const DETAIL_LIEU = { fr: 'Ce détail n’est pas sur Teufy : la fiche du lieu donne ses liens officiels.', en: 'This detail is not on Teufy: the venue page gives its official links.', it: 'Questo dettaglio non è su Teufy: la scheda del locale riporta i suoi link ufficiali.', es: 'Este detalle no está en Teufy: la ficha del local da sus enlaces oficiales.', zh: 'Teufy 上没有这一细节：场所页面提供其官方链接。', ar: 'هذه التفاصيل غير موجودة على Teufy: صفحة المكان تعطي روابطه الرسمية.' };
// Panel tour 27 : jour + ville tapés sans soirée ce
// jour-là : les clubs et bars de la ville ouverts ce soir-là d'après leurs horaires publiés (jamais un lieu sans horaires). jourIso : 1 =
// lundi … 7 = dimanche ; mmjj : date (saison). Les clubs d'abord, puis l'heure de fermeture la plus tardive.
function lieuxOuvertsLeJour(index, villeNom, jourIso, mmjj, max = 6) {
  const v = netRech(villeNom); if (!v || !Array.isArray(index)) return [];
  return index.filter((x) => x && Array.isArray(x.h) && x.h.length && TYPES_INTENTION.nuit.test(x.d || '') && ` ${netRech(x.d)} `.includes(` ${v} `)).map((x) => {
    const r = statutLieu({ plages: x.h, saison: x.sa === 1 ? true : x.sa || null }, { jour: jourIso, min: 22 * 60, mmjj });
    const p = plagesMinuit(x.h).find((y) => (y.j || []).includes(jourIso));
    return ['ouvert', 'bientot'].includes(r.cls) && p ? { x, de: p.de, a: p.a, fin: r.fin ?? 0 } : null; }).filter(Boolean)
    .sort((a, b) => (+!/^Club/.test(a.x.d)) - (+!/^Club/.test(b.x.d)) || b.fin - a.fin).slice(0, max);
}
// Panel tour 27 : festivals. 1) Un style tapé (« afro », « techno ») : les festivals de l'index (souvent hors
// saison) ne prennent plus 4 lignes sur 10 : une seule ligne vers la page Festivals, en fin. 2) « summer festival », « festival été » :
// les festivals du guide avec leur période (jamais « No party »), du plus proche au plus lointain. auj : AAAA-MM-JJ.
const RE_FESTIVAL_MOT = /(^| )(festivals?|festivales|festivali|fest)( |$)/;
const RE_SAISON_FEST = /^(summer|ete|estate|verano|ete|ouverture|open air|plein air|2026|2027|ce|cet|cette|this|next|prochain|prochains|prochaine|les|des|du|de|of|the|di|del|dell|in|en|a)$/;
function festivalsDuGuide(index, auj, max = 6) {
  const c = +String(auj || '').slice(5, 7) || 1, ecart = (x) => (Array.isArray(x.mo) && x.mo.length ? Math.min(...x.mo.map((m) => (m - c + 12) % 12)) : 12);
  return (Array.isArray(index) ? index : []).filter((x) => x && /^Festival\b/.test(x.d || '')).map((x, i) => [x, i]).sort((a, b) => ecart(a[0]) - ecart(b[0]) || a[1] - b[1]).map((x) => x[0]).slice(0, max);
}
const FESTIVALS_GUIDE = { fr: 'Les festivals du guide, du plus proche au plus lointain, avec leur période :', en: 'The festivals in our guide, soonest first, with their dates:', it: 'I festival della guida, dal più vicino al più lontano, con il loro periodo:', es: 'Los festivales de la guía, del más cercano al más lejano, con sus fechas:', zh: '指南中的音乐节，按时间由近及远，附举办时间：', ar: 'مهرجانات الدليل، من الأقرب إلى الأبعد، مع مواعيدها:' };
const OUVERTS_JOUR = { fr: 'Clubs et bars ouverts {j} à {v}', en: 'Clubs and bars open on {j} in {v}', it: 'Discoteche e bar aperti {j} a {v}', es: 'Discotecas y bares abiertos el {j} en {v}', zh: '{v} {j}营业的夜店和酒吧', ar: 'النوادي والحانات المفتوحة يوم {j} في {v}' };
// Manger la nuit (« kebab à 3h à Nice », « où manger après la boîte », « manger à 3h ») : Entrée mène à /manger-tard/.
const RE_MANGER_MOT = /(^| )(manger|mange|mang|faim|bouffer|bouffe|kebabs?|pizzas?|snacks?|burgers?|tacos|grecs?|food|eat|eating|hungry|mangiare|mangiamo|comer|comemos|cenare|cenar)( |$)/;
// Panel tour 23 : « après la boîte » en italien et en espagnol aussi.
const RE_NUIT_TARD = /(^| )([0-6] ?h\d*|[0-6] heures?|tard|late|nuit|night|apres (la |le )?(boite|soiree|club|teuf)|dopo (la |il )?(discoteca|serata|festa|club|locale)|despues (de )?(la |el )?(discoteca|fiesta|club|disco|antro)|after( the)?( club| party)?|minuit|midnight|mezzanotte|medianoche|[2-5] ?am)( |$)/;
// Panel tour 30 : une phrase
// qui nomme Teufy avec un mot de page pro (partenaire, avantages, contact, qui est) : cette page, sans soirée ni lieu au hasard.
const PAGES_PRO = ['partenaires/', 'avantages/', 'contact/', 'a-propos/'];
function pagePro(q) { const m = netRech(q); if (RE_PRO.test(m)) return 'partenaires/'; if (!/(^| )(teufy|you|vous|nous)( |$)/.test(m)) return null; const r = RACCOURCIS_BASE.find(([re, , u]) => PAGES_PRO.includes(u) && new RegExp(re).test(m)); return r ? r[2] : null; }
function destinationEntree(q) { const m = ` ${netRech(q)} `; return RE_MANGER_MOT.test(m) && RE_NUIT_TARD.test(m) ? 'manger-tard/' : pagePro(q); }
// Prix maximum tapé (« moins de 30 euros », « under 50 euros », « - de 20 € », « max 15€ », « 30 € max ») : { max, incl, texte } ou null.
// Jamais un âge, une heure ou un nombre de personnes. incl : « max », « jusqu'à » (≤) ; sinon « moins de » (<).
const prepPrix = (x) => ` ${String(x || '').toLowerCase().replace(/€/g, ' euros ').replace(/(\d)(euros?|eur|e)(?![a-z])/g, '$1 $2').replace(/\s+/g, ' ').trim()} `;
function prixMaxDe(x) {
  const s = prepPrix(x), U = '(?:euros?|eur|e|balles|bucks)', pas = '(?!\\s*(?:ans?|years?|h|heures?|min\\w*|km|pers\\w*|places?|am|pm)(?:\\s|$))';
  // Panel tour 23 : fourchette « entre 10 et 20 € », « between 10 and
  // 20 euros », « tra 10 e 20 euro », « entre 10 y 20 euros », « de 10 à 20 € », « 10-20 € » : prix minimum et maximum (bornes comprises).
  const f = s.match(new RegExp(`\\s((?:entre|between|tra|fra|from|de|da|di)\\s+(\\d{1,4})(?:\\s*${U})?\\s+(?:et|and|e|y|a|à|to|-)\\s+(\\d{1,4})\\s*${U})(?=\\s)`))
    || s.match(new RegExp(`\\s((\\d{1,4})\\s*-\\s*(\\d{1,4})\\s*${U})(?=\\s)`));
  if (f && +f[2] >= 0 && +f[3] > +f[2] && +f[3] <= 2000) return { max: +f[3], incl: true, texte: f[1], min: +f[2] };
  const m = s.match(new RegExp(`\\s((?:moins de|moins d|under|less than|below|cheaper than|max(?:imum)?|maxi|jusqu a|jusqua|jusqu'a|pas plus de|au plus|meno di|menos de|hasta|up to|sous)\\s+(\\d{1,4})(?:\\s*${U})?)${pas}(?=\\s)`))
    || s.match(new RegExp(`\\s((?:-\\s*de|-|<)\\s*(\\d{1,4})\\s*${U})(?=\\s)`))
    || s.match(new RegExp(`\\s((\\d{1,4})\\s*${U}\\s*(?:max(?:imum)?|maxi|ou moins|or less|au plus|tops?))(?=\\s)`))
    || s.match(new RegExp(`\\s((\\d{1,4})\\s*${U}\\s*max(?:imum)?)(?=\\s)`));
  if (!m) return null;
  const max = +m[2]; if (!(max > 0) || max > 2000) return null;
  return { max, incl: /max|jusqu|pas plus|au plus|up to|hasta|ou moins|or less|tops?/.test(m[1]), texte: m[1] };
}
const prixDansMax = (p, pm) => !pm || (p != null && p !== '' && Number.isFinite(+p) && (pm.incl ? +p <= pm.max : +p < pm.max) && (pm.min == null || +p >= pm.min));
const PUCE_PRIX = { fr: ['Moins de {n} €', '{n} € max', 'De {m} à {n} €'], en: ['Under €{n}', '€{n} max', '€{m} to €{n}'], it: ['Meno di {n} €', 'Max {n} €', 'Da {m} a {n} €'], es: ['Menos de {n} €', 'Máx. {n} €', 'De {m} a {n} €'], zh: ['低于 {n} €', '最多 {n} €', '{m} 至 {n} €'], ar: ['أقل من {n} €', '{n} € كحد أقصى', 'من {m} إلى {n} €'] };
const pucePrix = (L, pm) => tx(PUCE_PRIX, L)[pm.min != null ? 2 : pm.incl ? 1 : 0].replace('{m}', pm.min).replace('{n}', pm.max);
// Un seul moteur pour la couche et la page après Entrée (panel tour 23) : comprendreRecherche lit la phrase, etapesRecherche donne
// l'ordre d'élargissement (la date d'abord ; jamais le prix), soireesRecherche applique les règles de l'agenda. Tests : panel23-recherche.
// Jours en anglais, italien et espagnol (panel tour 23 : « techno sabato » ne comprenait pas « sabato »).
const JOURS_LANGUES = [['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], ['domenica', 'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato'], ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']];
// Familles de mots compris (panel tour 31 : écrites « valeur:mot|mot;valeur:… » pour alléger le script). Historique : ville, style, moment,
// prix, thèmes cachés (étudiant, after : panel tours 2 et 22), Noël (tour 31), Nouvel An (tour 18), accès et transports (tour 25).
const synFam = (t) => Object.fromEntries(t.split(';').flatMap((g) => { const [v, l] = g.split(':'); return l.split('|').map((k) => [k, v]); }));
const SYN_RECHERCHE = {
  ville: synFam('nice:nice|nizza|niza;cannes:cannes|le cannet|mandelieu;monaco:monaco|monte carlo|monte-carlo|menton|mentone|beausoleil;antibes:antibes|juan|juan les pins|juan-les-pins|golfe juan;var:var|toulon|tolone|hyeres|la seyne|frejus|saint raphael|saint-raphael|saint tropez|saint-tropez|sanary|bandol|six fours'),
  style: synFam('techno:techno|hard techno|tekno|free party|free parties|teknival|trance|psytrance|hard trance|electro;house:house|deep house|tech house;afro:afro|afrobeat|afrobeats|amapiano;shatta:shatta|dancehall;latino:latino|latina|reggaeton|salsa|bachata;rap:rap|rnb|r&b|hip hop|hip-hop;commercial:commercial|generaliste;live:live|concert|concerts'),
  quand: synFam("soir:ce soir|soir|tonight|today|stasera|stanotte|oggi|esta noche|hoy|aujourd'hui|aujourdhui|aujourd hui;weekend:this weekend|fin de semana|este fin de semana|este finde|finde|fine settimana|questo fine settimana|questo weekend|este weekend|ce week end|ce we|ce wk|ce wknd|wknd|ce week-end|week end|week-end|weekend;wkp:week end prochain|week-end prochain|weekend prochain|prochain week end|prochain week-end|next weekend|next week end|prossimo fine settimana|prossimo weekend|proximo fin de semana|fin de semana que viene;semaine:this week|cette semaine|semaine|questa settimana|esta semana"),
  prix: synFam('gratuit:gratuit|gratos|gratosse|gratuite|gratuites|gratuits|free|gratis|gratuito|gratuita|gratuiti|gratuitos|gratuitas|entree libre|entrada libre|ingresso libero|free entry;10:cheap|low cost|economico|barato|barata|pas cher|pas chere|petit prix|moins de 10|bon plan|bons plans|petits prix|good deal|good deals|budget|buon prezzo|buena oferta'),
  theme: synFam('teufyetudiant:student|students|etudiant|etudiante|etudiants|etudiantes|studenti|studentesca|universitaria|universitarie|estudiante|estudiantes|universitaire|universitaires|bde|erasmus|campus|university party|uni party;teufyafter:after|afters|after party|after-party|afterparty'),
  noel: synFam('teufynoel:noel|christmas|xmas|x mas|natale|navidad|christmas eve|veille de noel|reveillon de noel|nochebuena|vigilia di natale|boxing day|lendemain de noel|vacances de noel'),
  nouvelan: synFam("teufynouvelan:nouvel an|nouvel-an|reveillon|reveillon du nouvel an|saint sylvestre|saint-sylvestre|new year|new years|new year's|new years eve|new year's eve|nye|31 decembre|31 december|capodanno|nochevieja|fin de ano"),
  acces: synFam('pres:pres de moi|autour de moi|near me|nearby|vicino a me|cerca de mi;tram:tram|dernier tram|last tram;train:train|dernier train|last train|ultimo treno|ultimo tren;bus:bus|dernier bus|derniers bus|last bus|night bus|bus de nuit|ultimo autobus|ultimo bus;parking:parking'),
};
// Mots sans valeur de filtre. Panel tour 23 (« fiesta gratis » : « fiesta » servait de filtre texte et cachait les autres soirées
// gratuites) : les mots « soirée / fête » des 6 langues écrites en lettres latines, et les petits mots italiens et espagnols.
const VIDES_RECHERCHE = new Set(('i want looking look find party parties event events night nights in at the a an to go out where what something with for of on this tonight\'s je j cherche recherche veux voudrais trouve trouver une un des de du d la le les l a au aux en pour sur dans avec et ou soiree soirees fete fetes sortir sortie boite boites club clubs teuf teufs son sons musique style ambiance plan quoi faire ou qui moi on nous svp stp où tu vous ils elles sort sors sortons sortez fait fais faisons faites va vas vais allons allez aller bouge bouger bougez peut peux veut matin morning mattina ce cet cette'
  + ' fiesta fiestas festa feste serata serate evento eventi eventos una uno el los las il lo gli di del della per para con dove donde posso puedo ballare bailar voglio quiero cerco busco is are any some can i me my'
  // Panel tour 25 : « musique » et
  // « nuit » des 6 langues (écrites en lettres latines) ne filtrent jamais le texte.
  + ' music musics musique musiques musica musiche musicas musik nuit nuits notte notti'
  // Panel tour 28 : « nocturne » des 6 langues, jamais un mot cherché.
  + ' soire soires ya nocturne nocturnes notturno notturna notturni nocturno nocturna nocturnos nightlife ans years anni anos por noche evening first time arrive arriver arrivee viens just que how do does can')
  .split(' '));
// Une soirée appartient à tous ses styles, classés (s) ou écrits sur elle (panel tour 24) ; « electro » seul ne range pas en techno.
// rangStyle : 0 genre affiché, 1 style principal, 2 sinon (plus bas). Tests : panel24-recherche.
const FAMILLES_STYLE = (() => { const f = {}; for (const [k, v] of Object.entries(SYN_RECHERCHE.style)) { const m = String(k).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (m !== 'electro' && m.split(' ').every((w) => w.length > 1)) (f[v] ||= new Set()).add(m); } return f; })();
const styleEcrit = (fam, texte) => { const t = ` ${netRech(texte)} `; return [...(FAMILLES_STYLE[fam] || [])].some((m) => t.includes(` ${m} `)); };
function styleOkRech(style, styles, texte) { return !style || !style.size || (styles || []).some((x) => style.has(x)) || [...style].some((f) => styleEcrit(f, texte)); }
function rangStyle(style, styles, genres) { if (!style || !style.size) return 0; return [...style].some((f) => styleEcrit(f, genres)) ? 0 : style.has((styles || [])[0]) ? 1 : 2; }
const distanceRech = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    // terrain 09/12 : « tehcno » (deux lettres inversées = 1 faute)
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
  return d[a.length][b.length]; };
// Ville mal tapée (« nisse », « canes ») : la plus proche (même 1re lettre, 1 faute, 2 dès 5 lettres) ; jamais un mot courant des
// 6 langues, un mot vide ou un mot d'expression connue (« esta noche », panel tour 24). Tests : panel24-recherche.
const MOTS_COURANTS = new Set(('noche noches nuit nuits night nights notte notti nuits nacht soir soiree soirees sera serata serate tarde tardes tard late '
  + 'esta este estas estos ese esa aqui alli ahora hoy manana luego antes despues donde cuando como para pero porque todo toda todos todas nada mucho poco '
  + 'nous vous elle elles ils nos vos mes tes ses leur leurs mais donc avec sans sous chez dans entre comme toute toutes tous rien bien plus moins tres '
  + 'none nine nose noise notice novel nova noon near next new news nothing note mine mind made make many mean more most much must '
  + 'come cosa cose dove quando come anche ancora oggi domani dopo prima molto poco tutto tutti tutte niente nessuno questa questo quella quello '
  + 'nella nelle negli nostro nostra notizie nome nomi mano mani mare monte mondo mese mesi caro cara cane cani casa case '
  + 'nino ninos nina ninas nombre nuevo nueva nunca noche cena cenar comer menu mesa caro cara casa cosa calle cine centro '
  + 'nocturne nocturnes noel noir noire noirs neige note notes nord nouveau nouvelle nouvel mondial monde mode menu mere mois main moins '
  + 'cancun canal canard cane canne canon cantine cantina cannabis nicer niche nickel nico mona monica mention antique anti tolerance toile toilette hyper hier'
  + ' hour hours horse hose mouse tranche trace traces tracer shatter salle salles sale sales aero'
  + ' fiesta fiestas festa feste fete fetes party night teuf club clubs boite boites disco discoteca bar bars'
  ).split(' '));
const motCourant = (m) => MOTS_COURANTS.has(m) || VIDES_RECHERCHE.has(m) || Object.values(SYN_RECHERCHE).some((d) => Object.keys(d).some((k) => k.includes(' ') && k.split(' ').includes(m)));
const villeProcheRech = (m) => { if (motCourant(m)) return null; let mieux = null, dm = 9; for (const k of Object.keys(SYN_RECHERCHE.ville)) { if (k.includes(' ') || k[0] !== m[0] || k.length < 4) continue; const d = distanceRech(m, k); if (d < dm) { dm = d; mieux = k; } }
  return mieux && dm <= (m.length >= 5 ? 2 : 1) ? mieux : null; };
// Contrôle terrain du 09/12/2026 : un style mal tapé est
// reconnu comme le style le plus proche (même première lettre, 1 faute, 2 à partir de 8 lettres ; inversion de deux lettres = 1 faute).
// Seulement les styles de musique (jamais « live », « concert », « commercial ») ; un mot courant n'est jamais un style mal tapé.
const styleProcheRech = (m) => { if (motCourant(m) || m.length < 4) return null; let mieux = null, dm = 9;
  for (const [k, v] of Object.entries(SYN_RECHERCHE.style)) { if (!/^[a-z]{4,}$/.test(k) || k[0] !== m[0] || v === 'live' || v === 'commercial') continue; const d = distanceRech(m, k); if (d < dm) { dm = d; mieux = k; } }
  return mieux && dm <= (m.length >= 8 ? 2 : 1) ? mieux : null; };
// Dates d'un jour donné : jPlus(n) = AAAA-MM-JJ dans n jours, dow = jour de la semaine d'aujourd'hui (0 = dimanche).
function ctxRecherche(ctx = {}) {
  const auj = ctx.auj || '';
  const jPlus = ctx.jPlus || ((n) => new Date(Date.parse(`${auj}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10));
  const dow = ctx.dow ?? (auj ? new Date(`${auj}T12:00:00Z`).getUTCDay() : 0);
  return { ...ctx, auj, jPlus, dow, vendredi: ctx.vendredi || (auj ? jPlus((5 - dow + 7) % 7) : ''), dimanche: ctx.dimanche || (auj ? jPlus((7 - dow) % 7) : ''), maintenant: ctx.maintenant ?? Date.now(), duree: ctx.duree || 6 * 3600e3,
    trouveTexte: ctx.trouveTexte || ((texte, q) => { const m = motsRecherche(String(q || '').split(' ')); return m.length > 0 && m.every((w) => (RE_LGBT.test(w) ? motLgbtEntier(texte, w) : String(texte || '').includes(w))); }),
    unSeulMot: ctx.unSeulMot || (() => false) };
}
function comprendreRecherche(q, ctx0 = {}) {
  const ctx = ctxRecherche(ctx0), SYN = SYN_RECHERCHE;
  let reste = ` ${String(q || '').replace(/[,.;!?]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  reste = ` ${reste.trim().split(' ').map((m) => (m.length >= 4 && !SYN.ville[m] && !Object.values(SYN).some((d) => d[m]) ? villeProcheRech(m) || styleProcheRech(m) || m : m)).join(' ')} `;
  const ville = new Set(), style = new Set(), acces = new Set(), lu = [], themes = [], sousMots = [], texteVille = [];
  let quand = null, date = '', prix = null, jourSem = null, prixMax = null;
  // Panel tour 22 : prix maximum lu ;
  // panel tour 23 : « entre 10 et 20 euros » est une fourchette de prix (avant : le 10 lu comme le jeudi 10).
  { const pm = prixMaxDe(reste); if (pm) { prixMax = pm; lu.push(pm.texte); reste = ` ${prepPrix(reste).replace(pm.texte, ' ').replace(/\s(euros?|eur)\s/g, ' ').replace(/\s+/g, ' ').trim()} `; } }
  for (const [f, dico] of Object.entries(SYN)) for (const k of Object.keys(dico).sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`\\s${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s`);
    if (!re.test(reste)) continue;
    reste = reste.replace(re, ' ');
    const v = dico[k];
    if (f === 'quand') quand = v; else if (f === 'prix') prix = v; else if (f === 'theme' || f === 'nouvelan' || f === 'noel') { if (!themes.includes(v)) themes.push(v); } else ({ ville, style, acces })[f].add(v);
    // « Toulon » : le Var, en gardant Toulon en priorité
    if (f === 'ville' && (v === 'var' ? k !== 'var' : /^(menton|mentone|beausoleil)$/.test(k))) texteVille.push(k);
    // panel tour 20 : « hard techno »
    if (f === 'style' && SOUS_STYLES[k] && !sousMots.includes(SOUS_STYLES[k])) sousMots.push(SOUS_STYLES[k]);
    lu.push(k);
  }
  reste = reste.replace(/\s(tomorrow|domani|manana)\s/, ' demain ');
  for (const L of JOURS_LANGUES) for (const [i, j] of L.entries()) reste = reste.replace(new RegExp(`\\s${j}\\s`), ` ${JOURS_RECH[i]} `);
  if (/\sdemain\s/.test(reste)) { quand = 'date'; date = ctx.jPlus(1); reste = reste.replace(/\sdemain\s/, ' '); lu.push('demain'); }
  for (const [i, j] of JOURS_RECH.entries()) if (new RegExp(`\\s${j}\\s`).test(reste)) { quand = 'date'; date = ctx.jPlus((i - ctx.dow + 7) % 7); jourSem = i; reste = reste.replace(new RegExp(`\\s${j}\\s`), ' '); lu.push(j); }
  // Panel tour 30 : le jour tapé est aujourd'hui : « ce soir ».
  if (quand === 'date' && jourSem != null && ctx.auj && date === ctx.auj) { quand = 'soir'; date = ''; jourSem = null; }
  // panel tour 20 : « hard techno 31 »
  { const jm = jourDuMois(reste, ctx.jPlus, ctx.noms || []); if (jm) { if (quand !== 'date') { quand = 'date'; date = jm.date; jourSem = null; } reste = jm.reste; lu.push(jm.mot); } }
  // Panel tour 25 : « techno concert », « rap concert » : le style tapé, pas en plus tous les concerts (« concert » seul = les concerts).
  if (style.size > 1 && style.has('live') && !lu.includes('live')) style.delete('live');
  const mots = [...sousMots, ...reste.split(' ').filter((m) => m && !VIDES_RECHERCHE.has(m) && m.length > 1)];
  return { lu, quand, date, jourSem, prix, prixMax, ville, style, acces, themes, texteVille, mots, cuisine: mots.some((m) => RE_CUISINE_MOT.test(m)) };
}
// Villes voisines (familles de SYN_RECHERCHE.ville, moins de 30 km) : Cannes ↔ Antibes, Antibes ↔ Nice, Nice ↔ Monaco. Le Var est à part.
const VILLES_VOISINES = { cannes: ['antibes', 'nice'], antibes: ['cannes', 'nice'], nice: ['antibes', 'monaco'], monaco: ['nice'] };
const VOISINES = { fr: 'Pas de soirée {s} annoncée à {v} : tout près, dans les villes voisines :', en: 'No {s} party listed in {v}: close by, in nearby towns:', it: 'Nessuna serata {s} annunciata a {v}: qui vicino, nelle città vicine:', es: 'Ninguna fiesta de {s} anunciada en {v}: cerca, en las ciudades vecinas:', zh: '{v}暂无 {s} 派对：附近城市的派对：', ar: 'لا توجد حفلة {s} معلنة في {v}: بالقرب منك، في المدن المجاورة:' };
// Panel tour 32 : la ville tapée sans soirée est dite (« Rien d'annoncé à Menton ; tout près : »).
const PRES_DE = { fr: 'Rien d’annoncé à {v} pour l’instant ; tout près :', en: 'Nothing listed in {v} for now; close by:', it: 'Niente di annunciato a {v} per ora; qui vicino:', es: 'Nada anunciado en {v} por ahora; cerca:', zh: '{v}暂无活动；附近：', ar: 'لا شيء معلن في {v} حاليًا؛ بالقرب منك:' };
function texteVoisines(c, raison, L) {
  const pres = raison === 'ville-precise' && c?.texteVille?.length;
  if (!c || (raison !== 'voisines' && !pres)) return '';
  const s = (c.lu || []).find((k) => SYN_RECHERCHE.style[k]) || '', k = pres ? c.texteVille[0] : (c.lu || []).find((x) => SYN_RECHERCHE.ville[x]) || '';
  const v = VILLES_CLUBS[k]?.[1] || (k ? k.charAt(0).toUpperCase() + k.slice(1) : '');
  return ((pres ? PRES_DE : VOISINES)[L] || VOISINES.fr).replace('{s}', s).replace('{v}', v).replace(/\s+/g, ' ');
}
const PRIX_RELACHE = { fr: 'Rien à ce prix-là à {v} pour l’instant ; à {v}, à d’autres prix :', en: 'Nothing at that price in {v} for now; in {v}, at other prices:', it: 'Niente a quel prezzo a {v} per ora; a {v}, ad altri prezzi:', es: 'Nada a ese precio en {v} por ahora; en {v}, a otros precios:', zh: '{v}暂无该价位的活动；{v}其他价位的活动：', ar: 'لا شيء بهذا السعر في {v} حاليًا؛ في {v} بأسعار أخرى:' };
function textePrixRelache(c, raison, L) {
  if (!c || raison !== 'prix') return '';
  // « Niza » tapé en espagnol
  const k = (c.lu || []).find((x) => SYN_RECHERCHE.ville[x]) || '', nom = VILLES_CLUBS[k]?.[1] || '', v = nom && (L === 'fr' || netRech(nom) === k) ? nom : k.replace(/(^| )\w/g, (x) => x.toUpperCase());
  return v ? tx(PRIX_RELACHE, L).replaceAll('{v}', v) : '';
}
// Panel tour 30 : quand la ville est élargie, les autres
// villes viennent dans l'ordre de la distance (familles du filtre ville ; le Var, loin, en dernier).
const ORDRE_VILLES = { nice: ['nice', 'monaco', 'antibes', 'cannes', 'var'], monaco: ['monaco', 'nice', 'antibes', 'cannes', 'var'], antibes: ['antibes', 'cannes', 'nice', 'monaco', 'var'], cannes: ['cannes', 'antibes', 'nice', 'monaco', 'var'], var: ['var', 'cannes', 'antibes', 'nice', 'monaco'] };
const rangVilleProche = (it, ville) => { const o = ORDRE_VILLES[ville]; if (!o) return 0; const f = it.f ?? (SYN_RECHERCHE.ville[netRech(it.v)] || netRech(it.v)), i = o.indexOf(f); return i < 0 ? o.length : i; };
// Du plus exact au plus large : on retire d'abord les mots libres, puis on élargit la date (le même jour de la semaine sur 4 semaines
// d'abord : « jeudi » = un jeudi), l'accès, le style, la ville. Le prix (gratuit, pas cher, maximum, fourchette) n'est jamais retiré
// (panel tour 23 : « soirée gratuite à Nice ce week-end » finissait sur 33 soirées payantes).
function etapesRecherche(c) {
  const { quand, date, jourSem, themes, texteVille, mots } = c;
  const base = { q: [...texteVille, ...themes, ...mots].join(' '), quand, date, jourSem, prix: c.prix, ville: c.ville, style: c.style, acces: c.acces };
  const memeJour = (o) => (jourSem != null && quand === 'date' ? [[{ ...o, quand: 'jourSem', date: '' }, 'date']] : []);
  const voisines = new Set(c.ville?.size === 1 ? VILLES_VOISINES[[...c.ville][0]] || [] : []);
  const etapes = [
    [base, ''],
    [{ ...base, q: [...texteVille, ...themes].join(' ') }, 'mots'],
    // Contrôle terrain du 09/12/2026 (« rap samedi toulon » : une soirée RnB à Hyères au lieu de la soirée rap à Toulon du samedi
    // suivant) : la ville tapée (Toulon) est gardée sur les prochains mêmes jours de la semaine avant d'élargir au Var.
    ...(texteVille.length ? memeJour({ ...base, q: [...texteVille, ...themes].join(' ') }) : []),
    [{ ...base, q: themes.join(' ') }, 'ville-precise'],
    // Panel tour 22 : le thème (étudiante, Nouvel An, after)
    // est gardé quand on élargit la date ; il n'est retiré qu'en dernier.
    ...(themes.length ? [...memeJour({ ...base, q: themes.join(' ') }), [{ ...base, q: themes.join(' '), quand: quand === 'soir' || quand === 'date' ? 'semaine' : quand, date: '' }, 'date'],
      [{ ...base, q: themes.join(' '), quand: 'tout', date: '', acces: new Set() }, 'date'],
      [{ ...base, q: themes.join(' '), quand: 'tout', date: '', acces: new Set(), style: new Set() }, 'style'],
      // Panel tour 30 : avec un thème et une ville,
      // le prix est relâché AVANT la ville, et on le dit (« Rien à ce prix-là à Nice ; à Nice, à d'autres prix : »).
      ...(c.ville?.size && (c.prix || c.prixMax) ? [[{ ...base, q: themes.join(' '), quand: 'tout', date: '', acces: new Set(), style: new Set(), prix: null, prixLibre: true }, 'prix']] : []),
      [{ ...base, q: themes.join(' '), quand: 'tout', date: '', acces: new Set(), style: new Set(), ville: new Set() }, 'ville']] : []),
    // Panel tour 27 (curieux : « techno this weekend in Cannes » → « autres styles », alors que La Tocardise (Antibes) et Brodinski (Nice)
    // sont ce week-end) : même style, même moment, dans les villes voisines (moins de 30 km), avant d'élargir la date ou le style.
    // terrain 19/12 (AG-09 : « soirée étudiante » → 64 soirées « à d'autres dates ») : un thème n'est jamais retiré
    ...themes.length ? [] : [
      ...(voisines.size && c.style.size && quand ? [[{ ...base, q: '', ville: voisines }, 'voisines']] : []),
      ...memeJour({ ...base, q: '' }),
    [{ ...base, q: '', quand: quand === 'soir' || quand === 'date' ? 'semaine' : quand, date: '' }, 'date'],
    [{ ...base, q: '', quand: 'tout', date: '', acces: new Set() }, 'date'],
    ...(voisines.size && c.style.size ? [[{ ...base, q: '', quand: 'tout', date: '', acces: new Set(), ville: voisines }, 'voisines']] : []),
    [{ ...base, q: '', quand: quand === 'soir' || quand === 'date' ? 'semaine' : quand, date: '', style: new Set() }, 'style'],
    [{ ...base, q: '', quand: quand, date, ville: new Set() }, 'ville'],
    [{ ...base, q: '', quand: 'tout', date: '', style: new Set(), acces: new Set() }, 'tout']],
  ];
  return etapes;
}
// Le moment d'une soirée (même règle que les cartes de l'agenda) : it = { j: jour, m: 'jour' pour une journée, d: début (ms) }.
// Contrôle terrain du 09/12/2026 : la nuit court jusqu'à 6 h ; une soirée
// du lendemain qui commence avant 6 h (heure de Paris) fait partie de « ce soir ».
const heureParisMs = (ms) => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(ms);
// Panel tour 27 : sur l'heure de début réelle (La Spicy, jeudi 10 « minuit » = vendredi 11 à 0 h, n'est pas « ce soir » mercredi).
const finDeNuit = (it, ctx) => !!ctx.jPlus && it.j === ctx.jPlus(1) && Number.isFinite(it.d) && heureParisMs(it.d) < 6 && jourParisMs(it.d) === ctx.jPlus(1);
// Panel tour 27 : dans la couche, une soirée qui
// commence entre minuit et 6 h la nuit en cours est datée « Cette nuit (jeu. 10 déc.) ». fmt : date courte de la langue.
const CETTE_NUIT = { fr: 'Cette nuit ({d})', en: 'Tonight ({d})', it: 'Stanotte ({d})', es: 'Esta noche ({d})', zh: '今晚（{d}）', ar: 'الليلة ({d})' };
const jourCouche = (it, ctx, L, fmt = (j) => j) => (finDeNuit(it, ctx) ? tx(CETTE_NUIT, L).replace('{d}', fmt(it.j)) : fmt(it.j));
function quandOk(it, o, ctx) {
  const j = it.j, q = o.quand || 'tout';
  return q === 'tout' || (q === 'date' && j === o.date) || (q === 'soir' && (j === ctx.auj || finDeNuit(it, ctx)) && it.m !== 'jour' && !(ctx.maintenant >= (it.e ?? (it.d ?? Infinity) + ctx.duree)))
    || (q === 'semaine' && j >= ctx.auj && j <= ctx.jPlus(6)) || (q === 'weekend' && j >= (ctx.dow >= 5 || ctx.dow === 0 ? ctx.auj : ctx.vendredi) && j <= ctx.dimanche)
    || (q === 'wkp' && j >= ctx.jPlus((5 - ctx.dow + 7) % 7 + (ctx.dow % 6 ? 7 : 0)) && j <= ctx.jPlus((5 - ctx.dow + 7) % 7 + (ctx.dow % 6 ? 9 : 2)))
    || (q === 'jourSem' && j >= ctx.auj && j <= ctx.jPlus(27) && new Date(`${j}T12:00:00Z`).getUTCDay() === o.jourSem);
}
const prixOk = (p, prix) => !prix || prix === 'tout' || (prix === 'gratuit' ? p === 0 : p != null && p < 10);
// Soirées qui répondent à des critères (o) : mêmes règles que l'agenda (appliquer, texteOk) : texte tolérant aux fautes, et pour un
// seul mot, seulement les soirées qui l'affichent si certaines l'affichent ; style tapé : le style principal d'abord.
function soireesRecherche(items, o, ctx0, prixMax = null) {
  const ctx = ctxRecherche(ctx0), style = o.style || new Set(), ville = o.ville || new Set(), acces = o.acces || new Set();
  // Contrôle terrain du 09/12/2026 : mot exact trouvé dans des soirées : pas de tolérance aux fautes (même règle que texteOk).
  const tt = o.q && ctx.trouveExact && items.some((k) => ctx.trouveExact(k.q, o.q)) ? ctx.trouveExact : ctx.trouveTexte;
  const fVille = (it) => it.f ?? (SYN_RECHERCHE.ville[netRech(it.v)] || netRech(it.v));
  const qv = (it) => quandOk(it, o, ctx) && (!ville.size || ville.has(fVille(it)));
  const fort = !!(o.q && ctx.unSeulMot(o.q)) && items.some((k) => tt(k.q, o.q) && tt(k.w ?? k.q, o.q));
  return items.filter((it) => { const p = it.p ?? null;
    return qv(it) && (!/teufynoel/.test(o.q || '') || noelSoiree(it.n, it.j)) && (!o.q || (tt(it.q, o.q) && (!fort || tt(it.w ?? it.q, o.q)))) && styleOkRech(style, it.s, it.w ?? it.q)
      && prixOk(p, o.prix) && prixDansMax(p, prixMax) && [...acces].every((a) => a === 'pres' || (it.acc || []).includes(a)); });
}
// La recherche entière : rien de compris (ou une cuisine) : recherche texte de la phrase ; sinon la première étape qui trouve.
function chercherSoireesRech(items, q0, ctx0 = {}) {
  const q = aliasRech(q0), ctx = ctxRecherche(ctx0), c = comprendreRecherche(q, ctx);
  // Panel tour 32 (jeunes : « 17 ans » → « Les 20 Ans ») : un mot vide ne fait jamais trouver une soirée.
  const texte = () => soireesRecherche(items, { q: q.split(' ').filter((w) => !VIDES_RECHERCHE.has(w)).join(' ') || q, quand: 'tout' }, ctx, c.prixMax);
  if (!q) return { liste: [], raison: '', c };
  if (!c.lu.length || c.cuisine) return { liste: texte(), raison: '', c };
  // Panel tour 26 : en élargissant la date, une étape qui ne
  // trouve que des soirées d'un autre style est gardée en réserve ; l'étape suivante qui trouve le style tapé passe devant.
  let reserve = null;
  for (const [o, raison] of etapesRecherche(c)) { const l = soireesRecherche(items, o, ctx, o.prixLibre ? null : c.prixMax); if (!l.length) continue;
    if (raison === 'date' && o.style?.size && !separerAutreStyle(l, o.style, c.lu).bons) { reserve ||= { liste: l, raison, o, c }; continue; }
    return reserve && raison !== 'date' ? reserve : { liste: l, raison, o, c }; }
  if (reserve) return reserve;
  return { liste: texte(), raison: '', c };
}
// Couche de la loupe : les mêmes soirées que la page après Entrée, dans le même ordre (jour, puis les soirées avec affiche).
function soireesCouche(liste, q, ctx = {}) {
  if (!Array.isArray(liste)) return [];
  const c = ctxRecherche(ctx), avenir = liste.filter((x) => x && (!c.auj || x.j >= c.auj) && !(x.d != null && c.maintenant > (x.e ?? x.d + c.duree) && x.j <= c.auj));
  const r = chercherSoireesRech(avenir, String(q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(), c);
  const st = (x) => rangStyle(r.o?.style, x.s, x.g ?? '') + rangClub(q, x.w ?? x.q, ctx.nomsClubs);
  const vProche = r.raison === 'ville' && r.c?.ville?.size === 1 ? [...r.c.ville][0] : '', rv = (x) => (vProche ? rangVilleProche(x, vProche) : 0);
  const triees = r.liste.map((x, i) => [x, i]).sort((a, b) => rv(a[0]) - rv(b[0]) || String(a[0].j).localeCompare(String(b[0].j)) || st(a[0]) - st(b[0]) || (+!!(b[0].a || b[0].x)) - (+!!(a[0].a || a[0].x)) || (a[0].d ?? 0) - (b[0].d ?? 0) || a[1] - b[1]).map((x) => x[0]);
  const sep = separerAutreStyle(triees, r.o?.style, r.c?.lu);
  const out = sep.liste.slice(0, ctx.max ?? 6);
  return Object.assign(out, { raison: r.raison, total: r.liste.length, bons: sep.bons, quand: r.c?.quand || null, c: r.c || null, o: r.o || null });
}
// Ville tapée qui n'est pas celle de la page (/soirees-nice/ + « bar ouvert tard Cannes ») : la recherche se fait sur l'accueil.
function villeAilleurs(q, villesPage, syn) {
  const m = ` ${netRech(q)} `, vs = new Set(villesPage);
  if (!vs.size) return null;
  const k = Object.keys(syn).sort((a, b) => b.length - a.length).find((v) => m.includes(` ${netRech(v)} `));
  return k && !vs.has(syn[k]) ? syn[k] : null;
}
// Pages proposées quand rien ne répond (jamais une impasse) : manger tard, restos, clubs et bars, afters.
// Panel tour 30 : les lieux de sortie d'abord, la nourriture ensuite.
const PAGES_PISTES = ['clubs-bars/', 'after/', 'restaurants/', 'manger-tard/'];
const pistesPages = (L) => { const r = raccourcisRecherche(L); return PAGES_PISTES.map((u) => [u, r.find((x) => x[2] === u)?.[1] || u]); };
// Panel tour 23 (curieux, autres : « is Teufy a scam? », « what to do with kids in Nice », « spectacle cabaret », « concert jazz » : rien
// d'utile) : une phrase honnête et les pages qui répondent vraiment. Rien d'inventé : Teufy ne recense ni les spectacles ni les
// activités pour enfants, on le dit ; « arnaque » : qui est derrière Teufy et comment acheter ses billets sans se faire avoir.
const RE_ARNAQUE = /(^| )(scam|scams|arnaque|arnaques|escroquerie|fiable|fiabilite|legit|legitimate|trustworthy|truffa|estafa|fake|faux site)( |$)/;
const RE_ENFANTS = /(^| )(kids?|enfants?|famille|familles|family|families|children|child|bambini|bambino|ninos?|familia|ragazzi|ados?|adolescents?|adolescentes?|teens?|teenagers?|mineurs?|minors?|minorenni|menores|adolescenti)( |$)/;
// Panel tour 27 : Teufy ne suit pas les matchs ; on le dit,
// et on propose les pubs et bars ouverts ce soir (sans dire qu'ils diffusent le match : ce n'est pas publié).
const RE_SPORT = /(^| )(football|foot|soccer|match|matchs|matches|rugby|sport|sports|calcio|partita|futbol|partido|ligue 1|champions league|ligue des champions|psg|ogc nice|om)( |$)/;
// Prix d'entrée demandé (« how much is entry at a club ») : les prix sont sur chaque soirée quand ils sont publiés ; jamais un tarif deviné.
const RE_PRIX_QUESTION = /(^| )(how much|combien|prix|tarifs?|price|prices|cost|costs|entry fee|prezzo|prezzi|precio|precios|cuanto|quanto)( |$)/;
const RE_SPECTACLE = /(^| )(spectacles?|cabarets?|theatre|theater|teatro|humou?r|comedy|stand up|one man show|opera|spettacol[oi]|espectaculos?)( |$)/;
const RE_CONCERT = /(^| )(concerts?|jazz|gig|gigs|concierto|conciertos|concerto|concerti)( |$)/;
const RE_TRANSPORT = /(^| )(trams? .*(nuit|night)|(horaires?|schedules?|timetables?) .*(tram|bus|train|metro)|derniers? (bus|tram|train|metro)|last (bus|tram|train)|night bus|bus de nuit|noctambus|ultimo (autobus|bus|treno|tren)|comment rentrer|rentrer chez moi|get home|how to get home|tornare a casa|volver a casa|rentrer|get back|tornare|volver|taxis?|uber|vtc|bolt|heetch|parkings?|parcheggio|aparcamiento|garer)( |$)/;
// Panel tour 31 : une phrase honnête.
const RE_PAIEMENT = /(^| )(acheter (un |des |mes |les )?(billets?|places?|tickets?)|buy (a |the )?tickets?|how (do i|to) buy|book in advance|reserver( a l avance)?(?! (une |la )?table)|(billets?|places?|tickets?) .*(a l entree|sur place|at the door)|at the door|guest ?list|liste d invites|comprare (i )?biglietti|comprar (las )?entradas|rembours\w*|refunds?|rimbors\w*|reembols\w*|carte bancaire|card|cards|carta|tarjeta|cash|especes|contanti|efectivo|vestiaires?|cloakroom|guardaroba|guardarropa)( |$)/;
// Panel tour 32 : Teufy gratuit (écrit sur le site), Italie non couverte, infos absentes (halal, sans alcool), recherches hors de la nuit.
const RE_GRATUIT = /(^| )(free|gratuit\w*|gratis|gratuito|payant|paid|costs?|coute)( |$)/, RE_ITALIE = /(^| )(sanremo|san remo|ventimiglia|vintimille|bordighera|imperia|italie|italia|italy)( |$)/;
const RE_INFO = /(^| )(halal|casher|kosher|sans alcool|alcohol free|non alcoholic|sin alcohol|senza alcol|analcolic\w*)( |$)/, RE_HORS = /(^| )(cinemas?|cines?|cinema|brunchs?|bowling|pharmac\w*|aeroport|airport|aeroporto|chichas?|shishas?|hookah)( |$)/;
const RE_FERMETURE = /(^| )(ferme\w*|fermeture|finit|finissent|termine|closes|closing|chiud\w*|cierra\w*|cierre)( |$)|(what time|when) .*close/;
// Panel tour 28 : une question
// de sécurité mène à la page Bien sortir (numéros d'urgence, conseils, rentrer), sans liste de soirées. Rien n'est noté sur les quartiers.
const RE_SECURITE = /(^| )(safe|safety|unsafe|securite|secure|securise|securisee|danger|dangers|dangereux|dangereuse|dangerous|risque|risky|sicuro|sicura|sicurezza|pericoloso|pericolosa|seguro|segura|seguridad|peligroso|peligrosa)( |$)/;
const PAGE_SECURITE = ['Bien sortir : sécurité et urgences', 'Going out safely: safety and emergencies', 'Uscire sicuri: sicurezza ed emergenze', 'Salir seguro: seguridad y emergencias', '安全出行：安全与紧急求助', 'الخروج بأمان: السلامة والطوارئ'];
const PAGE_RENTRER = ['Bien sortir et rentrer', 'Going out and getting home safely', 'Uscire e rientrare sicuri', 'Salir y volver seguro', '安全出行与回家', 'الخروج والعودة بأمان'];
// Panel tour 30 : questions pratiques sans réponse. Âge : la règle générale, honnêtement (« en général 18 ans »,
// l'organisateur décide) ; fauteuil roulant : l'accès n'est pas relevé pour la plupart des lieux, jamais une liste de clubs présentée comme
// accessible ; dégustation : pas recensée (aucun alcool mis en avant) ; tenue : dépend du lieu (fiche du lieu quand il est nommé).
const RE_AGE = /(^| )(1\d (ans|anni|anos|years?)|years? olds?|age|ages|how old|what age|quel age|eta minima|eta|edad minima|edad|18 ans|18 anni|18 anos|18 years?|over 18|under 18|plus de 18 ans|moins de 18 ans|mayor de edad|mayores de edad|maggiorenne|maggiorenni|majeur|majeure|majeurs|majeures)( |$)/;
const RE_FAUTEUIL = /(^| )(wheelchairs?|fauteuils? roulants?|fauteuil|handicap[a-z]*|disabled|disabilit[a-z]*|pmr|sedia a rotelle|carrozzina|silla de ruedas|discapacidad|accessibilite|accessibility|accessibilita|accesibilidad|mobilite reduite|reduced mobility)( |$)/;
const RE_DEGUSTATION = /(^| )(degustations?|tastings?|degustazion[ei]|degustacion(es)?|cata de vinos?|oenologie|oenologique|whisky|whiskey|whiskies)( |$)/;
const RE_TENUE = /(^| )(dress ?code|dresscode|tenue|tenues|vestimentaire|outfit|what to wear|quoi mettre|s habiller|codice di abbigliamento|abbigliamento|como vestir|vestimenta|codigo de vestimenta)( |$)/;
const TENUE = { fr: 'La tenue (dress code) dépend de chaque lieu et Teufy ne l’a pas pour tous : la fiche de chaque club donne ses liens officiels, à vérifier avant d’y aller.', en: 'The dress code depends on each venue and Teufy does not have it for all of them: each club page gives its official links, check before you go.', it: 'Il dress code dipende da ogni locale e Teufy non lo ha per tutti: la scheda di ogni club riporta i suoi link ufficiali, verifica prima di andare.', es: 'El código de vestimenta depende de cada local y Teufy no lo tiene para todos: la ficha de cada club da sus enlaces oficiales, compruébalo antes de ir.', zh: '着装要求因场所而异，Teufy 并未掌握所有场所的要求：每个夜店页面都提供官方链接，出发前请先确认。', ar: 'قواعد اللباس تختلف من مكان لآخر ولا يملكها Teufy لكل الأماكن: صفحة كل نادٍ تعطي روابطه الرسمية، تحقق قبل الذهاب.' };
const PAGES_CONFIANCE = { 'a-propos/': ['Qui est derrière Teufy', 'Who runs Teufy', 'Chi c’è dietro Teufy', 'Quién está detrás de Teufy', 'Teufy 是谁在运营', 'من يقف وراء Teufy'], 'bien-sortir/': ['Bien sortir : billets sans arnaque', 'Going out safely: tickets without scams', 'Uscire sicuri: biglietti senza truffe', 'Salir seguro: entradas sin estafas', '安全出行：避免票务诈骗', 'الخروج بأمان: تذاكر بلا احتيال'] };
const TEXTES_PISTES = {
  enfants: ['Teufy recense les soirées et les sorties de nuit, pas les activités pour enfants ou ados ; l’âge minimum d’une soirée est fixé par son organisateur : vérifie-le sur la billetterie.', 'Teufy lists parties and nights out, not activities for kids or teens; the minimum age of a party is set by its organiser: check it on the ticket page.', 'Teufy elenca le serate e le uscite notturne, non le attività per bambini o ragazzi; l’età minima di una serata è decisa dal suo organizzatore: verificala sulla biglietteria.', 'Teufy recoge fiestas y salidas nocturnas, no actividades para niños o adolescentes; la edad mínima de una fiesta la fija su organizador: compruébala en la venta de entradas.', 'Teufy 只收录派对和夜生活，不收录儿童或青少年活动；派对的最低年龄由主办方规定：请在售票页面确认。', 'يعرض Teufy الحفلات والسهرات، لا أنشطة الأطفال أو المراهقين؛ يحدد المنظم الحد الأدنى لعمر كل حفلة: تحقق منه في صفحة التذاكر.'],
  sport: ['Teufy ne suit pas les matchs : voici les pubs et bars ouverts ce soir (la diffusion du match n’y est pas indiquée).', 'Teufy does not track matches: here are the pubs and bars open tonight (whether they show the game is not listed).', 'Teufy non segue le partite: ecco i pub e i bar aperti stasera (la trasmissione della partita non è indicata).', 'Teufy no sigue los partidos: aquí están los pubs y bares abiertos esta noche (no se indica si emiten el partido).', 'Teufy 不跟踪比赛：以下是今晚营业的酒吧（未注明是否转播比赛）。', 'لا يتابع Teufy المباريات: إليك الحانات المفتوحة الليلة (بث المباراة غير مذكور).'],
  prix: ['Le prix est écrit sur chaque soirée quand l’organisateur le publie ; les clubs ne publient pas toujours leur tarif d’entrée.', 'The price is shown on each party when the organiser publishes it; clubs do not always publish their entry fee.', 'Il prezzo è indicato su ogni serata quando l’organizzatore lo pubblica; i locali non pubblicano sempre il prezzo d’ingresso.', 'El precio aparece en cada fiesta cuando el organizador lo publica; los clubes no siempre publican su precio de entrada.', '主办方公布价格时，每场派对都会注明；夜店不一定公布入场价格。', 'يظهر السعر على كل حفلة عندما ينشره المنظم؛ لا تنشر النوادي دائمًا سعر الدخول.'],
  spectacle: ['Teufy recense les soirées et les sorties de nuit : les spectacles n’ont pas encore de rubrique à part.', 'Teufy lists parties and nights out: shows do not have their own section yet.', 'Teufy elenca le serate e le uscite notturne: gli spettacoli non hanno ancora una sezione.', 'Teufy recoge fiestas y salidas nocturnas: los espectáculos aún no tienen sección propia.', 'Teufy 收录派对和夜生活：演出暂无单独栏目。', 'يعرض Teufy الحفلات والسهرات: العروض ليس لها قسم خاص بعد.'],
  securite: ['Teufy ne note pas la sécurité des quartiers : la page Bien sortir donne les numéros d’urgence, les conseils avant et pendant la soirée, et comment rentrer.', 'Teufy does not rate how safe neighbourhoods are: the Going out safely page gives emergency numbers, tips before and during the night, and how to get home.', 'Teufy non valuta la sicurezza dei quartieri: la pagina Uscire sicuri dà i numeri di emergenza, i consigli prima e durante la serata e come rientrare.', 'Teufy no evalúa la seguridad de los barrios: la página Salir seguro da los números de emergencia, consejos antes y durante la noche y cómo volver.', 'Teufy 不评估街区安全：“安全出行”页面提供紧急电话、出门前和派对中的建议，以及如何回家。', 'لا يقيّم Teufy أمان الأحياء: صفحة الخروج بأمان تعطي أرقام الطوارئ، ونصائح قبل السهرة وخلالها، وكيف تعود.'],
  paiement: ['Paiement, remboursement, vestiaire : c’est l’organisateur ou le lieu qui décide ; chaque fiche de soirée donne le lien de sa billetterie officielle ou de son organisateur.', 'Payment, refunds, cloakroom: the organiser or the venue decides; each party page links to its official ticket page or organiser.', 'Pagamento, rimborso, guardaroba: decide l’organizzatore o il locale; ogni scheda serata dà il link della biglietteria ufficiale o dell’organizzatore.', 'Pago, reembolso, guardarropa: lo decide el organizador o el local; cada ficha de fiesta enlaza a su venta oficial o a su organizador.', '付款、退款、衣帽间：由主办方或场所决定；每个派对页面都附有官方售票或主办方链接。', 'الدفع والاسترداد وغرفة المعاطف: يقرر ذلك المنظم أو المكان؛ كل صفحة حفلة تعطي رابط التذاكر الرسمي أو المنظم.'],
  fermeture: ['L’heure de fin est sur chaque fiche de soirée quand elle est publiée ; les horaires des clubs sont sur leur fiche quand ils sont connus.', 'The end time is on each party page when published; club opening hours are on their page when known.', 'L’orario di fine è su ogni scheda serata quando è pubblicato; gli orari dei club sono sulla loro scheda quando sono noti.', 'La hora de cierre está en cada ficha de fiesta cuando se publica; los horarios de los clubes están en su ficha cuando se conocen.', '派对页面会注明公布的结束时间；夜店营业时间已知时会写在其页面上。', 'وقت الانتهاء مذكور في صفحة كل حفلة عند نشره؛ ومواعيد النوادي في صفحاتها عندما تكون معروفة.'],
  transport: ['Teufy n’a ni les horaires des transports ni les taxis : chaque fiche de soirée dit comment y aller et rentrer, avec le lien du réseau officiel quand on le connaît.', 'Teufy has no transport timetables or taxis: each party page says how to get there and back, with the official network link when we know it.', 'Teufy non ha gli orari dei trasporti né i taxi: ogni scheda serata dice come arrivare e tornare, con il link della rete ufficiale quando lo conosciamo.', 'Teufy no tiene los horarios del transporte ni los taxis: cada ficha de fiesta dice cómo llegar y volver, con el enlace de la red oficial cuando lo conocemos.', 'Teufy 没有交通时刻表，也不提供出租车信息：每个派对页面都会说明如何前往和返回，并在已知时附上官方交通网络链接。', 'لا يملك Teufy مواعيد المواصلات ولا سيارات الأجرة: كل صفحة حفلة توضح كيف تذهب وتعود، مع رابط الشبكة الرسمية عندما نعرفه.'],
  age: ['En boîte de nuit, l’entrée est en général réservée aux 18 ans et plus, pièce d’identité demandée ; l’âge minimum de chaque soirée est fixé par son organisateur : il est sur la fiche quand il est publié, sinon vérifie-le sur la billetterie.', 'Nightclubs are generally 18+, with ID checked at the door; the minimum age of each party is set by its organiser: it is on the party page when published, otherwise check the ticket page.', 'In discoteca l’ingresso è in genere riservato ai maggiori di 18 anni, con documento d’identità; l’età minima di ogni serata è decisa dal suo organizzatore: è sulla scheda quando è pubblicata, altrimenti verificala sulla biglietteria.', 'En las discotecas la entrada suele ser para mayores de 18 años, con documento de identidad; la edad mínima de cada fiesta la fija su organizador: está en la ficha cuando se publica; si no, compruébala en la venta de entradas.', '夜店一般只允许 18 岁及以上人士入场，需出示身份证件；每场派对的最低年龄由主办方规定：公布时会写在派对页面上，否则请在售票页面确认。', 'الدخول إلى النوادي الليلية عادةً لمن هم في سن 18 عامًا فأكثر مع إبراز بطاقة الهوية؛ يحدد المنظم الحد الأدنى لعمر كل حفلة: يظهر في صفحة الحفلة عند نشره، وإلا فتحقق منه في صفحة التذاكر.'],
  fauteuil: ['L’accès en fauteuil roulant n’est pas encore relevé pour la plupart des lieux : Teufy ne présente aucun club comme accessible sans l’avoir vérifié. Demande au lieu avant d’y aller ; la page Accessibilité explique ce que Teufy sait.', 'Wheelchair access has not yet been checked for most venues: Teufy never presents a club as accessible without checking. Ask the venue before you go; the Accessibility page explains what Teufy knows.', 'L’accesso in sedia a rotelle non è ancora verificato per la maggior parte dei locali: Teufy non presenta nessun locale come accessibile senza averlo verificato. Chiedi al locale prima di andare; la pagina Accessibilità spiega cosa sa Teufy.', 'El acceso en silla de ruedas aún no está comprobado en la mayoría de los locales: Teufy no presenta ningún club como accesible sin haberlo verificado. Pregunta al local antes de ir; la página Accesibilidad explica lo que sabe Teufy.', '大多数场所的轮椅通道尚未核实：未经核实，Teufy 不会把任何夜店标为无障碍。出发前请先询问场所；“无障碍”页面说明了 Teufy 掌握的信息。', 'لم يتم التحقق بعد من إمكانية الوصول بالكرسي المتحرك في معظم الأماكن: لا يقدّم Teufy أي نادٍ على أنه مهيأ دون التحقق. اسأل المكان قبل الذهاب؛ صفحة إمكانية الوصول توضح ما يعرفه Teufy.'],
  degustation: ['Teufy recense les soirées et les sorties de nuit, pas les dégustations.', 'Teufy lists parties and nights out, not tastings.', 'Teufy elenca le serate e le uscite notturne, non le degustazioni.', 'Teufy recoge fiestas y salidas nocturnas, no catas.', 'Teufy 收录派对和夜生活，不收录品鉴活动。', 'يعرض Teufy الحفلات والسهرات، لا جلسات التذوق.'],
  site: ['Le site Teufy est gratuit pour toi ; le prix d’une soirée est fixé par son organisateur.', 'The Teufy site is free for you; the price of a party is set by its organiser.', 'Il sito Teufy è gratuito per te; il prezzo di una serata è deciso dal suo organizzatore.', 'La web de Teufy es gratis para ti; el precio de cada fiesta lo fija su organizador.', 'Teufy 网站对你免费；派对价格由主办方决定。', 'موقع Teufy مجاني لك؛ سعر كل حفلة يحدده منظمها.'],
  info: ['Teufy n’a pas cette info : demande au lieu ou à l’organisateur (liens officiels sur chaque fiche).', 'Teufy does not have this info: ask the venue or the organiser (official links on each page).', 'Teufy non ha questa informazione: chiedi al locale o all’organizzatore (link ufficiali su ogni scheda).', 'Teufy no tiene esta información: pregunta al local o al organizador (enlaces oficiales en cada ficha).', 'Teufy 没有这项信息：请询问场所或主办方（每个页面都有官方链接）。', 'لا يملك Teufy هذه المعلومة: اسأل المكان أو المنظم (الروابط الرسمية في كل صفحة).'],
  hors: ['Teufy recense les soirées, les clubs et les bars : ce que tu cherches n’y est pas.', 'Teufy lists parties, clubs and bars: what you are looking for is not on it.', 'Teufy elenca serate, club e bar: quello che cerchi non c’è.', 'Teufy recoge fiestas, clubes y bares: lo que buscas no está.', 'Teufy 只收录派对、夜店和酒吧：没有你要找的内容。', 'يعرض Teufy الحفلات والنوادي والحانات: ما تبحث عنه غير موجود.'],
  italie: ['Teufy ne couvre pas encore l’Italie : voici les boîtes de Monaco, tout près.', 'Teufy does not cover Italy yet: here are the nightclubs in Monaco, close by.', 'Teufy non copre ancora l’Italia: ecco le discoteche di Monaco, qui vicino.', 'Teufy aún no cubre Italia: aquí están las discotecas de Mónaco, muy cerca.', 'Teufy 暂未覆盖意大利：以下是附近摩纳哥的夜店。', 'لا يغطي Teufy إيطاليا بعد: إليك النوادي الليلية في موناكو القريبة.'],
  confiance: ['Qui est derrière Teufy, et comment acheter ses billets sans arnaque :', 'Who runs Teufy, and how to buy tickets without getting scammed:', 'Chi c’è dietro Teufy, e come comprare i biglietti senza truffe:', 'Quién está detrás de Teufy, y cómo comprar entradas sin estafas:', '谁在运营 Teufy，以及如何避免票务诈骗：', 'من يقف وراء Teufy، وكيف تشتري التذاكر بلا احتيال:'],
};
function pistesHonnetes(q, L) {
  const m = ` ${String(q || '')} `, i = indiceLangue(L), r = raccourcisRecherche(L), page = (u) => [u, r.find((x) => x[2] === u)?.[1] || u];
  if (RE_ARNAQUE.test(m)) return { info: TEXTES_PISTES.confiance[i], pages: Object.entries(PAGES_CONFIANCE).map(([u, n]) => [u, n[i]]), confiance: true };
  const P = TEXTES_PISTES;
  if (/(^| )teufy( |$)/.test(m) && RE_GRATUIT.test(m)) return { info: P.site[i], pages: [page('a-propos/')], seul: true };
  if (RE_ITALIE.test(m)) return { info: P.italie[i], pages: [[lienClubsVille({ slug: 'monaco' }, ''), tx(BOITES_A, L).replace('{v}', 'Monaco')]], seul: true };
  if (RE_HORS.test(m)) return { info: P.hors[i], pages: [page('activites/')], seul: true };
  if (RE_INFO.test(m)) return { info: P.info[i], pages: [] };
  // panel tour 30 : aucune liste de clubs
  if (RE_FAUTEUIL.test(m)) return { info: TEXTES_PISTES.fauteuil[i], pages: [page('accessibilite/')], seul: true };
  // panel tour 27 : ni soirées de club ni afters
  if (RE_ENFANTS.test(m)) return { info: TEXTES_PISTES.enfants[i], pages: [page('activites/')], seul: true };
  // panel tour 30
  if (RE_AGE.test(m)) return { info: TEXTES_PISTES.age[i], pages: [page('clubs-bars/')] };
  // panel tour 30
  if (RE_DEGUSTATION.test(m)) return { info: TEXTES_PISTES.degustation[i], pages: [page('activites/')], seul: true };
  if (RE_SECURITE.test(m)) return { info: TEXTES_PISTES.securite[i], pages: [['bien-sortir/', PAGE_SECURITE[i]]], seul: true };
  if (RE_SPORT.test(m)) return { info: TEXTES_PISTES.sport[i], pages: [page('clubs-bars/')], sport: true };
  if (RE_SPECTACLE.test(m)) return { info: TEXTES_PISTES.spectacle[i], pages: [page('activites/'), page('festivals/')] };
  // panel tour 31 : taxi, parking, sans liste
  if (RE_TRANSPORT.test(m)) return { info: TEXTES_PISTES.transport[i], pages: [['bien-sortir/', PAGE_RENTRER[i]]], seul: true };
  if (RE_PAIEMENT.test(m)) return { info: TEXTES_PISTES.paiement[i], pages: [], seul: true };
  if (RE_FERMETURE.test(m)) return { info: TEXTES_PISTES.fermeture[i], pages: [page('clubs-bars/')] };
  if (RE_CONCERT.test(m)) return { info: '', pages: [page('festivals/')] };
  if (RE_PRIX_QUESTION.test(m) && !RE_PRO.test(m)) return { info: TEXTES_PISTES.prix[i], pages: [] };
  return null;
}
// Panel tour 30 (curieux, autres : « is Teufy a scam? », « is it safe », enfants, « spectacle cabaret » : la réponse de confiance ou la phrase
// honnête était suivie de « Codes promo Teufy -20 % ») : le bloc des codes promo de l'accueil est masqué sous une réponse de confiance
// (arnaque, sécurité, enfants, fauteuil…) et à la fin d'une recherche sans soirée ; il revient quand la recherche est effacée.
const promosACacher = ({ q, visibles, honnete, seule }) => !!q && (!visibles || !!seule || !!honnete?.seul || !!honnete?.confiance);
// Mot d'intention (billet, horaire, prix ; panel tour 29) retiré quand la phrase ne trouve rien et que le reste nomme une soirée ou un
// lieu : la réponse donne jour, heure, prix (« non annoncé » sinon) et billets ; rien d'inventé.
const MOTS_INTENTION = new Map(Object.entries({
  billet: 'acheter buy comprar comprare billet billets ticket tickets place places entree entrees resa reservation reservations reserver book booking biglietto biglietti prenotazione prenotare entrada entradas boleto boletos reserva',
  horaire: 'horaire horaires heure heures hour hours time times orario orari horario horarios hora horas',
  prix: 'prix tarif tarifs price prices cost combien prezzo prezzi quanto precio precios cuanto',
}).flatMap(([k, v]) => v.split(' ').map((w) => [w, k])));
function sansMotsIntention(q, noms = []) {
  const ws = String(q || '').split(/[^a-z0-9]+/).filter(Boolean), intention = ws.map((w) => MOTS_INTENTION.get(w)).find(Boolean);
  if (!intention) return null;
  // Panel tour 30 : une ville, un mot de boîte ou de lieu ne désigne pas
  // une soirée : seul un vrai nom (soirée, artiste, lieu) fait répondre sur une soirée ; sinon la phrase générale sur les prix.
  const reste = ws.filter((w) => !MOTS_INTENTION.has(w)), utiles = (l) => l.filter((w) => w.length > 1 && !VIDES_RECHERCHE.has(w)), nomsUtiles = (l) => utiles(l).filter((w) => !MOTS_HORS_NOM.has(w) && !SYN_RECHERCHE.ville[w] && !VILLES_CLUBS[w] && ![RE_T_CLUB, RE_T_BAR, RE_T_RESTO].some((re) => re.test(` ${w} `)));
  const trouve = (mots) => mots.length > 0 && (noms || []).some((t) => mots.every((m) => String(t || '').includes(m)));
  if (!nomsUtiles(reste).length || trouve(utiles(ws)) || !trouve(nomsUtiles(reste))) return null;
  return { q: reste.join(' '), intention };
}
// Panel tour 29 : un mot de moins de 5 lettres qui n'apparaît que comme début (ou morceau)
// du nom de la ville d'un lieu n'est pas une correspondance (villes : la ville du lieu ou de la soirée).
function prefixeVilleSeul(texte, m, villes = []) {
  if (!m || m.length >= 5) return false;
  const ws = String(texte || '').split(/[^a-z0-9]+/).filter((w) => w.includes(m));
  const vs = new Set((villes || []).flatMap((v) => netRech(v).split(' ')).filter(Boolean));
  return ws.length > 0 && ws.every((w) => w !== m && vs.has(w));
}
const REPONSE_INTENTION = {
  fr: ['{n} : {j}{h}. Prix : {p}. {b}', 'non annoncé', 'gratuit', ' à {h}', 'dès {x}'],
  en: ['{n}: {j}{h}. Price: {p}. {b}', 'not announced', 'free', ' at {h}', 'from {x}'],
  it: ['{n}: {j}{h}. Prezzo: {p}. {b}', 'non annunciato', 'gratis', ' alle {h}', 'da {x}'],
  es: ['{n}: {j}{h}. Precio: {p}. {b}', 'no anunciado', 'gratis', ' a las {h}', 'desde {x}'],
  zh: ['{n}：{j}{h}。价格：{p}。{b}', '未公布', '免费', ' {h}', '{x} 起'],
  ar: ['{n}: {j}{h}. السعر: {p}. {b}', 'غير معلن', 'مجاني', ' الساعة {h}', 'ابتداءً من {x}'],
};
// Panel tour 30 (jeunes : « billets la spicy » → « le lien de la billetterie officielle est sur la fiche », alors que 36 fiches sur 63 n'ont
// pas de billetterie) : la phrase dit ce que montre le bouton de la fiche (champ b de l'index : 1 billetterie, 'g' réservation gratuite,
// 'i' Instagram seulement, rien : pas de billetterie en ligne connue). Jamais une billetterie annoncée qui n'existe pas.
const BILLETS_INTENTION = {
  fr: { 1: 'Billets : le lien de la billetterie officielle est sur la fiche de la soirée.', g: 'Réservation gratuite : le lien est sur la fiche de la soirée.', i: 'Pas de billetterie en ligne annoncée : infos sur l’Instagram de l’organisateur (lien sur la fiche).', '': 'Pas de billetterie en ligne annoncée : infos sur la fiche de la soirée, ou sur place.' },
  en: { 1: 'Tickets: the official ticket link is on the party page.', g: 'Free booking: the link is on the party page.', i: 'No online ticketing announced: info on the organiser’s Instagram (link on the party page).', '': 'No online ticketing announced: info on the party page, or at the door.' },
  it: { 1: 'Biglietti: il link della biglietteria ufficiale è sulla scheda della serata.', g: 'Prenotazione gratuita: il link è sulla scheda della serata.', i: 'Nessuna biglietteria online annunciata: info sull’Instagram dell’organizzatore (link sulla scheda).', '': 'Nessuna biglietteria online annunciata: info sulla scheda della serata, o sul posto.' },
  es: { 1: 'Entradas: el enlace de la venta oficial está en la ficha de la fiesta.', g: 'Reserva gratuita: el enlace está en la ficha de la fiesta.', i: 'No hay venta online anunciada: info en el Instagram del organizador (enlace en la ficha).', '': 'No hay venta online anunciada: info en la ficha de la fiesta, o en el lugar.' },
  zh: { 1: '门票：官方售票链接在派对页面上。', g: '免费预订：链接在派对页面上。', i: '未公布网上售票：信息见主办方的 Instagram（链接在派对页面上）。', '': '未公布网上售票：信息见派对页面或现场。' },
  ar: { 1: 'التذاكر: رابط البيع الرسمي موجود في صفحة الحفلة.', g: 'حجز مجاني: الرابط موجود في صفحة الحفلة.', i: 'لا يوجد بيع تذاكر عبر الإنترنت معلن: المعلومات على Instagram المنظم (الرابط في صفحة الحفلة).', '': 'لا يوجد بيع تذاكر عبر الإنترنت معلن: المعلومات في صفحة الحفلة أو في المكان.' },
};
function texteIntention(x, L, locale = 'fr-FR') {
  if (!x) return '';
  // prix le plus bas connu : « dès », comme sur la carte
  const [t, sansPrix, gratuit, aH, des] = REPONSE_INTENTION[L] || REPONSE_INTENTION.fr;
  let j = x.j || '';
  try { j = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${x.j}T12:00:00Z`)); } catch {}
  const hh = Number.isFinite(x.d) && x.m !== 'jour' ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(x.d) : '';
  let p = sansPrix;
  if (x.p === 0) p = gratuit; else if (Number.isFinite(x.p)) { try { p = `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(x.p) ? 0 : 2 }).format(x.p)}\u00a0€`; } catch { p = `${x.p}\u00a0€`; } p = des.replace('{x}', p); }
  const bil = BILLETS_INTENTION[L] || BILLETS_INTENTION.fr;
  return t.replace('{n}', x.n).replace('{j}', j).replace('{h}', hh ? accMin(aH.replace('{h}', heureLangue(hh, L))) : '').replace('{p}', p).replace('{b}', bil[x.b === 1 || x.b === 'g' || x.b === 'i' ? x.b : ''] || bil['']);
}
// Panel tour 25 : ce soir élargi aux prochains jours, on
// le dit avec le style tapé : « Pas de soirée hip hop ce soir ; les prochaines : ». raison : étape retenue (etapesRecherche).
const PAS_CE_SOIR = { fr: ['Pas de soirée ce soir ; les prochaines :', 'Pas de soirée {s} ce soir ; les prochaines :'], en: ['No party tonight; the next ones:', 'No {s} party tonight; the next ones:'], it: ['Nessuna serata stasera; le prossime:', 'Nessuna serata {s} stasera; le prossime:'], es: ['Ninguna fiesta esta noche; las próximas:', 'Ninguna fiesta de {s} esta noche; las próximas:'], zh: ['今晚没有派对；接下来的派对：', '今晚没有 {s} 派对；接下来的派对：'], ar: ['لا حفلة الليلة؛ الحفلات القادمة:', 'لا حفلة {s} الليلة؛ الحفلات القادمة:'] };
// Panel tour 29 : le prix demandé est dit (« Pas de soirée à moins de 10 € ce soir ; les prochaines : »).
const PAS_CE_SOIR_PRIX = { fr: { pascher: 'Pas de soirée à moins de 10 € ce soir ; les prochaines :', gratuit: 'Pas de soirée gratuite ce soir ; les prochaines :' }, en: { pascher: 'No party under €10 tonight; the next ones:', gratuit: 'No free party tonight; the next ones:' }, it: { pascher: 'Nessuna serata sotto i 10 € stasera; le prossime:', gratuit: 'Nessuna serata gratuita stasera; le prossime:' }, es: { pascher: 'Ninguna fiesta por menos de 10 € esta noche; las próximas:', gratuit: 'Ninguna fiesta gratis esta noche; las próximas:' }, zh: { pascher: '今晚没有 10 欧元以下的派对；接下来的派对：', gratuit: '今晚没有免费派对；接下来的派对：' }, ar: { pascher: 'لا حفلة بأقل من 10 يورو الليلة؛ الحفلات القادمة:', gratuit: 'لا حفلة مجانية الليلة؛ الحفلات القادمة:' } };
// Panel tour 31 : une date tapée sans soirée ce jour-là est dite.
const PAS_CE_JOUR = { fr: 'Rien d’annoncé le {j} pour l’instant ; les prochaines soirées :', en: 'Nothing listed on {j} for now; the next parties:', it: 'Niente di annunciato il {j} per ora; le prossime serate:', es: 'Nada anunciado el {j} por ahora; las próximas fiestas:', zh: '{j}暂无活动；接下来的派对：', ar: 'لا شيء معلن يوم {j} حاليًا؛ الحفلات القادمة:' };
function textePasCeSoir(c, raison, L) {
  if (c?.quand === 'date' && c.date && raison === 'date') return tx(PAS_CE_JOUR, L).replace('{j}', new Intl.DateTimeFormat(L === 'ar' ? 'ar-u-nu-latn' : L, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${c.date}T12:00:00Z`)));
  if (!c || c.quand !== 'soir' || raison !== 'date') return '';
  const s = (c.lu || []).find((k) => SYN_RECHERCHE.style[k]), v = PAS_CE_SOIR[L] || PAS_CE_SOIR.fr;
  if (!s && (c.prix === '10' || c.prix === 'gratuit')) return tx(PAS_CE_SOIR_PRIX, L)[c.prix === '10' ? 'pascher' : 'gratuit'];
  return s ? v[1].replace('{s}', s) : v[0];
}
// Panel tour 25 : les mots
// retirés pour trouver quelque chose sont nommés, et la suite est présentée comme d'autres pistes.
const SANS_MOT = { fr: 'Pas de « {m} » annoncé pour l’instant. Autres pistes :', en: 'No “{m}” listed for now. Other ideas:', it: 'Nessun « {m} » annunciato per ora. Altre idee:', es: 'No hay « {m} » anunciado por ahora. Otras ideas:', zh: '暂无「{m}」相关活动。其他选择：', ar: 'لا يوجد «{m}» معلن حاليًا. اقتراحات أخرى:' };
// Panel tour 26 : les mots de liaison et de moment des 6 langues (écrits en lettres latines)
// ne sont jamais pris pour une chose « annoncée ».
const MOTS_LIAISON = new Set('dopo prima poi apres avant puis ensuite before then despues antes luego cuando quand quando when where donde dove ou'.split(' '));
// Panel tour 26 : un mot que des lieux montrés satisfont
// (lieux : entrées de l'index affichées) n'est pas « absent » : on dit seulement qu'aucune SOIRÉE ne l'annonce (« Pas de soirée LGBTQ+
// annoncée pour l'instant ; autres soirées : »). Sans lieu ni soirée, la phrase « Pas de « X » annoncé ».
const SANS_MOTS = { fr: 'Rien d’annoncé pour ces mots pour l’instant. Autres pistes :', en: 'Nothing listed for these words for now. Other ideas:', it: 'Niente di annunciato per queste parole per ora. Altre idee:', es: 'Nada anunciado con estas palabras por ahora. Otras ideas:', zh: '暂无与这些词相关的活动。其他选择：', ar: 'لا شيء معلن لهذه الكلمات حاليًا. اقتراحات أخرى:' };
const SANS_MOT_SOIREE = { fr: 'Pas de soirée {m} annoncée pour l’instant ; autres soirées :', en: 'No {m} party listed for now; other parties:', it: 'Nessuna serata {m} annunciata per ora; altre serate:', es: 'Ninguna fiesta {m} anunciada por ahora; otras fiestas:', zh: '暂无 {m} 派对；其他派对：', ar: 'لا توجد حفلة {m} معلنة حاليًا؛ حفلات أخرى:' };
const motDansLieu = (x, w) => !!x && (RE_LGBT.test(w) ? motLgbtEntier(x.q, w) : ` ${netRech(`${x.n} ${x.q}`)} `.includes(` ${w} `));
const SYN_NOEL = ['noel', 'christmas', 'xmas', 'x mas', 'santa', 'ugly sweater', 'pull moche', 'natale', 'navidad', '圣诞', 'عيد الميلاد'];
const motNoel = (texte) => SYN_NOEL.some((x) => String(texte || '').includes(x));
// Panel tour 32 : comme /noel/, le NOM de la soirée ou le 24-25 décembre.
const noelSoiree = (n, j) => motNoel(netRech(n)) || /-12-2[45]$/.test(j || '');
// Panel tour 30 : un mot venu de la traduction interne (« 圣诞节 » → « noel ») est cité tel qu'il a été tapé, jamais en lettres latines.
function motTape(w, brut) {
  const b = String(brut || ''); if (!b || /^[\x00-\x7f\u00c0-\u024f]*$/.test(b)) return w;
  return Object.keys(MOTS_LATINS).sort((x, y) => y.length - x.length).find((k) => MOTS_LATINS[k] === w && b.includes(k)) || w;
}
function texteSansMot(c, raison, L, lieux = [], brut = '') {
  // Panel tour 32 : jamais sous une phrase pratique.
  const qb = ` ${netRech(versLatin(brut))} `; if (RE_TENUE.test(qb) || pistesHonnetes(qb, L)?.info) return '';
  // Les mots de lieu (« nightclub », « bar »), d'heure ou de liaison ne sont pas des choses « annoncées ».
  const m = raison === 'mots' && c ? (c.mots || []).filter((w) => w.length > 2 && !MOTS_HORS_NOM.has(w) && !MOTS_LIAISON.has(w) && ![RE_T_CLUB, RE_T_BAR, RE_T_RESTO, RE_TARD, RE_CE_SOIR].some((re) => re.test(` ${w} `))) : [];
  if (!m.length) return '';
  const l = Array.isArray(lieux) ? lieux : [];
  const absents = m.filter((w) => !l.some((x) => motDansLieu(x, w)));
  // Panel tour 27 : un seul mot est cité, jamais plusieurs.
  // Panel tour 32 : ville ou date comprise : « Autres soirées : ».
  if (absents.length > 1) return c.lu?.length ? '' : SANS_MOTS[L] || SANS_MOTS.fr;
  // « concert jazz » : « Pas de concert jazz annoncé ; autres concerts à venir : »
  if (absents.length) return ((c.style?.has('live') ? PAS_DE_CONCERT : SANS_MOT)[L] || SANS_MOT.fr).replace('{m}', absents.map((w) => motTape(w, brut)).join(' '));
  // Panel tour 27 : « Pas de soirée X » seulement pour LGBTQ+ (étiquette
  // des lieux) ; un mot de cuisine ou de décor trouvé dans un lieu n'est pas une sorte de soirée.
  if (!m.some((w) => RE_LGBT.test(w))) return '';
  const lib = [...new Set(m.map((w) => (RE_LGBT.test(w) ? 'LGBTQ+' : w)))].join(' ');
  return tx(SANS_MOT_SOIREE, L).replace('{m}', lib);
}
// Panel tour 25 : une soirée gardée par son classement mais dont le genre affiché est un
// autre style le dit (« Autre style annoncé (electro club) ») ; jamais un autre style sans le dire.
const AUTRE_STYLE = { fr: 'Autre style annoncé ({g})', en: 'Different style listed ({g})', it: 'Altro stile annunciato ({g})', es: 'Otro estilo anunciado ({g})', zh: '公布的是其他风格（{g}）', ar: 'نمط آخر معلن ({g})' };
// Seulement pour un style de musique (« concert », « commercial » disent une forme de soirée, pas un genre écrit sur la carte).
// Panel tour 26 (curieux : « live music tonight » → « Soirées DJ du Village de Noël de Bandol » (HOUSE · ELECTRO) présentée comme le
// prochain concert) : une soirée classée « live » dont le titre dit DJ et dont le genre affiché ne dit ni live ni concert est un autre style.
const RE_DJ_TITRE = /(^| )(dj|djs|deejay|dj set)( |$)/;
const liveDj = (style, genres, nom) => !!style?.has?.('live') && !styleEcrit('live', genres) && RE_DJ_TITRE.test(` ${netRech(nom)} `);
// Contrôle terrain du 09/12/2026 : un style voisin
// rattaché à la famille (la trance à la techno) le dit, sauf si la soirée est classée dans la famille ou si ce style voisin a été tapé (lu).
const STYLES_VOISINS = { techno: new Set(['trance', 'psytrance', 'hard trance']) };
const styleEcritPropre = (fam, texte) => { const t = ` ${netRech(texte)} `; return [...(FAMILLES_STYLE[fam] || [])].some((m) => !STYLES_VOISINS[fam]?.has(m) && t.includes(` ${m} `)); };
const styleVoisinSeul = (fam, styles, genres, lu) => [...fam].some((f) => STYLES_VOISINS[f]) && [...fam].every((f) => !(styles || []).includes(f) && !styleEcritPropre(f, genres))
  && !(lu || []).some((k) => [...fam].some((f) => STYLES_VOISINS[f]?.has(k)));
function texteAutreStyle(style, styles, genres, L, nom = '', lu = null) {
  const fam = new Set([...(style || [])].filter((f) => f !== 'live' && f !== 'commercial'));
  const g = String(genres || '').trim();
  if (fam.size && g && (rangStyle(fam, styles, genres) > 0 || styleVoisinSeul(fam, styles, genres, lu))) return tx(AUTRE_STYLE, L).replace('{g}', g.toLowerCase());
  return liveDj(style, genres, nom) ? tx(AUTRE_STYLE, L).replace('{g}', g ? `DJ · ${g.toLowerCase()}` : 'DJ') : '';
}
// Panel tour 26 : les soirées d'un
// autre style viennent après celles du style, sous « Autres idées », jamais mêlées. Pur : liste de soirées de l'index de la loupe.
// Panel tour 27 : on le dit.
const PAS_DE_CONCERT = { fr: 'Pas de concert {m} annoncé pour l’instant ; autres concerts à venir :', en: 'No {m} concert listed for now; other upcoming concerts:', it: 'Nessun concerto {m} annunciato per ora; altri concerti in arrivo:', es: 'Ningún concierto de {m} anunciado por ahora; otros conciertos próximos:', zh: '暂无 {m} 音乐会；其他即将举行的音乐会：', ar: 'لا توجد حفلة {m} موسيقية معلنة حاليًا؛ حفلات موسيقية قادمة أخرى:' };
const AUTRES_SOIREES = { fr: 'Autres soirées :', en: 'Other parties:', it: 'Altre serate:', es: 'Otras fiestas:', zh: '其他派对：', ar: 'حفلات أخرى:' };
const AUTRES_IDEES = { fr: 'Autres idées :', en: 'Other ideas:', it: 'Altre idee:', es: 'Otras ideas:', zh: '其他选择：', ar: 'اقتراحات أخرى:' };
const SANS_STYLE = { fr: 'Pas de soirée {s} annoncée pour l’instant. Autres idées :', en: 'No {s} party listed for now. Other ideas:', it: 'Nessuna serata {s} annunciata per ora. Altre idee:', es: 'Ninguna fiesta de {s} anunciada por ahora. Otras ideas:', zh: '暂无 {s} 派对。其他选择：', ar: 'لا توجد حفلة {s} معلنة حاليًا. اقتراحات أخرى:' };
function separerAutreStyle(liste, style, lu = null) {
  const autre = (x) => !!texteAutreStyle(style, x.s, x.g, 'fr', x.n, lu);
  const bons = liste.filter((x) => !autre(x)), autres = liste.filter(autre);
  return { liste: [...bons, ...autres], bons: bons.length, autres: autres.length };
}
// Panel tour 24 :
// surnoms connus, remplacés avant toute lecture (couche, page, lieux). Le 109 = le site culturel de Nice où se trouve le Frigo 16 ;
// jamais un prix (« 109 € »).
// Panel tour 31 : les bars ouverts ce soir, comme « bar ce soir ».
// sigles (« jdt ») : dans l'index (sigleNom, src/site.mjs)
const ALIAS_RECH = [[/(^| )(le )?109(?= |$)(?! (euros?|eur|e|balles)( |$))/g, '$1frigo 16'], [/(^| )d ?n ?b(?= |$)/g, '$1drum bass'], [/(?<=\S) (?:and|&|'n'?|’n’?) (?=\S)/g, ' '], [/(^| )((ou |on )?(boire|prendre|boit|bois) (un |une )?(verre|coup|pot)|(un )?bars? sympas?|after ?works?)(?= |$)/g, '$1bar ce soir'], [/(^| )(christmas day|jour de noel|dia de navidad|giorno di natale)(?= |$)/g, '$1 25 decembre']];
// Phrase faite de mots de sortie et de mots vides (« ou faire la fete », « teuf », « on sort où » ; panel tours 30-31) : les soirées
// des 7 prochains jours, élargies si besoin. Un mot de boîte ou de club garde sa rubrique.
const MOTS_SORTIE = new Set('sort sors sortons bouger soire soires soiree soirees fete fetes feter teuf teufs teufer party parties fiesta fiestas festa feste serata serate danser danse dance dancing ballare bailar sortir sortie sorties guincher'.split(' '));
const PAS_GENERIQUE = new Set('boite boites club clubs matin morning mattina'.split(' '));
function phraseGenerique(q) { const ws = String(q || '').split(/[^a-z0-9]+/).filter(Boolean); return ws.length > 0 && ws.some((w) => MOTS_SORTIE.has(w)) && ws.every((w) => MOTS_SORTIE.has(w) || (VIDES_RECHERCHE.has(w) && !PAS_GENERIQUE.has(w))); }
// B-09 (terrain 24/12) : hors du site français, « free party » = soirée gratuite (en français : la rave, techno).
const aliasRech = (q) => { const x = ALIAS_RECH.reduce((y, [re, v]) => y.replace(re, v), String(q || '').replace(globalThis.document && document.documentElement.lang !== 'fr' ? /(^| )free part(y|ies)(?= |$)/g : /(?!)/, '$1free entry')); return phraseGenerique(x) ? 'cette semaine' : x; };
// Panel tour 24 : avec un mot de boîte / club, les soirées
// dans une boîte (nom d'un club de l'index écrit sur la soirée) passent devant. noms : noms des clubs (texte a-z0-9, 4 lettres ou plus).
const NOMS_CLUB_COMMUNS = /^(village|plage|port|quai|place|centre|garden|jardin|beach|theatre|casino|palais|club|bar|house|disco|live|loft|studio|factory|cave|caves|terrasse)$/;
const nomsClubsIndex = (index) => [...new Set((index || []).filter((x) => x && /^Club\b/.test(x.d || '')).map((x) => netRech(x.n).replace(/^(le|la|les|l|the) /, '')).filter((n) => n.length >= 4 && !NOMS_CLUB_COMMUNS.test(n)))];
const rangClub = (q, texte, noms) => { if (!noms || !noms.length || !RE_T_CLUB.test(` ${netRech(q)} `)) return 0; const t = ` ${netRech(texte)} `; return noms.some((n) => t.includes(` ${n} `)) ? 0 : 1; };
// Panel tour 24 : nombre de rubriques
// au singulier ou au pluriel, sans « Pas de réponse directe » quand une rubrique répond aux mots tapés.
const RUBRIQUES_N = { fr: ['1 rubrique proposée', '{n} rubriques proposées'], en: ['1 section suggested', '{n} sections suggested'], it: ['1 sezione proposta', '{n} sezioni proposte'], es: ['1 sección propuesta', '{n} secciones propuestas'], zh: ['推荐 1 个栏目', '推荐 {n} 个栏目'], ar: ['قسم واحد مقترح', 'قسمان مقترحان', '{n} أقسام مقترحة', '{n} قسمًا مقترحًا'] };
const SANS_DIRECT = { fr: 'Pas de réponse directe, ', en: 'No direct match, ', it: 'Nessuna risposta diretta, ', es: 'Sin respuesta directa, ', zh: '没有直接结果，', ar: 'لا نتيجة مباشرة، ' };
const formePluriel = (v, L, n) => (v.length < 3 ? v[n === 1 ? 0 : 1] : v[n === 1 ? 0 : n === 2 ? 1 : n % 100 >= 3 && n % 100 <= 10 ? 2 : 3]).replace('{n}', n);
function texteRubriques(L, n, direct) { return `${direct ? '' : SANS_DIRECT[L] || SANS_DIRECT.fr}${formePluriel(RUBRIQUES_N[L] || RUBRIQUES_N.fr, L, n)}`; }
// Panel tour 24 : bouton sous une liste de lieux repliée, singulier et pluriel dans les 6 langues.
const AUTRES_LIEUX = { fr: ['Voir l’autre lieu', 'Voir les {n} autres lieux'], en: ['Show 1 more place', 'Show {n} more places'], it: ['Mostra l’altro locale', 'Mostra altri {n} locali'], es: ['Ver 1 local más', 'Ver {n} locales más'], zh: ['查看另外 1 个场所', '查看另外 {n} 个场所'], ar: ['عرض مكان آخر', 'عرض مكانين آخرين', 'عرض {n} أماكن أخرى', 'عرض {n} مكانًا آخر'] };
const texteAutresLieux = (L, n) => formePluriel(AUTRES_LIEUX[L] || AUTRES_LIEUX.fr, L, n);
// Panel tour 24 : le compteur nomme aussi les lieux montrés en tête.
const LIEUX_N = { fr: ['1 lieu', '{n} lieux'], en: ['1 place', '{n} places'], it: ['1 locale', '{n} locali'], es: ['1 local', '{n} locales'], zh: ['1 个场所', '{n} 个场所'], ar: ['مكان واحد', 'مكانان', '{n} أماكن', '{n} مكانًا'] };
const texteNbLieux = (L, n) => formePluriel(LIEUX_N[L] || LIEUX_N.fr, L, n);
// Panel tour 27 : avec des lieux en tête et des soirées qui ne sont que des pistes (élargies), le compteur ne nomme que les lieux.
const texteCompteurTete = (L, nLieux, base, pistes = false) => (nLieux ? `${texteNbLieux(L, nLieux)}${base && !pistes ? ` · ${base}` : ''}` : base);
// Panel tour 24 : « Organisé par X » quand les mots tapés sont
// dans le nom de l'organisateur crédité (champ o de l'index) et pas dans le titre.
const ORGANISE_PAR = { fr: 'Organisé par {o}', en: 'Organised by {o}', it: 'Organizzato da {o}', es: 'Organizado por {o}', zh: '主办方：{o}', ar: 'من تنظيم {o}' };
const texteOrganise = (x, q, L) => { const mots = netRech(q).split(' ').filter((m) => m.length > 2 && !VIDES_RECHERCHE.has(m)); if (!x?.o || !mots.length) return ''; const o = ` ${netRech(x.o)} `, n = ` ${netRech(x.n)} `;
  return mots.every((m) => o.includes(m)) && !mots.every((m) => n.includes(m)) ? tx(ORGANISE_PAR, L).replace('{o}', x.o) : ''; };
// Panel tour 24 : une adresse hors saison
// (champ ro de l'index, date de réouverture MM-JJ, même source que /restaurants/) passe en fin, avec « Fermé en ce moment ».
const REOUVRE = { fr: 'Fermé en ce moment, réouverture le {d}', en: 'Closed at the moment, reopens on {d}', it: 'Chiuso al momento, riapre il {d}', es: 'Cerrado por ahora, reabre el {d}', zh: '目前关闭，{d}重新开放', ar: 'مغلق حاليًا، يُعاد فتحه في {d}' };
const texteReouvre = (ro, L, locale) => { let d = ro; try { d = new Intl.DateTimeFormat(locale || 'fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`2024-${ro}T12:00:00Z`)); } catch {} return tx(REOUVRE, L).replace('{d}', d); };
// Panel tour 25 (organisateurs, concurrents : Honey Club « Fermé en ce moment, réouverture le 1 avril » dans la recherche alors que deux
// soirées y sont annoncées, les 11 et 25 décembre) : même règle que les fiches : un lieu avec une soirée à venir (champ so de l'index)
// n'est jamais « fermé jusqu'au … » ; sa prochaine soirée est dite à côté de son statut. auj : AAAA-MM-JJ (jour de la nuit en cours).
const soireesLieu = (x, auj) => (Array.isArray(x?.so) ? x.so : []).filter((y) => Array.isArray(y) && String(y[0]) >= String(auj || '')).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
function indexSaison(index, auj) { for (const x of Array.isArray(index) ? index : []) if (x?.ro && soireesLieu(x, auj).length) delete x.ro; return index; }
const PROCHAINE_LIEU = { fr: 'Prochaine soirée : {d}', en: 'Next party: {d}', it: 'Prossima serata: {d}', es: 'Próxima fiesta: {d}', zh: '下一场派对：{d}', ar: 'الحفلة القادمة: {d}' };
function texteProchaineLieu(x, auj, L, locale) {
  const y = soireesLieu(x, auj)[0]; if (!y) return '';
  // Contrôle terrain 09/12 (High Club, samedi 23 h 30 : « Prochaine soirée : sam. 12 déc. » le soir même) : « ce soir ».
  if (y[0] === auj) return tx(PROCHAINE_LIEU, L).replace('{d}', ({ fr: 'ce soir', en: 'tonight', it: 'stasera', es: 'esta noche', zh: '今晚', ar: 'الليلة' })[L] || 'ce soir');
  let d = y[0]; try { d = new Intl.DateTimeFormat(locale || 'fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${y[0]}T12:00:00Z`)); } catch {}
  return tx(PROCHAINE_LIEU, L).replace('{d}', d);
}
const styleTape = (q, ctx) => comprendreRecherche(netRech(q), ctx).style.size > 0;
const prixTape = (q, ctx) => { const c = comprendreRecherche(netRech(q), ctx); return !!(c.prix && c.prix !== 'tout') || !!c.prixMax; };
// Panel tour 26 :
// un festival de l'index (mo : ses mois, période officielle du guide) hors de ce mois et du suivant (même règle que /festivals/) dit sa
// période (« Hors saison (en juillet) ») et passe après le reste. auj : AAAA-MM-JJ. Sans période connue : rien.
const festivalHorsSaison = (x, auj) => { if (!Array.isArray(x?.mo) || !x.mo.length || !auj) return false; const c = +String(auj).slice(5, 7); return !x.mo.includes(c) && !x.mo.includes((c % 12) + 1); };
const HORS_SAISON_FEST = { fr: ['Hors saison', 'Hors saison (en {m})'], en: ['Off-season', 'Off-season (in {m})'], it: ['Fuori stagione', 'Fuori stagione (a {m})'], es: ['Fuera de temporada', 'Fuera de temporada (en {m})'], zh: ['非当季', '非当季（{m}）'], ar: ['خارج الموسم', 'خارج الموسم (في {m})'] };
function texteSaisonFestival(x, auj, L, locale) {
  if (!festivalHorsSaison(x, auj)) return '';
  const mo = new Set(x.mo), v = HORS_SAISON_FEST[L] || HORS_SAISON_FEST.fr, prec = (m) => ((m + 10) % 12) + 1, suiv = (m) => (m % 12) + 1;
  const debuts = [...mo].filter((m) => !mo.has(prec(m)));
  // plusieurs périodes : on ne simplifie pas
  if (debuts.length !== 1) return v[0];
  let fin = debuts[0]; while (mo.has(suiv(fin)) && suiv(fin) !== debuts[0]) fin = suiv(fin);
  const nom = (m) => { try { return new Intl.DateTimeFormat(locale || 'fr-FR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, m - 1, 15))); } catch { return String(m); } };
  return v[1].replace('{m}', debuts[0] === fin ? nom(fin) : `${nom(debuts[0])} – ${nom(fin)}`);
}
const ordreFermes = (l, auj = '') => l.map((x, i) => [x, i]).sort((a, b) => (+!!a[0]?.ro) - (+!!b[0]?.ro) || (+festivalHorsSaison(a[0], auj)) - (+festivalHorsSaison(b[0], auj)) || a[1] - b[1]).map((x) => x[0]);
// Panel tour 24 : « 23h – 2h » quand la fin est publiée.
const heureFin = (fin) => (fin == null ? '' : `${String(Math.floor((fin % 1440) / 60)).padStart(2, '0')}:${String(fin % 60).padStart(2, '0')}`);
// Panel tour 25 (lot données, jeunes : « Ouvre ce soir à 23h » sur les cartes de l'accueil et de /clubs-bars/, alors que la couche
// de recherche dit « 23h – 5h ») : même texte partout, avec l'heure de fermeture quand elle est publiée.
const texteStatutAvecFin = (r, T, L) => { const t = texteStatutLieu(r, T, L); return t && r.cls === 'bientot' && r.fin != null && r.fin < 2880 ? `${t} – ${heureLangue(heureFin(r.fin), L)}` : t; };
const TEXTES_COUCHE = {
  lieux: ['Lieux', 'Places', 'Locali', 'Lugares', '场所', 'الأماكن'], soirees: ['Soirées', 'Parties', 'Serate', 'Fiestas', '派对', 'الحفلات'],
  pages: ['Rubriques', 'Sections', 'Sezioni', 'Secciones', '栏目', 'الأقسام'], restosA: ['Restos à {v} (pas de cette cuisine précisée)', 'Restaurants in {v} (this cuisine not listed)', 'Ristoranti a {v} (questa cucina non indicata)', 'Restaurantes en {v} (esta cocina no indicada)', '{v}的餐厅（未注明该菜系）', 'مطاعم في {v} (هذا المطبخ غير مذكور)'],
  tout: ['Voir tous les résultats', 'See all results', 'Vedi tutti i risultati', 'Ver todos los resultados', '查看全部结果', 'عرض كل النتائج'],
  rien: ['Pas de réponse directe : ces pages peuvent t\'aider.', 'No direct match: these pages can help.', 'Nessuna risposta diretta: queste pagine possono aiutarti.', 'Sin respuesta directa: estas páginas pueden ayudarte.', '没有直接结果：这些页面也许有帮助。', 'لا نتيجة مباشرة: قد تساعدك هذه الصفحات.'],
  gratuit: ['Gratuit', 'Free', 'Gratis', 'Gratis', '免费', 'مجاني'],
  depart: ['Accès rapides', 'Quick links', 'Accesso rapido', 'Accesos rápidos', '快捷入口', 'روابط سريعة'],
  // Panel tour 23 : jamais d'horaire deviné ; une phrase courte annoncée au lecteur d'écran (pas toute la liste).
  // contrôle terrain 09/12 : même libellé que /ce-soir/ (TXT.js.nonConfirmes)
  sansHoraire: ['Horaires non confirmés', 'Hours not confirmed', 'Orari non confermati', 'Horario sin confirmar', '营业时间未确认', 'مواعيد غير مؤكدة'],
  mixte: ['Aucun lieu ouvert ce soir d’après les horaires publiés ; pour les autres, horaires non confirmés : appelle avant.', 'No place is open tonight according to published hours; for the others, hours are not confirmed: call ahead.', 'Nessun locale aperto stasera secondo gli orari pubblicati; per gli altri, orari non confermati: chiama prima.', 'Ningún local abre esta noche según el horario publicado; para los demás, horario sin confirmar: llama antes.', '根据公布的营业时间，今晚没有场所营业；其他场所营业时间未确认：请先致电。', 'لا مكان مفتوح الليلة حسب المواعيد المنشورة؛ والبقية مواعيدها غير مؤكدة: اتصل قبل الذهاب.'],
  inconnus: ['Horaires non confirmés : appelle avant d’y aller.', 'Hours not confirmed: call before you go.', 'Orari non confermati: chiama prima di andare.', 'Horario sin confirmar: llama antes de ir.', '营业时间未确认：出发前请先致电。', 'المواعيد غير مؤكدة: اتصل قبل الذهاب.'],
  aucunOuvert: ['Aucun de ces lieux n’est ouvert ce soir d’après ses horaires publiés.', 'None of these places is open tonight according to their published hours.', 'Nessuno di questi locali è aperto stasera secondo gli orari pubblicati.', 'Ninguno de estos locales abre esta noche según su horario publicado.', '根据公布的营业时间，这些场所今晚都不营业。', 'لا يفتح أي من هذه الأماكن الليلة حسب مواعيده المنشورة.'],
  nres: ['{n} résultats', '{n} results', '{n} risultati', '{n} resultados', '{n} 个结果', '{n} نتيجة'],
};
// Panel tour 26 : le nombre annoncé compte
// seulement ce qui correspond ; un repli (restos de la ville sans cette cuisine) ou des soirées d'autres dates le disent honnêtement.
const ANNONCE_REPLI = { fr: 'Pas de cette cuisine précisée ; {n} restos à {v} proposés', en: 'This cuisine is not listed; {n} restaurants in {v} suggested', it: 'Questa cucina non è indicata; {n} ristoranti a {v} proposti', es: 'Esta cocina no está indicada; {n} restaurantes en {v} propuestos', zh: '未注明该菜系；推荐 {v} 的 {n} 家餐厅', ar: 'هذا المطبخ غير مذكور؛ {n} مطاعم مقترحة في {v}' };
const ANNONCE_PROCHES = { fr: 'Rien d’exact ; {n} pistes proches proposées', en: 'No exact match; {n} close suggestions', it: 'Nessun risultato esatto; {n} proposte vicine', es: 'Nada exacto; {n} propuestas cercanas', zh: '没有完全匹配；推荐 {n} 个相近结果', ar: 'لا نتيجة مطابقة؛ {n} اقتراحات قريبة' };
// Panel tour 27 :
// des lieux tous fermés ce soir ne comptent pas comme des résultats ; on le dit. Une recherche de nourriture (nourriture) n'ajoute
// jamais de soirées « pistes proches » à l'annonce (« kebab 3h nice » : 4 morceaux, dont 34 soirées sans rapport).
const ANNONCE_FERMES = { fr: ['Aucun lieu ouvert ce soir ; 1 lieu proposé', 'Aucun lieu ouvert ce soir ; {n} lieux proposés'], en: ['No place open tonight; 1 place suggested', 'No place open tonight; {n} places suggested'], it: ['Nessun locale aperto stasera; 1 locale proposto', 'Nessun locale aperto stasera; {n} locali proposti'], es: ['Ningún local abierto esta noche; 1 local propuesto', 'Ningún local abierto esta noche; {n} locales propuestos'], zh: ['今晚没有营业的场所；推荐 1 个场所', '今晚没有营业的场所；推荐 {n} 个场所'], ar: ['لا مكان مفتوح الليلة؛ مكان واحد مقترح', 'لا مكان مفتوح الليلة؛ مكانان مقترحان', 'لا مكان مفتوح الليلة؛ {n} أماكن مقترحة', 'لا مكان مفتوح الليلة؛ {n} مكانًا مقترحًا'] };
// Panel tour 28 : horaires non publiés = inconnu,
// jamais « fermé ».
const ANNONCE_INCONNUS = { fr: ['1 lieu proposé, horaires non confirmés : appelle avant', '{n} lieux proposés, horaires non confirmés : appelle avant'], en: ['1 place suggested, hours not confirmed: call ahead', '{n} places suggested, hours not confirmed: call ahead'], it: ['1 locale proposto, orari non confermati: chiama prima', '{n} locali proposti, orari non confermati: chiama prima'], es: ['1 local propuesto, horario sin confirmar: llama antes', '{n} locales propuestos, horario sin confirmar: llama antes'], zh: ['推荐 1 个场所，营业时间未确认：请先致电', '推荐 {n} 个场所，营业时间未确认：请先致电'], ar: ['مكان واحد مقترح، المواعيد غير مؤكدة: اتصل قبل الذهاب', 'مكانان مقترحان، المواعيد غير مؤكدة: اتصل قبل الذهاب', '{n} أماكن مقترحة، المواعيد غير مؤكدة: اتصل قبل الذهاب', '{n} مكانًا مقترحًا، المواعيد غير مؤكدة: اتصل قبل الذهاب'] };
// Trois états des lieux montrés avec « ce soir / ouvert » : un lieu ouvert, tous fermés d'après leurs horaires publiés (aucunOuvert), ou
// au moins un lieu sans horaires publiés et aucun ouvert (inconnus). pi : résultat de lieuxPourIntention ; it : intention.
function etatOuvertureLieux(lieux, pi, it) {
  const l = Array.isArray(lieux) ? lieux : [], rien = { aucunOuvert: false, inconnus: false };
  if (!it?.ceSoir || !pi || !(pi.statuts?.size > 0 || pi.fermes > 0)) return rien;
  const cls = (x) => pi.statuts?.get?.(x)?.cls || '';
  if (l.some((x) => ['ouvert', 'soiree', 'bientot'].includes(cls(x)))) return rien;
  const sans = l.filter((x) => !cls(x)).length;
  return { aucunOuvert: !sans && (l.length > 0 || pi.fermes > 0), inconnus: sans > 0, mixte: sans > 0 && (sans < l.length || pi.fermes > 0) };
}
// Phrase au-dessus des lieux : tous fermés, tous inconnus, ou les deux (« fermé ce soir » pour les uns, « appelle avant » pour les autres).
function texteOuvertureLieux(e, L) {
  if (!e) return '';
  if (e.aucunOuvert) return texteCouche('aucunOuvert', L);
  if (e.mixte) return texteCouche('mixte', L);
  return e.inconnus ? texteCouche('inconnus', L) : '';
}
const ANNONCE_SUITE = { fr: ['1 soirée à venir', '{n} soirées à venir'], en: ['1 upcoming party', '{n} upcoming parties'], it: ['1 serata in arrivo', '{n} serate in arrivo'], es: ['1 fiesta próxima', '{n} fiestas próximas'], zh: ['1 场即将举行的派对', '{n} 场即将举行的派对'], ar: ['حفلة قادمة واحدة', 'حفلتان قادمتان', '{n} حفلات قادمة', '{n} حفلة قادمة'] };
// r : { soirees, exactes (les soirées répondent sans élargir), lieux, repli, ville, artistes, pages, direct, aucunOuvert, nourriture,
// sansSoirees (soirées non montrées : question d'enfants, de match) }.
function texteAnnonceCouche(r, L) {
  const nS = r.exactes && !r.sansSoirees ? r.soirees : 0, nL = (r.repli || r.aucunOuvert || r.inconnus ? 0 : r.lieux - (r.horsSaison || 0)) + (r.ouvertsJour || 0), n = nS + nL + (r.artistes || 0);
  const parts = [];
  if (n) parts.push(accordResultats(texteCouche('nres', L).replace('{n}', n), n));
  if (r.repli && r.lieux) parts.push(tx(ANNONCE_REPLI, L).replace('{n}', r.lieux).replace('{v}', r.ville || ''));
  else if (r.aucunOuvert && r.lieux) parts.push(formePluriel(ANNONCE_FERMES[L] || ANNONCE_FERMES.fr, L, r.lieux));
  else if (r.inconnus && r.lieux) parts.push(formePluriel(ANNONCE_INCONNUS[L] || ANNONCE_INCONNUS.fr, L, r.lieux));
  if (!r.exactes && r.soirees && !n && !r.nourriture && !r.sansSoirees) parts.push(parts.length ? formePluriel(ANNONCE_SUITE[L] || ANNONCE_SUITE.fr, L, r.soirees) : tx(ANNONCE_PROCHES, L).replace('{n}', r.soirees));
  return parts.length ? parts.join(L === 'zh' ? '；' : L === 'fr' ? ' ; ' : '; ') : texteRubriques(L, r.pages || PAGES_PISTES.length, (r.pages || 0) > 0);
}
// Panel tour 25 (autres, jeunes : « 7.99 € » en arabe, « 7,99 € » en français) : prix en chiffres latins avec la virgule décimale, comme
// au Maghreb (ar-MA), même règle que les cartes (src/site.mjs, localePrix).
const localePrix = (l) => (/^ar\b/.test(String(l || '')) ? 'ar-MA-u-nu-latn' : l);
const texteCouche = (k, L) => TEXTES_COUCHE[k][Math.max(0, ['fr', 'en', 'it', 'es', 'zh', 'ar'].indexOf(L))];

// Terrain 12/12/2026 (tests/terrain-2026-12-12-lot-a.test.mjs) : km au format de la langue ; suite de « aucune soirée à <ville> ».
const kmLangue = (km, L = langueCourte()) => { const t = km.toFixed(1); return /^(fr|it|es)$/.test(L) ? t.replace('.', ',') : t; };
const suiteVide = (v, avec, ds, ouv, lx) => (!v || ouv ? avec : (lx && ds.sansOuverts) || (` ${ds.annuaire} `.includes(` ${v} `) && ds.sansHoraires) || ds.sansLieux || avec);
(() => {
  const T = JSON.parse(byId('teufy-t')?.textContent || '{}');
  // Texte venu des données (nom de ville…) inséré en HTML : toujours échappé (revue de sécurité du 27/11/2026).
  const echap = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Fenêtre modale (feuille des filtres, menu plein écran) : la touche Tab reste dedans (23/11/2026) ; dedans : y ramène le focus parti ailleurs.
  const piegerTab = (e, z, dedans) => { const f = [...z.querySelectorAll('a[href], button:not([disabled]), input, select, summary, [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null); if (!f.length) return;
    const p = f[0], d = f[f.length - 1], a = document.activeElement, x = e.shiftKey && a === p ? d : !e.shiftKey && a === d ? p : dedans && !z.contains(a) ? p : null; if (x) { e.preventDefault(); x.focus(); } };
  // Défilement doux seulement pour les liens dans la page : en arrivant sur une ancre (…/#tarifs), on y est tout de suite.
  if (!reduit) addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('doux'), 50), { once: true });
  const jourParis = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
  const maintenant = Date.now();
  // la nuit continue jusqu'à 6h du matin
  const auj = jourParis(new Date(maintenant - 6 * 3600e3));
  const jPlus = (n) => jourParis(new Date(Date.parse(auj + 'T12:00:00Z') + n * 864e5));
  // 0 = dimanche
  const dow = new Date(auj + 'T12:00:00Z').getUTCDay();
  const vendredi = jPlus((5 - dow + 7) % 7), dimanche = jPlus((7 - dow) % 7);
  // durée supposée d'une soirée (l'heure de fin est rarement publiée)
  const DUREE = 6 * 3600e3;
  const debut = (c) => Date.parse(c.dataset.debut);
  // terrain 12/12 : fin publiée ou de spectacle (data-fin), sinon 6 h
  const finC = (c) => { const f = Date.parse(c.dataset.fin || ''); return Number.isFinite(f) ? f : debut(c) + DUREE; };
  const enCours = (c) => debut(c) <= maintenant && maintenant < finC(c);
  // 23/11/2026 (directeur : « ça met que c'est ce soir alors que c'est durant la journée, ça prête à confusion ») :
  // « Ce soir » = ce qui commence entre 17 h et 6 h (heure de Paris). Les événements de journée restent dans l'agenda.
  const heureParis = (c) => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(debut(c));
  const duSoir = (c) => { const h = heureParis(c); return h >= 17 || h < 6; };
  // panel tour 27 : même règle que la recherche (finDeNuit)
  const deCeSoir = (c) => soireeDeCeSoir(debut(c), auj);
  const nb = (n) => accordSoirees(n, T.soiree, T.soirees, langueCourte());
  const norm = (x) => versLatin(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  // Recherche tolérante aux fautes de frappe (20/11/2026, tests utilisateurs : « Paul Sul », « Café Tulonnais »,
  // « AubergeTAO », « Pony Pny Run » ne trouvaient rien) : un mot de 4 lettres ou plus peut avoir une lettre en trop,
  // en moins ou changée (deux à partir de 8 lettres), et les espaces et la ponctuation ne comptent pas.
  // Contrôle terrain du 09/12/2026 (« tehcno » : aucune soirée) : deux lettres voisines inversées comptent pour une seule faute (Damerau).
  const proche = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return false; let pp = null, prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const cur = [i]; let mini = i; for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (pp && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1); mini = Math.min(mini, cur[j]); } if (mini > max) return false; pp = prev; prev = cur; } return prev[b.length] <= max; };
  // Mots utiles d'une recherche (lettres ou chiffres) ; une recherche faite seulement de symboles ne trouve rien.
  const motsUtiles = (q) => String(q || '').split(/\s+/).filter((m) => /[\p{L}\p{N}]/u.test(m));
  // 08/12/2026 (clients simulés : « Ls Copains d'Abord », « Wado X L'Ante » ne trouvaient rien) : un mot de 1 ou 2 lettres
  // mal tapé ne bloque plus la recherche quand elle contient aussi un vrai mot.
  const court = (x) => norm(x).replace(/[^a-z0-9]+/g, '').length < 3;
  // fautes = false : sans tolérance aux fautes (contrôle terrain du 09/12/2026 : quand des soirées contiennent le mot exact, on ne
  // garde qu'elles ; « antre » donnait « Les Copains d'Abord », « danser entre potes »).
  const trouveTexte = (texte, q, fautes = true) => { const m = motsRecherche(motsUtiles(q)), longs = m.filter((x) => !court(x)); return m.length > 0 && (longs.length ? longs : m).every((x) => contient(texte || '', x, fautes)); };
  // Panel tour 30 (curieux : « 圣诞节 尼斯 », « عيد الميلاد نيس » → « aucun « noel » ») : « noel » trouve aussi Christmas, X-Mas, Natale,
  // Navidad et le mot de Noël écrit en chinois ou en arabe (cartes traduites), comme la page de Noël.
  const contient = (texte, m, fautes = true) => { if (m === 'teufynoel' || (m === 'noel' && motNoel(texte))) return true; if (m && RE_LGBT.test(m)) return motLgbtEntier(texte, m); if (!m || debutMot(texte, m)) return true; const t = texte.replace(/[^a-z0-9]+/g, ''), mc = m.replace(/[^a-z0-9]+/g, '');
    // 23/11/2026 : « % », « ( », « 中文 » ne correspondent plus à tout (mot sans lettre ni chiffre = aucune correspondance).
    if (!mc) return false;
    // Début de chaque mot dans le texte sans séparateurs. Contrôle terrain du 09/12/2026 (« antre » trouvait « restaur-ANT RE-staurants ») :
    // un mot collé (« frigo16 », « lantre ») ne correspond qu'à partir d'un début de mot du texte.
    const debuts = new Set(); { let k = 0, sep = true; for (const ch of texte) { const l = /[a-z0-9]/.test(ch); if (l) { if (sep) debuts.add(k); k++; } sep = !l; } }
    for (let i = t.indexOf(mc); i >= 0; i = t.indexOf(mc, i + 1)) if (debuts.has(i)) return true;
    if (!fautes || mc.length < 3) return false; const max = mc.length >= 8 ? 2 : 1;
    if (texte.split(/[^a-z0-9]+/).some((w) => w[0] === mc[0] && w.length >= Math.max(3, mc.length - max) && (mc.length > 3 || w.length === 4) && proche(w, mc, max))) return true;
    // Faute dans un nom coupé par un tiret, une apostrophe ou une lettre spéciale (« Dix-uit », « L'Ante », « DDJØK ») :
    // on compare aussi aux suites de lettres du texte sans séparateurs (08/12/2026).
    // Panel tour 7 : seulement à partir d'un début de mot (« lgbt » trouvait « c-lub t-oulon » dans « club toulon »).
    if (mc.length < 4) return false;
    for (let i = 0; i + mc.length - max <= t.length; i++) if (debuts.has(i)) for (let n = mc.length - max; n <= mc.length + max; n++) if (i + n <= t.length && t[i] === mc[0] && proche(t.slice(i, i + n), mc, max)) return true; return false; };
  // Pertinence (08/12/2026, panel critique : « jazz » sortait « Roller Disco », dont un mot-clé caché de la billetterie
  // contenait « acid jazz ») : pour une recherche d'un seul mot, si des soirées l'affichent sur leur carte (titre, style,
  // description, lieu), on ne garde que celles-là ; sinon on cherche aussi dans les mots-clés cachés, comme avant.
  const texteVisible = (c) => (c.__qv ??= norm(c.querySelector('.infos')?.textContent || c.textContent || '').replace(/\s+/g, ' '));
  let pertinence = { q: null, fort: false, fautes: true };
  // Contrôle terrain du 09/12/2026 : même règle que la couche (soireesRecherche) : si des soirées contiennent les mots exacts, la
  // tolérance aux fautes n'est pas appliquée (« antre » : les soirées de L'Antre, pas « danser entre potes »).
  const texteOk = (c) => {
    if (!etat.q) return true;
    if (/teufynoel/.test(etat.q) && !noelSoiree(c.querySelector('h3')?.textContent, c.dataset.jour)) return false;
    if (pertinence.q !== etat.q) { const fautes = !cartes.some((k) => !finies.has(k) && trouveTexte(k.dataset.q, etat.q, false)), tt = (x) => trouveTexte(x, etat.q, fautes);
      pertinence = { q: etat.q, fautes, fort: motsUtiles(etat.q).filter((x) => !court(x)).length === 1 && cartes.some((k) => !finies.has(k) && tt(k.dataset.q) && tt(texteVisible(k))) }; }
    if (!trouveTexte(c.dataset.q, etat.q, pertinence.fautes)) return false;
    return !pertinence.fort || trouveTexte(texteVisible(c), etat.q, pertinence.fautes);
  };
  // Peu de soirées ce soir (ordinateur) : tuiles de suggestion à côté des cartes au lieu d'un grand vide.
  const lienLang = (chemin) => `${T.base || '/'}${T.langue && T.langue !== 'fr' ? T.langue + '/' : ''}${chemin}`;
  const suggerer = (conteneur, nbCartes) => {
    if (!conteneur) return;
    conteneur.querySelectorAll('.carte-suggestion').forEach((x) => x.remove());
    if (!nbCartes || nbCartes >= 3 || !matchMedia('(min-width: 760px)').matches) return;
    // Un seul panneau compact, rempli d'infos réelles : les prochaines soirées du week-end (affiche, nom, jour, lieu)
    // et deux accès (lieux ouverts ce soir, tout le week-end). Il occupe la place restante de la rangée.
    // 21/12/2026 : samedi, le week-end en cours ; dimanche, le suivant ; sinon les prochaines soirées ; jamais de panneau vide.
    const [weDe, weA] = dow === 6 ? [jPlus(-1), jPlus(1)] : dow ? [vendredi, dimanche] : [jPlus(5), jPlus(7)], vues = new Set(), dansWe = (c) => c.dataset.jour >= weDe && c.dataset.jour <= weA;
    const tout = [...qsa('.liste .carte, #sugg-source .carte')].filter((c) => c.dataset.jour > auj && duSoir(c) && c.querySelector('h3 a') && !vues.has(c.dataset.id) && vues.add(c.dataset.id)), duWeekend = tout.some(dansWe), prochaines = (duWeekend ? tout.filter(dansWe) : tout).slice(0, 4);
    if (!prochaines.length) return;
    const p = mk('aside'); p.className = 'carte-suggestion';
    p.style.gridColumn = `span ${Math.max(1, (getComputedStyle(conteneur).gridTemplateColumns.split(' ').length || 3) - nbCartes)}`;
    const tete = mk('p'); tete.className = 'sugg-tete';
    tete.append(Object.assign(mk('small'), { textContent: T.suggWeP || '' }), Object.assign(mk('b'), { textContent: (duWeekend ? T.suggWe : T.suggProchaines) || '' }));
    const ul = mk('ul'); ul.className = 'sugg-liste';
    for (const c of prochaines) {
      const lien = c.querySelector('h3 a');
      const li = mk('li'), a = mk('a'); a.href = lien.href;
      const im = c.querySelector('img.principale');
      const vig = mk('span'); vig.className = 'sugg-vig';
      if (im) { const i = mk('img'); i.src = im.currentSrc || im.src; i.alt = ''; i.loading = 'lazy'; vig.append(i); } else vig.style.background = `linear-gradient(135deg, var(--corail), #8250ff)`;
      const txt = mk('span'); txt.className = 'sugg-txt';
      txt.append(Object.assign(mk('b'), { textContent: lien.textContent.trim() }), Object.assign(mk('small'), { textContent: [c.querySelector('.affiche .date')?.textContent.trim(), c.dataset.heure, c.querySelector('.meta .ou')?.textContent.trim()].filter(Boolean).join(' · ') }));
      a.append(vig, txt); li.append(a); ul.append(li);
    }
    const pied = mk('p'); pied.className = 'sugg-pied';
    pied.append(Object.assign(mk('a'), { className: 'bouton petit', href: lienLang('ce-week-end/'), textContent: `${T.suggWe || ''} ${flecheLecture()}` }), Object.assign(mk('a'), { className: 'lien', href: lienLang('ce-soir/#lieux-ouverts'), textContent: T.suggOuverts || '' }));
    p.append(tete, ...(ul.children.length ? [ul] : []), pied);
    conteneur.append(p);
  };
  // Journées avec moins de soirées que de colonnes (ordinateur, tablette) : le titre devient une tuile de date qui
  // complète la rangée (plus de trou à droite).
  const jourCourts = () => qsa('.jour').forEach((j) => {
    const g = j.querySelector('.grille'), h = j.querySelector('h2'); if (!g || !h) return;
    j.classList.remove('jour-court'); h.style.gridColumn = ''; j.querySelectorAll('.solo-large').forEach((c) => { c.classList.remove('solo-large'); c.style.gridColumn = ''; });
    // titre d'origine si la journée redevient pleine
    if (h.dataset.titre && h.querySelector('.jc-num')) { h.textContent = h.dataset.titre; h.removeAttribute('aria-label'); }
    // la rangée est déjà complétée par le panneau « week-end »
    if (j.hidden || g.querySelector('.carte-suggestion')) return;
    // panel tour 15 : deux journées ouvertes ensemble, le titre garde les deux dates
    if (j.dataset.jours) return;
    // Panel tour 12 : mise compacte (si activée) : la date reste en colonne étroite (ordinateur) ou en bandeau, plus de grande tuile.
    if (j.closest('.mise-compacte .liste')) return;
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length;
    const n = [...g.children].filter((c) => !c.hidden && !c.classList.contains('plus-loin') && getComputedStyle(c).display !== 'none').length;
    if (cols < 2 || !n || n >= cols) return;
    const nCartes = g.querySelectorAll('.carte:not([hidden]):not(.plus-loin)').length;
    j.classList.add('jour-court');
    // Une seule soirée sur 3 colonnes : tuile de date (1 colonne) + la soirée en grand format horizontal (2 colonnes).
    const seule = n === 1 && cols >= 3 && g.querySelector('.carte:not([hidden]):not(.plus-loin)');
    if (seule) { seule.classList.add('solo-large'); seule.style.gridColumn = `span ${cols - 1}`; } else h.style.gridColumn = `span ${cols - n}`;
    // tuile façon calendrier : jour, grand chiffre, mois
    if (!h.querySelector('.jc-num') && j.dataset.jour) {
      const d = new Date(`${j.dataset.jour}T12:00:00Z`), f = (o) => new Intl.DateTimeFormat(T.locale || 'fr-FR', { timeZone: 'UTC', ...o }).format(d);
      h.dataset.titre = h.textContent.trim(); h.setAttribute('aria-label', h.dataset.titre);
      h.replaceChildren(...[['jc-jour', f({ weekday: 'long' })], ['jc-num', f({ day: 'numeric' })], ['jc-mois', f({ month: 'long' })]].map(([c, x]) => Object.assign(mk('span'), { className: c, textContent: x })));
    }
    h.dataset.n = nCartes === 1 ? (T.soiree || '1') : (T.soirees || '{n}').replace('{n}', nCartes);
  });
  // Dernière rangée incomplète d'une grille de soirées (ordinateur) : la ou les dernières cartes s'élargissent en format
  // horizontal pour remplir la rangée (1 restante → toute la largeur ; 2 restantes → la dernière sur 2 colonnes).
  // Lieux et blocs de texte : la dernière carte seule sur sa rangée s'étire en format horizontal (ordinateur).
  // 23/11/2026 (testeur visuel : CLS de 2 à 4,6 au défilement) : la classe était retirée puis remise à chaque passage, ce qui
  // relançait l'observateur de la page en boucle. On ne touche plus à rien quand la bonne carte est déjà élargie.
  const completerAutres = () => qsa('main .fiches, main .cartes-texte').forEach((g) => {
    let cible = null, span = '';
    if (matchMedia('(min-width: 980px)').matches && getComputedStyle(g).display === 'grid') {
      const vis = [...g.children].filter((c) => !c.hidden && getComputedStyle(c).display !== 'none');
      const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length;
      const reste = vis.length % cols;
      if (cols >= 3 && vis.length > cols && reste) { cible = vis[vis.length - 1]; span = `span ${cols - reste + 1}`; }
    }
    g.querySelectorAll(':scope > .rangee-fin').forEach((c) => { if (c !== cible) { c.classList.remove('rangee-fin'); c.style.gridColumn = ''; } });
    if (cible && (!cible.classList.contains('rangee-fin') || cible.style.gridColumn !== span)) { cible.classList.add('rangee-fin'); cible.style.gridColumn = span; }
  });
  const completerRangees0 = () => qsa('main .grille').forEach((g) => {
    g.querySelectorAll('.carte.rangee-fin').forEach((c) => { c.classList.remove('rangee-fin', 'solo-large', 'solo-3'); c.style.gridColumn = ''; });
    if (g.closest('.jour-court') || g.closest('.mise-compacte .liste') || g.querySelector('.carte-suggestion') || !matchMedia('(min-width: 980px)').matches) return;
    const vis = [...g.children].filter((c) => c.classList.contains('carte') && !c.hidden && !c.classList.contains('plus-loin') && getComputedStyle(c).display !== 'none');
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length;
    const autres = [...g.children].filter((c) => !c.classList.contains('carte') && !c.hidden && getComputedStyle(c).display !== 'none').length;
    if (cols < 3 || !vis.length || autres) return;
    const reste = vis.length % cols; if (!reste) return;
    // Panel tour 14 (jeunes, ordinateur : une carte portrait à côté d'une grande carte horizontale laissait 2/3 de la largeur vides
    // sous celle-ci) : chaque carte de la dernière rangée incomplète passe en grand format horizontal sur toute la largeur.
    // Panel tour 18 (concurrents : « une carte pleine largeur par soirée, cartes géantes ») : seule une carte isolée passe en format
    // horizontal, sur 2 colonnes au plus ; deux cartes sur la dernière rangée gardent leur taille normale.
    if (reste === 1) for (const der of vis.slice(-reste)) { der.classList.add('rangee-fin', 'solo-large', 'solo-3'); der.style.gridColumn = `span ${Math.min(2, cols)}`; }
  });
  // Panel tour 23 (concurrents, autres : « trous noirs » de 100 à 470 px sous les cartes courtes, à côté des affiches, sur ordinateur) :
  // grille tassée en colonnes (« maçonnerie ») : rangées de 1 px, chaque carte couvre sa hauteur réelle + l'écart, et se place sous la
  // carte de sa colonne qui finit le plus tôt. L'ordre du document (lecteur d'écran, clavier) ne change pas ; aucune carte n'est
  // étirée (pas de crème vide). Une journée encore hors de l'écran (content-visibility) est tassée quand elle s'affiche.
  const tasser = (g) => {
    const items = [...g.children];
    // 10/12/2026 (contrôle GitHub, 1920 px : carte « Brodinski » écrasée à 2 px dans une grille « à 5 colonnes ») : la valeur calculée
    // de grid-template-columns compte aussi les colonnes implicites créées par un ancien plan ; une carte placée hors des colonnes
    // prévues se reproduisait donc à chaque passage. On compte les colonnes après avoir retiré les placements du plan précédent.
    // Les lignes aussi : des cartes gardant leur ligne sans colonne sont rangées par le navigateur dans des colonnes en plus.
    // Grille hors de l'écran : on n'y touche pas (elle garde son plan jusqu'au prochain passage, sinon cartes en vrac).
    const cachee = g.checkVisibility && !g.checkVisibility({ contentVisibilityAuto: true });
    const remettre = () => items.forEach((c) => { c.style.gridRowEnd = ''; c.style.gridRow = ''; if (c.dataset.plan) { c.style.gridColumn = ''; c.classList.remove('rangee-fin', 'solo-large', 'solo-3', 'plan-large'); delete c.dataset.plan; } const a = c.querySelector(':scope > .affiche'); if (a?.dataset.grandi) { a.style.removeProperty('min-height'); a.classList.remove('grandie'); delete a.dataset.grandi; } });
    if (g.dataset.tasse && !cachee) remettre();
    const cs = getComputedStyle(g), cols = cs.display === 'grid' ? cs.gridTemplateColumns.split(' ').length : 0;
    if (cols < 2 || g.closest('.jour-court') || g.closest('.mise-compacte .liste') || g.querySelector('.carte-suggestion')) {
      if (g.dataset.tasse) { g.style.gridAutoRows = ''; g.style.rowGap = ''; remettre(); delete g.dataset.tasse; }
      return;
    }
    if (!g.__ro && window.ResizeObserver) { let f = 0; g.__ro = new ResizeObserver(() => { cancelAnimationFrame(f); f = requestAnimationFrame(() => tasser(g)); }); items.forEach((c) => g.__ro.observe(c)); }
    // pas encore affichée : tassée quand ses cartes prennent leur taille
    if (cachee) return;
    if (!g.dataset.tasse) g.dataset.ecart = parseFloat(cs.rowGap) || 0;
    const ecart = +g.dataset.ecart || 0;
    // Remise à plat puis nouveau plan, dans la même image (la taille finale ne bouge pas si rien n'a changé : pas de boucle).
    remettre();
    g.dataset.tasse = '1'; g.style.gridAutoRows = '1px'; g.style.rowGap = '0px';
    items.forEach((c) => { c.classList.remove('rangee-fin', 'solo-large', 'solo-3'); if (c.classList.contains('carte')) c.style.gridColumn = ''; c.style.alignSelf = 'start'; });
    const vis = items.filter((c) => !c.hidden && c.offsetParent);
    // Panel tour 24 : hauteurs naturelles, hauteur en grand format (une seule carte, toute la largeur, en bas) et agrandissement
    // possible de la zone d'affiche (35 % au plus, 220 px au plus) ; puis planGrille choisit la répartition sans trou.
    // L'agrandissement réellement possible est mesuré (certaines affiches, paysage ou billet, ont une hauteur imposée).
    const mes = vis.map((c) => { const a = c.querySelector(':scope > .affiche'), h = c.offsetHeight; if (!a) return { h, hLarge: 0, cap: 0 };
      // Affiche portrait : 35 % (220 px au plus) ; affiche paysage, centrée sur sa teinte : 100 % (260 px) ; billet typographique : 100 % (200 px).
      const sans = a.classList.contains('sans'), pays = a.classList.contains('paysage'), ha = a.offsetHeight;
      const voulu = Math.min(sans ? 200 : pays ? 260 : 220, Math.round(ha * (sans || pays ? 1 : 0.35)));
      a.style.setProperty('min-height', `${ha + voulu}px`, 'important'); const cap = Math.max(0, Math.min(voulu, c.offsetHeight - h)); a.style.removeProperty('min-height');
      return { h, hLarge: 0, cap }; });
    const larges = vis.length > cols;
    if (larges && cols >= 2 && vis.length <= 9) vis.forEach((c, i) => { if (i < cols || !c.classList.contains('carte')) return; mes[i].hLarge = {};
      for (let k = 2; k <= cols; k++) { c.classList.add('rangee-fin', 'solo-large'); c.classList.toggle('solo-3', k >= 3); c.style.gridColumn = `span ${k}`; mes[i].hLarge[k] = c.offsetHeight; }
      c.classList.remove('rangee-fin', 'solo-large', 'solo-3'); c.style.gridColumn = ''; });
    const plan = planGrille(mes, cols, ecart);
    vis.forEach((c, i) => {
      const large = i === plan.large;
      c.dataset.plan = '1';
      if (large) { c.classList.add('rangee-fin', 'solo-large', 'plan-large'); c.classList.toggle('solo-3', plan.largeSur >= 3); c.style.gridColumn = `${plan.largeDe + 1} / span ${plan.largeSur}`; } else c.style.gridColumn = String(plan.col[i] + 1);
      const a = c.querySelector(':scope > .affiche'); if (plan.grandir[i] > 0 && a) { a.style.setProperty('min-height', `${a.offsetHeight + plan.grandir[i]}px`, 'important'); a.classList.add('grandie'); a.dataset.grandi = '1'; }
    });
    // Positions finales d'après les hauteurs réelles (après agrandissement), colonne par colonne, dans l'ordre du plan.
    const bas = Array(cols).fill(0), nb = Array(cols).fill(0);
    const ordre = vis.map((c, i) => i).filter((i) => i !== plan.large).sort((a, b) => plan.top[a] - plan.top[b]);
    const der = [], deb = [];
    for (const i of ordre) { const c = vis[i], k = plan.col[i], t = bas[k] + (nb[k] ? ecart : 0), h = Math.max(1, Math.ceil(c.offsetHeight)); c.style.gridRow = `${t + 1} / span ${h}`; bas[k] = t + h; nb[k]++; der[k] = i; deb[i] = t; }
    // 10/12/2026 (contrôle du soir : une soirée sans affiche à côté de deux affiches, 450 px de vide dessous) : sans carte en
    // pleine largeur, la dernière carte d'une colonne plus courte descend jusqu'au bas des autres (fond de carte, pas de trou).
    if (plan.large < 0) { const f = Math.max(...bas); der.forEach((i, k) => { if (f - bas[k] > 7) Object.assign(vis[i].style, { gridRow: `${deb[i] + 1} / span ${f - deb[i]}`, alignSelf: 'stretch' }); }); }
    if (plan.large >= 0) { const c = vis[plan.large], t = Math.max(...bas.slice(plan.largeDe, plan.largeDe + plan.largeSur)) + ecart; c.style.gridRow = `${t + 1} / span ${Math.max(1, Math.ceil(c.offsetHeight))}`; }
    g.dataset.trou = String(Math.round(plan.trou));
  };
  // E-03 (terrain 24/12) : grilles de lieux des annuaires aussi (pas les listes regroupées).
  const GR = 'main .grille,main .fiches[data-max]:not([data-grouper])';
  const completerRangees = () => { completerRangees0(); qsa(GR).forEach(tasser); };
  qsa('main .jour, main .bloc-large, main .bloc-large>.grille').forEach((x) => x.addEventListener('contentvisibilityautostatechange', (e) => { if (e.skipped) return; requestAnimationFrame(() => { x.querySelectorAll(GR).forEach(tasser); if (x.matches(GR)) tasser(x); }); }));
  addEventListener('resize', () => { clearTimeout(jourCourts.t); jourCourts.t = setTimeout(() => { jourCourts(); completerRangees(); completerAutres(); }, 150); }, PAS);
  const toast = (m) => { const t = qs('.toast'); if (!t || !m) return; t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2600); };

  // Menu : la rubrique ouverte est centrée dans la barre (on sait où l'on est, même au fond du menu).
  { const n = qs('.nav'), a = n?.querySelector('[aria-current]');
    if (n && a && n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }

  // Menu « Villes ▾ » : se ferme en cliquant ailleurs ou avec Échap.
  // Hauteur réelle de la barre d'onglets (zone de sécurité de l'iPhone comprise) : la barre « Billets » s'y colle.
  const ong = qs('.onglets');
  const hOng = () => { if (ong && ong.offsetHeight) DE.style.setProperty('--h-onglets', `${ong.offsetHeight}px`); };
  hOng(); addEventListener('resize', hOng, PAS);
  // 23/11/2026 (testeur visuel) : le menu des langues restait ouvert après Échap ou un clic ailleurs : même règle que les autres menus.
  qsa('.nav-groupe, details.langues').forEach((d) => {
    d.addEventListener('toggle', () => {
      if (!d.open) return;
      qsa('.nav-groupe[open]').forEach((x) => { if (x !== d) x.open = false; });
      // Filet de sécurité : si la liste dépasse de l'écran (fenêtre étroite, langue aux mots longs), on la recale.
      const p = d.querySelector(':scope>div'); if (!p) return;
      p.style.translate = '';
      const r = p.getBoundingClientRect(), W = DE.clientWidth;
      const dx = r.right > W - 12 ? W - 12 - r.right : r.left < 12 ? 12 - r.left : 0;
      if (dx) p.style.translate = `${Math.round(dx)}px 0`;
    });
    document.addEventListener('click', (e) => { if (d.open && !d.contains(e.target)) d.open = false; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); } });
  });
  // 09/12/2026 (contrôle terrain) : changer de langue gardait la page mais perdait la recherche (?q=) : au clic, le lien de
  // la langue reprend les paramètres et l'ancre de l'adresse, comme le bandeau « page dans ta langue ».
  const garderParams = (e) => { const a = e.target.closest?.('details.langues a[hreflang], .langues-pied a[hreflang]'); if (!a || (!location.search && !location.hash)) return; try { const u = new URL(a.href, location.href); u.search = location.search; u.hash = location.hash === '#carte' ? '#agenda' : location.hash; a.href = u.href; } catch {} };
  document.addEventListener('click', garderParams, true); document.addEventListener('auxclick', garderParams, true);

  // Lieux : ouvert / fermé ce soir, à l'heure de Paris (la nuit continue jusqu'à 6 h). Une soirée prévue au lieu ce soir
  // prime : le lieu est forcément ouvert. Sans horaires vérifiés : « Horaires non confirmés » (jamais deviné).
  const lieux = [...qsa('.fiche-lieu')];
  if (lieux.length) {
    const { jour, min, mmjj } = instantParis(maintenant);
    // Heures dans le format de la langue (23/11/2026 : « 23h » affiché aussi en anglais) : heureLangue.
    const LG = langueCourte();
    for (const el of lieux) {
      const st = el.querySelector('.lieu-statut'); if (!st) continue;
      const soir = (() => { try { return JSON.parse(el.dataset.soirs || '[]').find((x) => x[0] === auj); } catch { return null; } })();
      // [] = saison seule, sans horaires
      const plages = (() => { try { const v = JSON.parse(el.dataset.horaires || 'null'); return v && v.length ? v : null; } catch { return null; } })();
      // Saison (23/11/2026) : hors de la période publiée, « Fermé hors saison » ; saisonnier sans dates publiées : rien n'est
      // annoncé hors de l'été (mai à septembre), jamais « ouvre ce soir » deviné.
      const saison = lireSaison(el.dataset.saison);
      const r = statutLieu({ plages, saison, soir }, { jour, min, mmjj });
      // panel tour 25 : heure de fermeture comme dans la recherche
      let cls = r.cls, txt = texteStatutAvecFin(r, T, LG);
      const dansSaison = dansSaisonDe(saison, mmjj) !== false;
      if (!pastilleNuit(el.classList.contains('fiche-tard'), cls, min)) { txt = ''; cls = ''; }
      // Sans horaires vérifiés : aucune étiquette (jamais « horaires non confirmés », jamais deviné).
      if (!txt) { st.hidden = true; el.dataset.statut = 'inconnu'; }
      else {
        if (el.dataset.saison && plages && dansSaison) txt += ` · ${T.saison}`;
        // terrain 12/12 : « ouverture non garantie » rangé avec les horaires non confirmés, pas avec les fermés
        st.textContent = txt; st.className = `lieu-statut ${cls}`; st.hidden = false; el.dataset.statut = r.cle === 'horsSaisonFlou' ? 'inconnu' : cls;
        if (cls == 'ouvert' && r.fin >= 720 && r.fin < 1200 && el.closest('.lieux-ce-soir')) el.dataset.statut = 'ferme'; // CL-03 : ferme de 12 à 20 h
      }
    }
    // Compteur « ouverts / total » de la ville choisie (ou de partout).
    function majCompte(g) {
      const l = [...g.querySelectorAll('.fiche-lieu'), ...(g.__fermes || [])].filter(VT);
      const o = qs(`[data-compte-ouverts="${g.id}"]`), tt = qs(`[data-compte-total="${g.id}"]`);
      if (o) o.textContent = String(l.filter(OUV).length);
      // « 1 ouvert sur 10 »
      { const n = l.filter(OUV).length, sp = o?.parentElement?.querySelector('[data-accord-ouverts]'); if (sp) { sp.dataset.plur ||= sp.textContent; sp.textContent = n <= 1 && sp.dataset.un ? sp.dataset.un : sp.dataset.plur; } }
      if (tt) tt.textContent = String(l.filter((x) => x.dataset.statut != 'inconnu').length); // terrain 19/12 (D-12) : « sur N aux horaires publiés »
      // contrôle terrain 09/12 : jamais « 0 ouvert sur 0 »
      { const c = (o || tt)?.closest('.compte-ce-soir'); if (c) c.hidden = !l.length; }
      // Bouton « Voir les lieux fermés » : le nombre suit la ville et le type choisis ; caché s'il n'y en a aucun.
      const bt = g.parentElement?.querySelector('.voir-fermes');
      if (bt && g.__fermesTous && !g.__fermes) { const n = g.__fermesTous.filter(VT).length; const sp = bt.querySelector('span'); if (sp) sp.textContent = n; bt.hidden = !n; }
    }
    window.__majCompte = majCompte;
    // Page « Ce soir » : les lieux ouverts d'abord, puis ceux qui ouvrent, puis les inconnus ; les fermés repliés.
    const rang = { ouvert: 0, soiree: 1, bientot: 2, inconnu: 3, ferme: 4 };
    qsa('.lieux-ce-soir').forEach((g) => {
      const l = [...g.querySelectorAll('.fiche-lieu')].sort((a, b) => rang[a.dataset.statut] - rang[b.dataset.statut]);
      l.forEach((x) => g.append(x));
      // 23/11/2026 (directeur : « on n'arrive pas à différencier ce qui est ouvert de ce qui est fermé ») : la liste ne garde
      // que les lieux ouverts ou qui ouvrent ce soir ; horaires non confirmés et fermés sont repliés dans deux groupes titrés.
      const fermes = l.filter((x) => x.dataset.statut === 'ferme' || x.dataset.statut === 'inconnu');
      g.__fermesTous = fermes;
      majCompte(g);
      if (fermes.length && g.dataset.replier) { fermes.forEach((x) => { x.hidden = true; }); const b = g.parentElement.querySelector('.voir-fermes'); if (b) { b.hidden = false; b.querySelector('span').textContent = fermes.length; b.addEventListener('click', () => {
        // Les lieux fermés dans une section à part, juste ici (pas noyés à la fin de la liste des ouverts).
        const ville = qs('.filtre-villes [aria-pressed="true"]')?.dataset.ville;
        const sec = mk('div'); sec.className = 'lieux-fermes';
        const groupes = [['inconnu', T.nonConfirmes || 'Horaires non confirmés'], ['ferme', (min < 1200 ? T.fermesCeSoir : T.fermesMaint) || 'Fermés ce soir']].map(([st, titre]) => {
          const membres = fermes.filter((x) => x.dataset.statut === st);
          const h = mk('h3'); const grille = mk('div'); grille.className = 'fiches'; grille.dataset.grouper = '1';
          membres.forEach((x) => { x.hidden = false; x.classList.remove('en-trop'); grille.append(x); });
          sec.append(h, grille); return { h, grille, membres, titre };
        });
        b.replaceWith(sec); g.__fermes = fermes;
        const majH = () => { let total = 0; for (const x of groupes) { const n = x.membres.filter(VT).length; total += n; x.h.textContent = `${x.titre} · ${n}`; x.h.hidden = x.grille.hidden = !n; } sec.hidden = !total; };
        majH(); qsa('.filtre-villes, .filtre-types').forEach((f) => f.addEventListener('click', () => setTimeout(majH, 0)));
        majCompte(g); replier(g); groupes.forEach((x) => window.__regrouper?.(x.grille));
        sec.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
      }); } }
    });
    // D-07 : rubrique toute fermée cachée
    qsa('section[data-rubrique] > .lieux-tard').forEach((g) => { if (!g.querySelector('.fiche-lieu:not([data-statut=ferme])')) g.parentElement.style.display = 'none'; });
  }

  // Annuaires de lieux : les N premiers lieux visibles, puis « Voir les N autres » (recalculé quand on change de ville).
  // Bouton « Voir les N autres lieux » sous une liste repliée (créé au besoin).
  const boutonAutres = (g, reste) => {
    let b = g.nextElementSibling?.classList.contains('voir-autres') ? g.nextElementSibling : null;
    if (reste > 0 && !g.dataset.deplie) {
      if (!b) { b = mk('button'); b.type = 'button'; b.className = 'bouton contour voir-autres'; b.addEventListener('click', () => { g.dataset.deplie = '1'; g.querySelectorAll('.en-trop').forEach((x) => x.classList.remove('en-trop')); b.hidden = true; if (g.dataset.grouper) window.__regrouper?.(g); }); g.after(b); }
      // panel tour 24 : singulier / pluriel
      b.textContent = texteAutresLieux(langueCourte(), reste); b.hidden = false;
    } else { if (b) b.hidden = true; if (g.dataset.deplie) g.querySelectorAll('.en-trop').forEach((x) => x.classList.remove('en-trop')); }
  };
  const replier = (g) => {
    const max = +g.dataset.max; if (!max) return;
    // Panel tour 20 : une liste regroupée par ville (/ce-soir/) est repliée par regrouper, dans l'ordre affiché (villes, ouverts d'abord).
    if (g.dataset.grouper && window.__regrouper) { window.__regrouper(g); return; }
    const vis = [...g.children].filter((x) => !x.hidden && VT(x));
    [...g.children].forEach((x) => x.classList.remove('en-trop'));
    vis.slice(max).forEach((x) => x.classList.add('en-trop'));
    boutonAutres(g, vis.length - max);
  };
  qsa('.fiches[data-max]').forEach(replier);
  // Panel tour 22 : /clubs-bars/ replie les villes au-delà des 24 premiers lieux dans <details class="villes-suite"> (contenu gardé
  // dans le HTML). Un lien vers une ville repliée (#v-ville : puces, liens d'autres pages) ou un filtre de type ouvre le bloc sur place.
  const ouvrirVille = (id) => { const el = id ? document.getElementById(id) : null, d = el?.closest('details.villes-suite'); if (d && !d.open) { d.open = true; el.scrollIntoView(); } };
  if (qs('details.villes-suite')) {
    ouvrirVille(decodeURIComponent(location.hash.slice(1)));
    addEventListener('hashchange', () => ouvrirVille(decodeURIComponent(location.hash.slice(1))));
    document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#v-"]'); if (a) ouvrirVille(decodeURIComponent(a.getAttribute('href').slice(1))); });
    qsa('.filtre-types').forEach((f) => f.addEventListener('click', (e) => { if (e.target.closest('[data-type-lieu]')?.dataset.typeLieu) qsa('details.villes-suite').forEach((d) => { d.open = true; }); }));
  }

  // Pages des lieux et suggestions : une soirée déjà passée disparaît (la page n'est régénérée qu'une fois par jour).
  qsa('.lieu-bloc .carte, .similaires .carte').forEach((c) => { if (c.dataset.jour && (c.dataset.jour < auj || maintenant > finC(c))) c.hidden = true; });
  // Page « Ce soir » : seulement les soirées de ce soir pas encore finies ; filtre des lieux par ville.
  // Prochaine soirée annoncée (pas encore finie), pour l'encadré « pas de soirée ce soir ».
  // Panel tour 21 : même ordre que la liste (jour, affiche d'abord, heure), plus le tri par heure seule.
  const prochaineSoiree = (liste) => { const c = ordreSuite(liste.filter((k) => k.dataset.jour >= auj && maintenant < finC(k)), debut)[0]; const a = c?.querySelector('h3 a');
    return a ? { nom: a.textContent.trim(), url: a.getAttribute('href'), quand: [c.querySelector('.quand-long')?.textContent.trim(), c.querySelector('.ville-tag')?.textContent.trim()].filter(Boolean).join(' · ') } : null; };
  const listeSoir = qs('.ce-soir-liste');
  if (listeSoir) {
    const restantes = [...listeSoir.querySelectorAll('.carte')].filter((c) => { const ok = c.dataset.jour === auj && maintenant < finC(c); c.hidden = !ok; return ok; });
    // Panel tour 27 : une soirée qui commence entre minuit et 6 h (La Spicy, jeudi 0 h) fait partie de ce soir, comme dans la recherche.
    for (const c of qsa('#sugg-source .carte')) if (c.dataset.jour === jPlus(1) && deCeSoir(c) && maintenant < finC(c) && !listeSoir.querySelector(`.carte[data-id="${CSS.escape(c.dataset.id || '')}"]`)) { const k = c.cloneNode(true); k.hidden = false; listeSoir.append(k); restantes.push(k); }
    // jamais « · 0 soirées » (panel tour 2)
    const n = qs('[data-compte-soir]'); if (n) n.textContent = restantes.length ? `· ${nb(restantes.length)}` : '';
    if (!restantes.length) {
      // Panel critique du 08/12/2026 : « rien ce soir » ne suffit pas. On compte les boîtes et bars ouverts ou qui ouvrent ce
      // soir (statuts calculés plus haut à partir des horaires vérifiés), et on montre la prochaine soirée annoncée.
      const vide = qs('[data-aucune-soiree]');
      const ouverts = [...qsa('#lieux-ce-soir .fiche-lieu')].filter(OUV).length;
      const p = mk('div'); p.className = 'pas-ce-soir'; p.setAttribute('role', 'status');
      // Panel tour 9 (09/12/2026) : un soir sans soirée, la page commençait par « No party listed tonight ». Les prochaines
      // soirées annoncées (demain, ce week-end) viennent tout de suite en tête de la rubrique, le message honnête ensuite.
      const suite = ordreSuite([...document.querySelectorAll('#sugg-source .carte')].filter((c) => c.dataset.jour > auj && maintenant < finC(c)), debut).slice(0, 4);
      // Panel tour 15 : « Prochaine soirée » n'est plus répétée sous la liste des prochaines soirées qui l'affiche déjà.
      const h = suite.length ? Object.assign(mk('h3'), { className: 'pcs-suite', textContent: titreSuite(langueCourte(), maintenant, suite[0].dataset.jour) }) : null;
      p.__args = { ouverts, lienLieux: '#lieux-ouverts', prochaine: prochaineUtile(prochaineSoiree([...document.querySelectorAll('#sugg-source .carte')]), suite[0]?.querySelector('h3 a')?.getAttribute('href') || ''), dejaDit: h?.textContent === (PROCHAINES_SOIREES[langueCourte()] || PROCHAINES_SOIREES.fr) };
      p.innerHTML = htmlPasCeSoir(langueCourte(), p.__args, echap);
      if (h) {
        const g = Object.assign(mk('div'), { className: 'grille pcs-suite-liste compacte' });
        for (const c of suite) { const k = c.cloneNode(true); k.hidden = false; g.append(k); }
        // Panel tour 16 : un seul message, en haut : le titre, puis les lieux ouverts, puis les prochaines soirées.
        vide?.remove(); listeSoir.before(h, g); g.before(p); p.classList.add('pcs-sous-titre'); h.dataset.titre = h.textContent;
      } else if (vide) vide.replaceWith(p); else listeSoir.after(p);
    }
    // peu de soirées ce soir : panneau « week-end » à côté
    else suggerer(listeSoir, restantes.length);
  }
  // Listes de lieux regroupées par ville (titre « Nice · 6 ouverts »), les ouverts d'abord, les fermés grisés à la fin
  // (13/11/2026, directeur : « une liste non triée, on s'y perd, on dirait un Excel »).
  const RANG = { ouvert: 0, soiree: 0, bientot: 1, inconnu: 2, ferme: 3 };
  const visible = (x) => !x.hidden && !['hors-ville', 'hors-type', 'hors-heure', 'en-trop'].some((c) => x.classList.contains(c));
  function regrouper(g) {
    g.querySelectorAll(':scope > .groupe-ville').forEach((h) => h.remove());
    const items = [...g.querySelectorAll(':scope > .fiche-lieu')], max = +g.dataset.max || 0;
    // panel tour 20 : repli recalculé plus bas, dans l'ordre affiché
    if (max) items.forEach((x) => x.classList.remove('en-trop'));
    // visible, repli compris
    const vu = (y) => !y.hidden && !['hors-ville', 'hors-type', 'hors-heure'].some((c) => y.classList.contains(c));
    // « Près de moi » : liste triée par distance, sans titres de ville
    if (g.dataset.pres) { if (max) { const vus = items.filter(vu); if (!g.dataset.deplie) vus.slice(max).forEach((x) => x.classList.add('en-trop')); boutonAutres(g, vus.length - max); } return; }
    const nb = {}; items.filter(visible).forEach((x) => { const v = x.dataset.villeNom || ''; nb[v] = (nb[v] || 0) + 1; });
    const PRIO = ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Juan-les-Pins', 'Toulon', 'Saint-Tropez', 'Menton'];
    const ouv = {}; items.filter(visible).forEach((x) => { if (OUV(x)) ouv[x.dataset.villeNom || ''] = (ouv[x.dataset.villeNom || ''] || 0) + 1; });
    const ordre = Object.keys(nb).sort((a, b) => ((PRIO.indexOf(a) + 1 || 99) - (PRIO.indexOf(b) + 1 || 99)) || (ouv[b] || 0) - (ouv[a] || 0) || nb[b] - nb[a]);
    const pos = (x) => { const k = ordre.indexOf(x.dataset.villeNom || ''); return k < 0 ? 999 : k; };
    const tardG = g.classList.contains('lieux-tard');
    // Panel tour 15 (curieux : à 5 h, « Fermé » passait avant les adresses ouvertes) : dans chaque ville, les ouverts d'abord,
    // puis, à statut égal, ceux qui ferment le plus tard.
    items.sort((a, b) => pos(a) - pos(b) || (RANG[a.dataset.statut] ?? 2) - (RANG[b.dataset.statut] ?? 2) || (tardG ? fermeTard(b) - fermeTard(a) : 0));
    if (max) { const vus = items.filter(visible); if (!g.dataset.deplie) vus.slice(max).forEach((x) => x.classList.add('en-trop')); boutonAutres(g, vus.length - max); }
    let cur = null;
    for (const x of items) {
      const v = x.dataset.villeNom || '';
      if (visible(x) && v !== cur && ordre.length > 1) {
        const ouverts = items.filter((y) => vu(y) && (y.dataset.villeNom || '') === v && OUV(y)).length;
        const h = mk('h3'); h.className = 'groupe-ville';
        const tous = items.filter((y) => vu(y) && (y.dataset.villeNom || '') === v), fermes = tous.filter((y) => y.dataset.statut === 'ferme').length;
        const sansStatut = !items.some((y) => y.dataset.statut), L = langueCourte();
        h.innerHTML = `<span>${echap(v) || ({ fr: 'Autres lieux', en: 'Other places', it: 'Altri locali', es: 'Otros lugares', zh: '其他地点', ar: 'أماكن أخرى' })[L] || 'Autres lieux'}</span><small${ouverts || sansStatut || fermes < tous.length ? '' : ' class="gris"'}>${sansStatut ? motVille('adresses', tous.length, L) : ouverts ? motVille('ouverts', ouverts, L) : fermes === tous.length ? motVille(instantParis(maintenant).min < 1200 ? 'fermes' : 'fermesM', 0, L) : motVille('adresses', tous.length, L)}</small>`;
        g.append(h); cur = v;
      }
      g.append(x);
    }
    replierVilles(g, items, vu);
  }
  // Panel tour 24 (curieux : /manger-tard/ fait 23 900 px sur téléphone, 39 adresses à la suite) : dans une liste regroupée par ville
  // (data-par-ville), chaque ville montre ses premières adresses (ouvertes d'abord), puis « Voir les N autres adresses · Ville » ;
  // au-delà des premières villes (data-villes), un seul bouton « Voir les N autres villes (M adresses) », comme /clubs-bars/.
  // Rien n'est retiré : un appui déplie ; choisir une ville ou « Près de moi » montre tout.
  const VOIR_VILLE = { fr: (n, v) => `Voir ${n > 1 ? `les ${n} autres adresses` : "l'autre adresse"} · ${v}`, en: (n, v) => `See ${n > 1 ? `the ${n} other places` : 'the other place'} · ${v}`, it: (n, v) => `Vedi ${n > 1 ? `gli altri ${n} indirizzi` : "l'altro indirizzo"} · ${v}`, es: (n, v) => `Ver ${n > 1 ? `las otras ${n} direcciones` : 'la otra dirección'} · ${v}`, zh: (n, v) => `查看${v}的其他 ${n} 个地址`, ar: (n, v) => `عرض ${n} عناوين أخرى · ${v}` };
  const VOIR_VILLES = { fr: (v, n) => `Voir les ${v} autres villes (${n} adresses)`, en: (v, n) => `See the ${v} other towns (${n} places)`, it: (v, n) => `Vedi le altre ${v} città (${n} indirizzi)`, es: (v, n) => `Ver las otras ${v} ciudades (${n} direcciones)`, zh: (v, n) => `查看其他 ${v} 个城市（${n} 个地址）`, ar: (v, n) => `عرض المدن الـ${v} الأخرى (${n} عنوانًا)` };
  function replierVilles(g, items, vu) {
    const max = +g.dataset.parVille || 0; if (!max) return;
    g.querySelectorAll(':scope > .voir-ville').forEach((b) => b.remove());
    const montrer = (x) => { if (x.dataset.trop) { x.style.display = ''; delete x.dataset.trop; } };
    items.forEach(montrer); g.querySelectorAll(':scope > .groupe-ville').forEach((h) => { h.style.display = ''; });
    const villeChoisie = qs('.filtre-villes .puce.actif')?.dataset.ville;
    if (villeChoisie || g.dataset.pres) return;
    const ouvertes = (g.__villesOuvertes ||= new Set()), L = langueCourte(), parV = new Map();
    for (const x of items) if (vu(x)) { const v = x.dataset.villeNom || ''; if (!parV.has(v)) parV.set(v, []); parV.get(v).push(x); }
    const cacher = (x) => { x.dataset.trop = '1'; x.style.display = 'none'; };
    const nbV = +g.dataset.villes || 0, villes = [...parV.keys()], suite = nbV && !g.__toutesVilles && villes.length > nbV + 1 ? villes.slice(nbV) : [];
    for (const [v, l] of parV) {
      if (suite.includes(v)) continue;
      // jamais un bouton pour une seule adresse cachée
      if (l.length <= max + 1 || ouvertes.has(v)) continue;
      const trop = l.slice(max); trop.forEach(cacher);
      const b = mk('button'); b.type = 'button'; b.className = 'bouton contour voir-ville';
      b.textContent = tx(VOIR_VILLE, L)(trop.length, v || '');
      b.addEventListener('click', () => { ouvertes.add(v); trop.forEach(montrer); b.remove(); const h3 = trop[0]?.querySelector('h3'); if (h3) { h3.setAttribute('tabindex', '-1'); h3.focus(PSC); } });
      l[max - 1].after(b);
    }
    if (suite.length) {
      const caches = suite.flatMap((v) => parV.get(v)); caches.forEach(cacher);
      const titres = [...g.querySelectorAll(':scope > .groupe-ville')].filter((h) => caches.includes(h.nextElementSibling)); titres.forEach((h) => { h.style.display = 'none'; });
      const b = mk('button'); b.type = 'button'; b.className = 'bouton contour voir-ville voir-villes';
      b.textContent = tx(VOIR_VILLES, L)(suite.length, caches.length);
      b.addEventListener('click', () => { g.__toutesVilles = true; window.__regrouper?.(g); });
      (titres[0] || caches[0]).before(b);
    }
  }
  window.__regrouper = regrouper;
  // Localisation (08/12/2026, directeur sur iPhone : « ça ne me demande même pas l'autorisation ») : quand le téléphone a déjà
  // bloqué la position pour le site, aucune fenêtre ne s'affiche. On dit pourquoi et comment débloquer, selon l'erreur.
  const erreurGeo = (e) => { const L = langueCourte(), fr = L === 'fr', ios = /iPhone|iPad|iPod/.test(navigator.userAgent), insta = /Instagram|FBAN|FBAV/.test(navigator.userAgent);
    if (e && e.code === 1) return insta ? (fr ? 'Instagram bloque la localisation : ouvre teufyparty.com dans Safari (••• puis « Ouvrir dans le navigateur »), ou choisis ta ville.' : 'Instagram blocks location: open teufyparty.com in your browser, or pick your city.')
      : ios ? (fr ? 'Ton iPhone bloque la localisation pour ce site : touche « aA » dans la barre d\'adresse, Réglages du site web, Localisation : Demander. Sinon : Réglages, Confidentialité, Service de localisation, Sites Safari. Ou choisis ta ville.' : 'Your iPhone blocks location for this site: tap “aA” in the address bar, Website Settings, Location: Ask. Or pick your city.')
      : (fr ? 'Localisation bloquée pour ce site : autorise-la dans les réglages du navigateur (cadenas à gauche de l\'adresse), ou choisis ta ville.' : 'Location blocked for this site: allow it in your browser settings (padlock next to the address), or pick your city.');
    return fr ? 'Position introuvable pour l\'instant (réseau ou GPS) : réessaie dehors, ou choisis ta ville.' : 'Location unavailable right now: try again, or pick your city.'; };
  // le temps de lire la marche à suivre
  const toastLong = (m) => { toast(m); clearTimeout(toast.t); toast.t = setTimeout(() => { const t = qs('.toast'); if (t) t.hidden = true; }, 9000); };
  // « Près de moi » (13/11, directeur : « des gens ne veulent que ce qui est autour d'eux ») : sur Ce soir, Manger tard
  // et After, un tap trie TOUT par distance (soirées, boîtes, bars, restos, snacks) et affiche « à 350 m ».
  {
    let moi = null;
    const posMoi = () => new Promise((ok) => {
      if (moi) { ok(true); return; }
      if (!navigator.geolocation) { toast(T.geoImpossible || 'Localisation impossible'); ok(false); return; }
      if (T.geoAttente) toast(T.geoAttente);
      navigator.geolocation.getCurrentPosition((p) => { moi = [p.coords.latitude, p.coords.longitude]; ok(true); }, (e) => { toastLong(erreurGeo(e)); ok(false); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
    });
    const metres = (a, b) => Math.round(Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * Math.cos(a[0] * Math.PI / 180)));
    const txt = (m) => (m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${kmLangue(m / 1000)} km`);
    const quitter = () => {
      if (!qs('[data-pres].actif') && !qs('[data-pres-liste]')) return;
      qsa('[data-pres].actif').forEach((b) => b.classList.remove('actif'));
      qsa('.dist-moi').forEach((x) => x.remove());
      qsa('[data-pres-liste]').forEach((g) => { delete g.dataset.pres; delete g.dataset.presListe; });
      qsa('[data-grouper]').forEach((g) => window.__regrouper?.(g));
    };
    document.addEventListener('click', async (e) => {
      if (e.target.closest('[data-jc-ville], .filtre-villes [data-ville]')) { setTimeout(quitter, 0); return; }
      const b = e.target.closest('[data-pres]'); if (!b) return;
      if (b.classList.contains('actif')) return;
      if (!(await posMoi())) return;
      // 23/11/2026 (testeur pratique) : avec une ville choisie, « Près de moi » montrait tous les lieux mais le compteur restait
      // sur la ville. On repasse d'abord sur « Partout » (compteurs et rubriques à jour), puis on trie par distance.
      const tout = qs('.jc-villes [data-jc-ville=""]:not(.actif)') || qs('.filtre-villes [data-ville=""]:not(.actif)');
      if (tout) { tout.click(); await new Promise((r) => setTimeout(r, 40)); }
      choisirPuce(b.parentElement.querySelectorAll('.puce'), b);
      qsa('.hors-ville').forEach((x) => x.classList.remove('hors-ville'));
      qsa('.vide-ville').forEach((x) => x.classList.remove('vide-ville'));
      const listes = new Set();
      qsa('[data-lat][data-lng]').forEach((el) => {
        el.querySelector('.dist-moi')?.remove();
        if (!el.dataset.lat) { delete el.dataset.dist; return; }
        const d = metres(moi, [+el.dataset.lat, +el.dataset.lng]); el.dataset.dist = d;
        // terrain 12/12 (Allianz Riviera « à 234 m ») : position approximative (centre de la ville) : la ville seule (« à Nice »)
        const va = el.dataset.approx && el.querySelector('.ville-tag')?.textContent.trim(), L2 = langueCourte();
        if (el.dataset.approx && !va) { delete el.dataset.dist; listes.add(el.parentElement); return; }
        const s = mk('span'); s.className = 'dist-moi'; s.textContent = `${(va ? { en: 'in', es: 'en', zh: '在', ar: 'في' } : { en: '', es: 'a', zh: '距离', ar: 'على بعد' })[L2] ?? (L2 === 'it' ? 'a' : 'à')} ${va || txt(d)}`.trim();
        (el.querySelector('.fiche-corps, .corps, .meta') || el).prepend(s);
        if (el.parentElement) listes.add(el.parentElement);
      });
      listes.forEach((g) => {
        g.dataset.pres = '1'; g.dataset.presListe = '1';
        g.querySelectorAll(':scope > .groupe-ville').forEach((h) => h.remove());
        [...g.children].filter((x) => x.dataset).sort((a, c) => (+(a.dataset.dist ?? 1e9)) - (+(c.dataset.dist ?? 1e9))).forEach((x) => g.append(x));
        // terrain 12/12 (Cannes : Le Kosma à 25,6 km visible, Charly's Bar à 200 m caché) : repli recalculé APRÈS le tri
        if (+g.dataset.max) replier(g);
        // 28/11/2026 (contrôle terrain) : les lieux sans position connue sont en fin de liste, avec un titre qui le dit.
        const sansPos = [...g.children].find((x) => x.dataset && x.dataset.dist == null && !x.classList.contains('groupe-ville'));
        if (sansPos) { const h = mk('h3'); h.className = 'groupe-ville'; h.textContent = ({ fr: 'Position non connue : distance inconnue', en: 'Location unknown: distance not available', it: 'Posizione sconosciuta: distanza non disponibile', es: 'Ubicación desconocida: distancia no disponible', zh: '位置未知：无法计算距离', ar: 'الموقع غير معروف: المسافة غير متاحة' })[langueCourte()] || 'Position non connue'; g.insertBefore(h, sansPos); }
      });
      const n = qs('[data-compte-soir]'); if (n) n.textContent = '';
      majCS();
      toast(document.documentElement.lang === 'fr' ? 'Trié du plus proche au plus loin' : 'Sorted by distance');
    });
  }

  // Panel tour 21 (concurrents : /after/, « Ouverts après 5 h » montrait High Club « Fermé ce soir » sous « Nice · 1 ouvert ») : cette
  // rubrique ne garde que les lieux qui ne sont pas fermés ce soir (statut calculé plus haut) ; plus aucun : la rubrique se cache.
  masquerFermes(document);
  setTimeout(() => document.querySelectorAll('[data-grouper]').forEach(regrouper), 0);

  // « Je cherche » (page Ce soir) : une rubrique (soirées, boîtes, bars, restos, manger après, afters) et une ville,
  // appliquées à toute la page. Le choix est retenu pour la prochaine visite.
  function lieuxCS() { const g = document.getElementById('lieux-ce-soir'); return g ? [...g.querySelectorAll('.fiche-lieu'), ...(g.__fermes || [])] : []; }
  function majCS() { const g = document.getElementById('lieux-ce-soir'); if (g) window.__majCompte?.(g); }
  const jc = qs('.je-cherche');
  if (jc) {
    const choixVille = () => jc.querySelector('.jc-villes .actif') || jc.querySelector('.jc-villes [data-jc-ville]');
    // Compteurs justes (13/11, directeur : « Cannes 26 et Soirées 23 alors qu'il n'y en a que 3, c'est trompeur ») :
    // chaque rubrique compte ce qu'il y a dans la ville choisie, chaque ville ce qu'il y a dans la rubrique choisie,
    // et le titre des soirées donne le nombre réellement affiché.
    const elementsDe = (r) => {
      const lieux = lieuxCS();
      if (r === 'soirees') return [...qsa('.ce-soir-liste .carte')].filter((c) => !c.hidden).map((c) => c.dataset.commune || '');
      // Panel tour 3 (08/12/2026) : « Boîtes de nuit · 36 », « Bars · 129 » comptaient ouverts et fermés, sous un titre « 34 ouverts
      // sur 165 » : les pastilles comptent les lieux ouverts ou qui ouvrent ce soir (même calcul que le titre de la section).
      const ouvertCeSoir = (l) => ['ouvert', 'soiree', 'bientot'].includes(l.dataset.statut);
      if (r === 'clubs') return lieux.filter((l) => l.dataset.type === 'club' && ouvertCeSoir(l)).map((l) => l.dataset.ville || '');
      if (r === 'bars') return lieux.filter((l) => l.dataset.type !== 'club' && ouvertCeSoir(l)).map((l) => l.dataset.ville || '');
      // terrain 12/12 (« Manger après · 28 » dont 11 fermées) : seulement les ouverts, comme boîtes et bars
      return [...qsa(`section#${r} .fiche-lieu`)].filter(ouvertCeSoir).map((l) => l.dataset.ville || '');
    };
    const RUBS = [...jc.querySelectorAll('.jc-rubriques [data-rubrique]')].map((b) => b.dataset.rubrique).filter(Boolean);
    const reouvertureClubs = (v) => {
      const lire = (x, a) => { try { return JSON.parse(x.dataset[a] || '[]') || []; } catch { return []; } };
      const clubs = lieuxCS().filter((l) => l.dataset.type === 'club' && (!v || l.dataset.ville === v)).map((l) => ({ plages: lire(l, 'horaires'), soirs: lire(l, 'soirs'), saison: lireSaison(l.dataset.saison) }));
      const jsem = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short' }).format(new Date(maintenant - 216e5))];
      const k = prochainJourOuverture(clubs, jsem, auj, instantParis(maintenant).mmjj); if (!k) return '';
      const L = langueCourte(), nom = new Intl.DateTimeFormat(T.locale || 'fr-FR', { timeZone: 'Europe/Paris', weekday: 'long' }).format(new Date(maintenant - 216e5 + k * 864e5));
      return tx(ROUVRENT, L)(k === 1 ? (({ fr: 'demain', en: 'tomorrow', it: 'domani', es: 'mañana', zh: '明天', ar: 'غدًا' })[L] || nom) : nom); };
    const compte = (r, v) => (r ? elementsDe(r) : RUBS.flatMap(elementsDe)).filter((x) => !v || x === v).length;
    function majComptesJc(r, v) {
      majCS();
      jc.querySelectorAll('.jc-rubriques [data-rubrique]').forEach((b) => { const k = b.dataset.rubrique; if (!k) return; const n = compte(k, v); const e = b.querySelector('.jc-n');
        // Panel tour 15 : « Boîtes de nuit · 0 » dit quand elles rouvrent (horaires relevés), sinon la rubrique se cache.
        const rouvre = !n && k === 'clubs' ? reouvertureClubs(v) : '';
        if (e) { e.textContent = rouvre || n; e.classList.toggle('jc-rouvre', !!rouvre); } b.classList.toggle('zero', !n); b.hidden = !n && !rouvre && !b.classList.contains('actif'); });
      // Panel tour 18 (curieux, concurrents : « Juan-les-Pins 0 », « Mougins 0 » proposés comme filtres) : une ville sans rien ce soir
      // pour la rubrique choisie n'est plus proposée (sauf si elle est déjà choisie).
      jc.querySelectorAll('.jc-villes [data-jc-ville]').forEach((b) => { const k = b.dataset.jcVille; if (!k) return; const n = compte(r, k); const e = b.querySelector('small'); if (e) e.textContent = n; b.classList.toggle('zero', !n); b.hidden = !n && !b.classList.contains('actif'); });
      const vis = [...qsa('.ce-soir-liste .carte')].filter((c) => !c.hidden && !c.classList.contains('hors-ville')).length;
      const nomV = v && jc.querySelector(`.jc-villes [data-jc-ville="${v}"]`)?.firstChild?.textContent.trim();
      // Ville choisie : le titre le dit, avec le total de la Côte (jamais un « 1 soirée » qui contredit l'accueil).
      const tot = [...qsa('.ce-soir-liste .carte')].filter((c) => !c.hidden).length;
      const ns = qs('[data-compte-soir]'); if (ns) ns.textContent = texteCompteSoir(langueCourte(), { vis, tot, ville: v ? nomV : '' }, nb);
      majVilleSansSoiree(v, nomV);
      const vide = qs('[data-soir-ville-vide]');
      if (vide) { vide.hidden = !(v && !vis && qs('.ce-soir-liste .carte:not([hidden])')); vide.querySelector('b').textContent = nomV || '';
        // Ville sans aucun lieu recensé (Draguignan…) : jamais « les lieux sont juste en dessous » (contrôle terrain du 23/11).
        // terrain 12/12 (Draguignan : que des restos ; Beausoleil : « 0 ouvert sur 1 ») : « juste en dessous » s'il y a des boîtes ou bars ouverts
        const suite = vide.querySelector('.suite'); if (suite) { suite.dataset.avec ??= suite.textContent; suite.textContent = suiteVide(v, suite.dataset.avec, vide.dataset, compte('clubs', v) + compte('bars', v), lieuxCS().some((l) => l.dataset.ville === v)); } }
    }
    // Contrôle terrain 09/12 (Le Cannet, Hyères : « 31 boîtes et bars sont ouverts » pour toute la Côte, puis « 0 ouvert sur 0 », et des
    // soirées de Cannes ou Nice sans le dire) : avec une ville choisie, l'encadré compte les lieux de CETTE ville, la section des lieux
    // se cache si la ville n'en a aucun, et les prochaines soirées sont celles de la ville, sinon annoncées « ailleurs sur la Côte ».
    function majVilleSansSoiree(v, nomV) {
      const L = langueCourte(), tous = lieuxCS();
      const deV = tous.filter((x) => !v || x.dataset.ville === v);
      const sec = qs('#lieux-ouverts'); if (sec) sec.classList.toggle('sans-lieu-ville', !!v && !deV.length);
      const p = qs('.pas-ce-soir');
      if (p && p.__args) {
        const ouverts = deV.filter(OUV).length;
        p.innerHTML = htmlPasCeSoir(L, { ...p.__args, ouverts }, echap);
        // aucun lieu ouvert dans la ville : pas de lien vers une liste vide
        if (v && !ouverts) p.querySelector('.pcs-actions > .bouton')?.remove();
        // plus rien à dire dans la ville : pas d'encadré vide
        p.hidden = !p.textContent.trim();
      }
      const h = qs('h3.pcs-suite'), g = qs('.pcs-suite-liste');
      if (h && g) {
        const cartes = [...g.querySelectorAll('.carte')], ici = cartes.filter((c) => (c.dataset.commune || '') === v);
        cartes.forEach((c) => { c.hidden = !!v && ici.length > 0 && !ici.includes(c); });
        h.textContent = v && !ici.length && nomV ? texteAilleurs(L, nomV) : (h.dataset.titre || h.textContent);
      }
    }
    const appliquer = () => {
      const r = jc.querySelector('.jc-rubriques .actif')?.dataset.rubrique || '';
      qsa('[data-rubrique]').forEach((sec) => { if (sec.tagName === 'SECTION') sec.hidden = !!r && !sec.dataset.rubrique.split(' ').includes(r); });
      // Boîtes / bars : le filtre de type de la section des lieux.
      const ft = qs(`.filtre-types [data-type-lieu="${r === 'clubs' ? 'club' : r === 'bars' ? 'bar' : ''}"]`); ft?.click();
      // Ville : lieux (boutons de ville existants) et soirées (zone de l'agenda).
      const cv = choixVille(), v = cv?.dataset.jcVille || '', z = cv?.dataset.soirees || '';
      const bv = qs(`.filtre-villes [data-ville="${v}"]`);
      if (bv) bv.click(); else qsa('#lieux-ce-soir .fiche-lieu, .lieux-fermes .fiche-lieu, .lieux-tard .fiche-lieu').forEach((l) => l.classList.toggle('hors-ville', !!v && l.dataset.ville !== v));
      // Soirées : la commune exacte (avant : la zone, Toulon montrait tout le Var).
      qsa('.ce-soir-liste .carte').forEach((c) => c.classList.toggle('hors-ville', !!v && (c.dataset.commune || '') !== v));
      majComptesJc(r, v);
      qsa('.lieux-tard').forEach((g) => { const sec = g.closest('section'); if (sec && !sec.hidden && v) sec.classList.toggle('vide-ville', ![...g.children].some((x) => !x.classList.contains('hors-ville'))); });
      qsa('[data-grouper]').forEach(regrouper);
    };
    jc.querySelector('.jc-rubriques').addEventListener('click', (e) => { const b = e.target.closest('[data-rubrique]'); if (!b) return; choisirPuce(jc.querySelectorAll('.jc-rubriques .puce'), b); appliquer(); });
    jc.querySelector('.jc-voir-plus')?.addEventListener('click', (e) => { jc.classList.add('jc-tout'); e.currentTarget.remove(); });
    setTimeout(() => majComptesJc(jc.querySelector('.jc-rubriques .actif')?.dataset.rubrique || '', choixVille()?.dataset.jcVille || ''), 0);
    jc.querySelector('.jc-villes')?.addEventListener('click', (e) => { const b = e.target.closest('[data-jc-ville]'); if (!b) return; choisirPuce(jc.querySelectorAll('.jc-villes .puce'), b); appliquer(); });
    // 26/11/2026 (directeur : « l'accueil dit 10 soirées ce soir et la page Ce soir n'en montre qu'une ») : la ville choisie lors
    // d'une visite précédente était remise en silence. La page s'ouvre toujours sur « Partout » ; l'ancien choix est effacé.
    try { localStorage.removeItem('teufy-jc'); } catch {}
  }

  // Filtre Boîtes de nuit / Bars (page Ce soir et annuaire des lieux).
  // Puces de ville de l'annuaire : la page s'allonge pendant le saut (images chargées au fil de l'eau) ; on recale la position
  // une fois les images arrivées (23/11/2026 : « Monaco » arrivait dans Cannes, 2 365 px trop haut, sur téléphone).
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a.puce[href^="#v-"]'); if (!a) return;
    const cible = byId(a.hash.slice(1)); if (!cible) return;
    e.preventDefault(); history.replaceState(null, '', a.hash);
    const aller = () => cible.scrollIntoView({ behavior: 'auto', block: 'start' });
    aller(); [250, 700, 1400].forEach((t) => setTimeout(aller, t));
  });
  qsa('.filtre-types').forEach((f) => f.addEventListener('click', (e) => {
    const b = e.target.closest('[data-type-lieu]'); if (!b) return;
    choisirPuce(f.querySelectorAll('.puce'), b);
    const v = b.dataset.typeLieu;
    qsa('.fiche-lieu:not(.fiche-tard)').forEach((l) => { l.classList.toggle('hors-type', horsTypeLieu(v, l.dataset)); });
    qsa('.fiches[data-max]').forEach(replier);
    majCS();
    qsa('.bloc-large[id^="v-"]').forEach((sec) => { sec.hidden = ![...sec.querySelectorAll('.fiche-lieu')].some((x) => !x.classList.contains('hors-type')); });
    // 23/11/2026 (testeur pratique) : les puces de ville gardaient leur nombre (« Nice · 19 » pour 11 clubs) et pointaient vers
    // des sections cachées : nombre recalculé, puce cachée quand sa ville n'a plus de lieu de ce type.
    qsa('a.puce[href^="#v-"]').forEach((a) => { const sec = byId(a.hash.slice(1)); if (!sec) return;
      const n = [...sec.querySelectorAll('.fiche-lieu')].filter((x) => !x.classList.contains('hors-type')).length;
      a.dataset.nom ||= a.textContent.replace(/\s*·\s*\d+$/, ''); a.textContent = `${a.dataset.nom} · ${n}`; a.hidden = !n; });
    qsa('[data-grouper]').forEach((x) => window.__regrouper?.(x));
  }));
  // Panel tour 14 (jeunes : « boîte ce soir » donnait des soirées sur 7 jours) : la recherche mène à /ce-soir/?type=club#lieux-ouverts,
  // le filtre « Boîtes de nuit » s'applique tout seul (les ouvertes d'abord, comme toujours). Panel tour 32 (jeunes) : par la barre « Je cherche ».
  { const ty = new URLSearchParams(location.search).get('type'); if (/^(club|bar|lgbt)$/.test(ty || '')) (qs(`.jc-rubriques [data-rubrique="${ty}s"]`) || qs(`.filtre-types [data-type-lieu="${ty}"]`))?.click();
    // Panel tour 25 : /clubs-bars/?type=club#v-cannes : les bars cachés raccourcissent la page, on revient sur la ville (images chargées au fil de l'eau).
    const cible = ty && /^#v-[a-z0-9-]+$/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null;
    if (cible) { const aller = () => cible.scrollIntoView({ behavior: 'auto', block: 'start' }); aller(); [250, 700, 1400].forEach((t) => setTimeout(aller, t)); } }
  qsa('.filtre-villes').forEach((f) => f.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ville]'); if (!b) return;
    choisirPuce(f.querySelectorAll('.puce'), b);
    qsa('#lieux-ce-soir .fiche-lieu, .lieux-fermes .fiche-lieu, .lieux-tard .fiche-lieu').forEach((l) => { l.classList.toggle('hors-ville', !!b.dataset.ville && l.dataset.ville !== b.dataset.ville); });
    qsa('#lieux-ce-soir[data-max], .lieux-tard[data-max]').forEach(replier);
    majCS();
    qsa('[data-grouper]').forEach((x) => window.__regrouper?.(x));
  }));

  // Manger tard / afters (12/11/2026) : « ce soir jusqu'à 4 h » sur chaque adresse (horaires publiés) et filtre par heure.
  const tard = qsa('.fiche-tard[data-ferme]');
  if (tard.length) {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const JS = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    let jour = JS[p.find((x) => x.type === 'weekday').value]; const h = +p.find((x) => x.type === 'hour').value;
    // à 3 h du matin, c'est encore la nuit d'hier
    if (h < 6) jour = jour === 1 ? 7 : jour - 1;
    // 03/12/2026 (contrôle terrain) : les pastilles étaient en anglais sur les pages it, es, zh et ar ; l'heure suit la langue.
    const LG = langueCourte();
    const TARD = { fr: ["Ce soir jusqu'à {h}", 'Ouvre dès {h}', 'Fermé tard ce soir', 'toute la nuit'], en: ['Tonight until {h}', 'Opens at {h}', 'Not open late tonight', 'all night'],
      it: ['Stasera fino alle {h}', 'Apre alle {h}', 'Chiuso stanotte', 'tutta la notte'], es: ['Esta noche hasta las {h}', 'Abre a las {h}', 'Cerrado esta noche', 'toda la noche'],
      zh: ['今晚营业至 {h}', '{h} 开门', '今晚不营业到深夜', '通宵'], ar: ['الليلة حتى {h}', 'يفتح الساعة {h}', 'مغلق في وقت متأخر الليلة', 'طوال الليل'] }[LG] || null;
    // Panel tour 24 (curieux : « Opens at 04:00 » à côté de « Opens tonight at 6 pm ») : en anglais, « 4 am » partout (heureLangue).
    const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const fmt = (m) => (m >= 1440 ? (TARD || [])[3] || '24/7' : LG === 'fr' ? `${Math.floor(m / 60)} h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : LG === 'en' ? heureLangue(hhmm(m), 'en') : hhmm(m));
    tard.forEach((el) => {
      let f = 0, o = 0; try { f = JSON.parse(el.dataset.ferme)[jour] || 0; o = JSON.parse(el.dataset.ouvre || '{}')[jour] || 0; } catch {}
      // 23/11/2026 (testeur pratique) : une boulangerie qui ouvre à 5 h n'est pas « ouverte ce soir jusqu'à 5 h » : elle reste dans
      // « Toutes », pas dans les filtres d'heure (qui ne gardent que les adresses ouvertes cette nuit jusqu'à l'heure choisie).
      el.dataset.ceSoir = f || 0;
      const fr = DE.lang === 'fr';
      const b = mk('p'); b.className = `tard-ce-soir${f || o ? '' : ' ferme'}`;
      const L3 = TARD || (fr ? ["Ce soir jusqu'à {h}", 'Ouvre dès {h}', 'Fermé tard ce soir'] : ['Tonight until {h}', 'Opens at {h}', 'Not open late tonight']);
      b.textContent = accMin(f ? L3[0].replace('{h}', fmt(f)) : o ? L3[1].replace('{h}', fmt(o)) : L3[2]);
      // 08/12/2026 (panel tour 2 : « Opens at 05:00 » et « Open now · until 8 pm » sur la même carte) : le badge « Ouvre dès »
      // seulement quand le lieu n'est pas déjà ouvert ou sur le point d'ouvrir (un seul état par carte).
      if (!f && o && !['ouvert', 'bientot', 'soiree'].includes(el.dataset.statut)) el.querySelector('h3')?.after(b);
    });
    qsa('.filtre-tard').forEach((g) => g.addEventListener('click', (e) => {
      const b = e.target.closest('[data-jusqua]'); if (!b) return;
      choisirPuce(g.querySelectorAll('.puce'), b);
      const min = +b.dataset.jusqua; let n = 0;
      tard.forEach((el) => { const ko = min > 0 && +el.dataset.ceSoir < min; el.classList.toggle('hors-heure', ko); if (!ko && !el.classList.contains('hors-ville')) n++; });
      qs('[data-aucun-tard]')?.toggleAttribute('hidden', n > 0);
      qsa('[data-grouper]').forEach((x) => window.__regrouper?.(x));
    }));
  }

  // Story Instagram (12/11/2026) : image 1080×1920 prête à poster (affiche nette, date, lieu, mention du compte Teufy),
  // dessinée dans le navigateur ; partage direct vers Instagram sur téléphone, sinon téléchargement.
  document.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('.story[data-story]'); if (!btn) return;
    let d; try { d = JSON.parse(btn.dataset.story); } catch { return; }
    btn.disabled = true;
    try {
      await document.fonts?.ready;
      const W = 1080, H = 1920, c = mk('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
      const rgb = (a, o = 1) => `rgba(${a.join(',')},${o})`;
      x.fillStyle = '#0b0b0f'; x.fillRect(0, 0, W, H);
      let g = x.createRadialGradient(W * 0.15, H * 0.1, 0, W * 0.15, H * 0.1, W * 1.1); g.addColorStop(0, rgb(d.a, 0.75)); g.addColorStop(1, rgb(d.a, 0)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      g = x.createRadialGradient(W * 0.9, H * 0.85, 0, W * 0.9, H * 0.85, W * 1.1); g.addColorStop(0, rgb(d.b, 0.7)); g.addColorStop(1, rgb(d.b, 0)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = '#ff5a3c'; x.beginPath(); x.roundRect(90, 108, 250, 84, 18); x.fill();
      x.fillStyle = '#0b0b0f'; x.font = "800 46px Bricolage, InterTight, sans-serif"; x.fillText('TEUFY', 120, 170);
      // Bloc central dessiné à part puis centré entre l'étiquette et le bandeau du bas (pas de grand vide au milieu).
      // contrôle terrain 09/12 : place pour un titre de 3 lignes sous l'affiche
      const cc = mk('canvas'); cc.width = W; cc.height = 2100; const k = cc.getContext('2d');
      const lignesK = (txt, max, police) => { k.font = police; const mots = String(txt).split(/\s+/), out = []; let l = ''; for (const m of mots) { const t = l ? `${l} ${m}` : m; if (k.measureText(t).width > max && l) { out.push(l); l = m; } else l = t; } if (l) out.push(l); return out; };
      let y = 40;
      if (d.affiche) {
        const img = new Image(); img.decoding = 'async'; img.src = d.affiche; await img.decode();
        const mw = 900, mh = 980, r = Math.min(mw / img.naturalWidth, mh / img.naturalHeight), w = img.naturalWidth * r, h = img.naturalHeight * r;
        const px = (W - w) / 2; k.save(); k.shadowColor = 'rgba(0,0,0,.55)'; k.shadowBlur = 60; k.beginPath(); k.roundRect(px, y, w, h, 28); k.fillStyle = '#000'; k.fill(); k.restore();
        k.save(); k.beginPath(); k.roundRect(px, y, w, h, 28); k.clip(); k.drawImage(img, px, y, w, h); k.restore();
        y += h + 100;
        k.fillStyle = '#f4ede1'; for (const l of lignesK(d.nom, 900, "800 80px Bricolage, InterTight, sans-serif").slice(0, 3)) { k.fillText(l, 90, y); y += 84; }
      } else {
        y += 110;
        k.fillStyle = '#f4ede1'; for (const l of lignesK(d.nom, 900, "800 140px Bricolage, InterTight, sans-serif").slice(0, 5)) { k.fillText(l, 90, y); y += 136; }
        y += 30;
      }
      y += 10;
      k.fillStyle = '#ff5a3c'; k.font = "700 48px InterTight, sans-serif"; k.fillText(d.quand, 90, y); y += 68;
      k.fillStyle = '#f4ede1'; for (const l of lignesK(d.lieu, 900, "600 42px InterTight, sans-serif").slice(0, 2)) { k.fillText(l, 90, y); y += 56; }
      if (d.genres) { k.globalAlpha = 0.75; k.font = "700 32px InterTight, sans-serif"; k.fillText(d.genres.toUpperCase(), 90, y + 8); k.globalAlpha = 1; y += 50; }
      // Contrôle terrain du 09/12/2026 (Brodinski, Roots Reggae Vibes : titre sur 2 ou 3 lignes, adresse et styles coupés en bas) :
      // un bloc plus haut que la place est réduit en entier (jamais coupé).
      const haut = 230, bas = H - 270, place = bas - haut, hb = Math.min(y, cc.height), ech = hb > place ? place / hb : 1;
      x.drawImage(cc, 0, 0, W, hb, (W - W * ech) / 2, haut + Math.max(0, (place - hb * ech) / 2), W * ech, hb * ech);
      x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.roundRect(90, H - 230, W - 180, 120, 60); x.fill();
      x.fillStyle = '#f4ede1'; x.font = "700 40px InterTight, sans-serif"; x.textAlign = 'center'; x.fillText(`${d.compte} · ${d.site}`, W / 2, H - 156); x.textAlign = 'left';
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const f = new File([blob], d.fichier, { type: 'image/png' });
      if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: d.nom }); } catch {} }
      else { const a = mk('a'); a.href = URL.createObjectURL(blob); a.download = d.fichier; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(`${T.storyOk} ${d.compte}`); }
    } catch { toast(T.storyKo); }
    btn.disabled = false;
  });

  // Tarifs : « Choisir cette formule » pré-remplit le message du formulaire de contact.
  qsa('[data-formule]').forEach((b) => b.addEventListener('click', () => {
    const m = qs('.form-contact textarea[name="message"]');
    if (m && !m.value.includes(b.dataset.formule)) m.value = `Formule choisie : ${b.dataset.formule}\n${m.value}`.trim() + '\n';
    // Panel tour 26 : la formule choisie présélectionne « Mettre en avant ma soirée ou mon lieu ».
    const mo = m?.form?.elements.motif, o = mo && [...mo.options].find((x) => x.dataset.cle === 'avant');
    if (o && !mo.value) { mo.value = o.value; mo.dispatchEvent(new Event('change')); }
  }));
  // 09/12/2026 (panel tour 8, organisateurs) : « Tu organises cette soirée ? » ouvrait un formulaire vide, mal cadré. La fiche passe
  // le nom, la date et la billetterie de la soirée dans l'adresse : ils préremplissent le formulaire, qui arrive en haut de l'écran
  // (et y reste quand les images au-dessus finissent de charger).
  { const f = qs('#contact .form-contact'), q = new URLSearchParams(location.search);
    if (f && (q.get('soiree') || q.get('date') || q.get('billetterie') || q.get('lieu'))) {
      const mettre = (k, v) => { const c = f.elements[k]; if (c && v && !c.value) c.value = v; };
      mettre('soiree', (q.get('soiree') || '').slice(0, 120));
      // 09/12/2026 (panel tour 10) : nom de l'organisateur, compte Instagram et ville connus de la fiche ; « Tu as l'affiche ? »
      // prépare aussi le message (l'affiche part en lien ou en pièce jointe dans la conversation Instagram ou l'e-mail).
      // panel tour 27 : « Corrige la fiche » d'une adresse (?lieu=)
      mettre('nom', (q.get('orga') || q.get('lieu') || '').slice(0, 120));
      if (/^@?[A-Za-z0-9._]{1,30}$/.test(q.get('insta') || '')) mettre('insta', `@${q.get('insta').replace(/^@/, '')}`);
      mettre('ville', (q.get('ville') || '').replace(/[<>]/g, '').slice(0, 60));
      if (q.get('affiche') === '1') mettre('message', MESSAGE_AFFICHE[langueCourte()] || MESSAGE_AFFICHE.fr);
      // Panel tour 24 (organisateurs) : le motif vient du lien (« Corrige la fiche » → motif=fiche, « Envoie-la » → affiche), choisi
      // par sa clé (data-cle), jamais par sa position dans la liste.
      // 09/12/2026 (panel tour 11 : venant de « Envoie-la », le champ de l'affiche était le 7e, sous le pli) : il passe en premier
      // et reçoit le curseur.
      const champAffiche = q.get('affiche') === '1' ? f.elements.affiche : null;
      if (champAffiche) { const lab = champAffiche.closest('label'); if (lab) { lab.classList.add('affiche-dabord'); f.prepend(lab); } }
      if (/^\d{4}-\d{2}-\d{2}$/.test(q.get('date') || '')) mettre('date', q.get('date'));
      if (/^https:\/\/[^\s<>"]+$/.test(q.get('billetterie') || '')) mettre('billetterie', q.get('billetterie'));
      const viser = () => { if (location.hash === '#contact') document.getElementById('contact')?.scrollIntoView({ block: 'start' }); if (champAffiche && document.activeElement !== champAffiche) try { champAffiche.focus({ preventScroll: true }); } catch {} };
      requestAnimationFrame(viser); addEventListener('load', () => setTimeout(viser, 60), { once: true });
    } }
  // Panel tour 24 (organisateurs) : le motif vient du lien (« Corrige la fiche » → motif=fiche, « Envoie-la » → affiche), choisi
  // par sa clé (data-cle), jamais par sa position dans la liste. Panel tour 26 : aussi sans soirée dans l'adresse (?motif=avant seul),
  // et sous ses noms courants (premium, partenaire → « Mettre en avant »).
  { const f = document.querySelector('#contact .form-contact'), q = new URLSearchParams(location.search), m = f?.elements.motif;
    const cle = q.get('affiche') === '1' ? 'affiche' : cleMotif(q.get('motif'));
    const o = m && cle ? [...m.options].find((x) => x.dataset.cle === cle) : null;
    if (o && !m.value) { m.value = o.value; m.dispatchEvent(new Event('change')); } }
  // Retour de Stripe après un paiement réussi : message de remerciement visible.
  if (new URLSearchParams(location.search).get('paiement') === 'merci') qsa('.merci-paiement').forEach((m) => { m.hidden = false; });
  // Formulaire des pages pros : prépare le message puis ouvre Instagram (message copié) ou l'e-mail (pré-rempli).
  qsa('.form-contact').forEach((f) => {
    const retour = f.querySelector('.retour-form');
    const dire = (m, ok) => { retour.textContent = m; retour.hidden = false; retour.classList.toggle('ok', ok); };
    const motif = f.elements.motif, msg = f.elements.message;
    const aPreciser = (f.dataset.aPreciser || '').split(' ').filter(Boolean), exemple0 = msg?.placeholder || '';
    const cleChoisie = () => (motif?.value ? motif.selectedOptions?.[0]?.dataset.cle || 'autre' : '');
    // Motif « Corriger… » : message obligatoire, avec un exemple de ce qu'il faut écrire (panel tour 26).
    if (motif && msg) { const maj = () => { const c = cleChoisie(), p = aPreciser.includes(c); msg.required = !c || p; msg.placeholder = p && c === 'orga' && f.dataset.exempleOrga ? f.dataset.exempleOrga : p && f.dataset.exemple ? f.dataset.exemple : exemple0; }; motif.addEventListener('change', maj); maj(); }
    // message de champ invalide effacé dès qu'on corrige
    f.addEventListener('input', (e) => { e.target?.setCustomValidity?.(''); });
    f.addEventListener('submit', (e) => { e.preventDefault(); f.querySelector('[data-envoi]')?.click(); });
    f.querySelectorAll('[data-envoi]').forEach((b) => b.addEventListener('click', (e) => {
      const v = (k) => (f.elements[k]?.value || '').trim();
      // Formulaire « avantage » : toutes les réponses, avec leur libellé (un tableau prêt à recopier).
      const avantage = f.classList.contains('form-avantage');
      const [c1, c2] = avantage ? ['etab', 'detail'] : ['nom', 'message'];
      // Panel tour 23 (organisateurs) : un motif choisi (« Corriger la date ou l'heure »…) suffit, le message devient facultatif.
      // Panel tour 26 : le message d'erreur désigne le champ vide (jamais « Indique ton nom » quand le nom est rempli).
      const manque = champManquant({ nom: v(c1), message: v(c2), motif: cleChoisie(), aPreciser, soiree: v('soiree') || v('date') });
      if (manque) { e.preventDefault(); dire({ nom: f.dataset.manqueNom, message: f.dataset.manqueMessage, correction: f.dataset.manqueCorrection, orga: f.dataset.manqueOrga }[manque[0]] || f.dataset.manque, false); f.elements[manque[1] === 'nom' ? c1 : c2]?.focus(); return; }
      // Contrôle terrain 09/12 (« Lien de billetterie : pas une url », « Date de la soirée : 1 janvier 2020 » acceptés : le clic sur le
      // lien contourne la validation du navigateur) : lien invalide ou date passée refusés, avec le message du navigateur.
      const invalide = champInvalide(f, new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()), langueCourte());
      if (invalide) { e.preventDefault(); invalide.reportValidity?.(); invalide.focus?.(); dire(invalide.validationMessage || f.dataset.manque, false); return; }
      const texte = avantage
        ? [`Bonjour Teufy ! ${f.dataset.objet}`, '', ...[...f.querySelectorAll('label')].map((l) => { const c = l.querySelector('input, select, textarea'); return c?.value.trim() ? `${l.querySelector('span').textContent} : ${c.value.trim()}` : ''; }).filter(Boolean)].join('\n')
        : [`Bonjour Teufy ! ${objetForm(f)}`, `${v('nom')}${v('insta') ? ` (${v('insta')})` : ''}${v('ville') ? ` · ${v('ville')}` : ''}`, ...lignesExtra(f, v('motif')), '', v('message')].join('\n');
      if (b.dataset.envoi === 'mail') {
        b.href = `${b.href.split('?')[0]}?subject=${encodeURIComponent(`Teufy · ${objetForm(f)}${avantage ? ` · ${v('etab')}` : ''}`)}&body=${encodeURIComponent(texte)}`;
        dire(f.dataset.okMail, true);
      } else {
        try { navigator.clipboard?.writeText(texte).catch(() => {}); } catch {}
        dire(f.dataset.okIg, true);
      }
    }));
  });

  // Ambiance de saison (heure de Paris) : neige à Noël et en hiver, chauves-souris à Halloween, paillettes au Nouvel an,
  // cœurs à la Saint-Valentin, notes à la Fête de la musique. Aperçu possible avec ?saison=noel (halloween, nouvel-an…).
  // 08/12/2026 (panel critique, WCAG 2.2.2 ; directeur : « beaucoup de flocons » mais « jamais de décor sur un texte ») :
  // le décor ne tombe plus en plein écran ni en boucle. Il tombe seulement dans la grande image du haut des pages d'agenda
  // (accueil, villes, styles, Ce soir), environ 5 s, puis la neige se pose en bas de l'image et tout s'arrête. Il est
  // dessiné derrière les textes et les affiches, et effacé tout autour de chaque bloc de texte : jamais devant ni entre
  // les lignes. Jamais sur les fiches soirée ni les pages d'info. Sans animation si « réduire les animations ».
  const mmjjSaison = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit' }).format(maintenant).replace('/', '-');
  const saison = saisonDu(mmjjSaison, new URLSearchParams(location.search).get('saison'));
  if (saison) DE.dataset.saison = saison;
  const heroDecor = qs('main .hero');
  if (saison && MOTIFS_SAISON[saison] && heroDecor && pageAgenda(document) && pageDecor(document)) decorSaison(heroDecor, saison, reduit);
  const cartes = [...qsa('.liste .carte')];
  // Soirées terminées : elles disparaissent d'elles-mêmes (la page n'est régénérée qu'une fois par jour).
  const finies = new Set(cartes.filter((c) => c.dataset.jour < auj || maintenant > finC(c)));
  // 08/12/2026 (tests) : « ce soir » dans le titre mais la liste commençait jeudi sans rien dire : on le dit clairement.
  // Panel critique du 08/12/2026 : seulement sur l'accueil (plus sur les pages de style, de week-end ni dans la recherche),
  // avec une vraie réponse : les clubs et bars ouverts ce soir (page Ce soir) et la prochaine soirée.
  { const l = qs('#agenda .liste');
    const avecBloc = l && estAccueil(document) && cartes.length && !cartes.some((c) => !finies.has(c) && deCeSoir(c));
    if (!avecBloc) document.getElementById('pcs-place')?.remove();
    if (avecBloc) {
      const p = mk('div'); p.className = 'pas-ce-soir pcs-accueil'; p.setAttribute('role', 'status');
      // Panel tour 14 (jeunes, ordinateur : bloc « Ouverts ce soir » avec un seul pub sur 1 200 px) : les cartes de lieux seulement
      // à partir de 2 lieux ouverts avec un visuel (MIN_OUVERTS) ; sinon une ligne courte avec le lien vers tous les lieux.
      const ouv = assezDeLieux(lieuxOuvertsSource(document, 6, null, heureParisMaintenant()));
      if (ouv.length) p.classList.add('pcs-avec-lieux');
      const premiere = cartes.find((c) => !finies.has(c) && !c.hidden)?.querySelector('h3 a')?.getAttribute('href') || '';
      p.innerHTML = htmlPasCeSoir(langueCourte(), { lienLieux: lienLang('ce-soir/#lieux-ouverts'), prochaine: prochaineUtile(prochaineSoiree(cartes), premiere), lieux: ouv }, echap);
      // Ville choisie dans les filtres : on montre les lieux ouverts de cette ville (rien d'ouvert : le bloc se cache).
      if (ouv.length) p.villes = (villes) => { const o = assezDeLieux(lieuxOuvertsSource(document, 6, villes, heureParisMaintenant())); const g = p.querySelector('.pcs-lieux'); if (g && o.length) g.innerHTML = o.join(''); return o.length > 0; };
      // place réservée avant l'affichage (CLS)
      { const place = document.getElementById('pcs-place'); if (place) place.replaceWith(p); else l.before(p); }
      // Le titre ne promet plus « ce soir » (panel tour 3).
      const h1 = qs('main .hero h1');
      if (h1) h1.innerHTML = h1SansSoir(langueCourte(), cartes.some((c) => !finies.has(c) && c.dataset.jour >= auj && c.dataset.jour <= jPlus(7)));
    } }
  qsa('.la-plus .carte').forEach((c) => { if (c.dataset.jour < auj) c.closest('.la-plus').hidden = true; });
  // Prochaines soirées du haut de l'accueil (ordinateur) : une soirée finie disparaît (la page n'est régénérée que périodiquement).
  // terrain 19/12 (NAV-01) : bloc « Entrée gratuite » aussi, caché quand il est vide
  qsa('.hp-soiree[data-debut],.selection-gratuites .carte,.collage img[data-fin],.av-soirees li').forEach((a) => { if (maintenant > finC(a)) a.hidden = true; });
  qsa('.selection-gratuites').forEach((s) => { s.hidden = !s.querySelector('.carte:not([hidden])'); });

  // --- Bandeau qui défile : bouton pause (30/11/2026, WCAG 2.2.2) ----------------------------------------------
  qsa('.defile-pause').forEach((b) => b.addEventListener('click', () => {
    const p = b.closest('.defile-zone').classList.toggle('pause');
    b.setAttribute('aria-pressed', String(p));
  }));

  // --- Ce soir / En ce moment -------------------------------------------------------------------------------
  const ceSoir = byId('ce-soir');
  const soir = cartes.filter((c) => !finies.has(c) && deCeSoir(c)).sort((a, b) => enCours(b) - enCours(a) || debut(a) - debut(b));
  // plus aucune soirée ce soir à l'heure du visiteur
  if (ceSoir && !soir.length) ceSoir.hidden = true;
  if (ceSoir && soir.length) {
    // Deux groupes distincts : « En ce moment » (déjà commencées) et « Plus tard ce soir » (pas encore commencées).
    const live = soir.filter(enCours), tard = soir.filter((c) => !enCours(c));
    const duree = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`; };
    for (const [nom, liste] of [['live', live], ['tard', tard]]) {
      const g = ceSoir.querySelector(`.groupe-soir[data-groupe="${nom}"]`);
      if (!g) continue;
      // Version pré-remplie à la génération : remplacée par le calcul à l'heure du visiteur.
      g.querySelector('.rangee').replaceChildren(); g.querySelector('.voir-tout-soir')?.remove();
      if (!liste.length) { g.hidden = true; const sp = g.querySelector('h3 span'); if (sp) sp.textContent = T.pasAnnoncee || 'Pas de soirée annoncée'; continue; }
      g.querySelector('h3 span').textContent = `${nom === 'live' ? T.live : (T.plusTard || T.ceSoir)} · ${nb(liste.length)}`;
      const rangee = g.querySelector('.rangee');
      for (const c of liste) {
        const k = c.cloneNode(true);
        k.hidden = false;
        const s = mk('span');
        s.className = 'statut' + (nom === 'live' ? ' en-cours' : '');
        const avant = debut(c) - maintenant;
        if (nom === 'live') { const p = mk('i'); p.className = 'point'; s.append(p, T.live); }
        else s.textContent = avant < 3 * 3600e3 && T.dansH ? T.dansH.replace('{d}', duree(avant)) : (T.bientot || '{h}').replace('{h}', c.dataset.heure);
        k.querySelector('.affiche')?.append(s);
        rangee.append(k);
      }
      g.hidden = false;
      // Ordinateur : grille de 8 cartes (2 rangées) puis « Voir les N autres » (style.css) ; mobile : carrousel.
      if (liste.length > 8) {
        const b = mk('button'); b.type = 'button'; b.className = 'bouton contour voir-tout-soir';
        const fr = DE.lang === 'fr';
        b.textContent = fr ? `Voir les ${liste.length - 8} autres soirées` : `+ ${liste.length - 8}`;
        b.addEventListener('click', () => { rangee.classList.add('tout'); b.remove(); });
        g.append(b);
      }
    }
    { const g = [...ceSoir.querySelectorAll('.groupe-soir:not([hidden])')].pop(); suggerer(g?.querySelector('.rangee'), soir.length); }
    // Étiquette du bloc : « En direct » seulement s'il y a vraiment des soirées en cours.
    const et = ceSoir.querySelector('.tete .etiquette');
    if (et && !live.length) { et.textContent = T.ceSoir; et.classList.add('sans-direct'); }
    else if (et && live.length && et.classList.contains('sans-direct')) { const i = mk('i'); i.className = 'point'; et.replaceChildren(i, et.dataset.direct || T.live); et.classList.remove('sans-direct'); }
    ceSoir.hidden = false;
    qsa('.pastille-live').forEach((p) => {
      p.querySelector('span').textContent = live.length ? `${T.live} · ${nb(live.length)}` : `${T.ceSoir} · ${nb(soir.length)}`;
      p.hidden = false;
    });
  }

  // --- Filtres : « quand » et « prix » à choix unique ; villes, styles et accès à choix multiples --------------
  const MULTI = new Set(['ville', 'style', 'acces']);
  const etat = { quand: 'tout', prix: 'tout', moment: 'tout', tri: 'date', date: '', ville: new Set(), style: new Set(), acces: new Set(), q: '', qBrut: '' };
  let favoris = new Set();
  try { favoris = new Set(JSON.parse(localStorage.getItem('teufy-favoris') || '[]')); } catch {}
  // Favoris : nom et lien gardés à l'enregistrement (pour les montrer depuis n'importe quelle page) ; les soirées
  // passées (date à la fin de l'identifiant, ou carte terminée sur cette page) sont retirées automatiquement.
  let favInfo = {};
  const IDS_EN_LIGNE = { charge: false, ids: null };
  // terrain 16/12 : index partagé (badge des favoris)
  const chargerIdsEnLigne = (f) => { const I = IDS_EN_LIGNE; if (I.ids) return; (I.suite ||= []).push(f); if (I.charge) return; I.charge = true;
    // terrain 19/12 (C-01, C-02) : toutes les fiches en ligne (France, Occitanie) et a = ancien id → nouveau (fiche renommée)
    fetch(`${T.base || ''}site/soirees-en-ligne.json`).then((r) => r.json()).then((x) => { I.ids = new Set(x.u); let m; for (const [o, n] of Object.entries(x.a || {})) if (favoris.delete(o)) m = favoris.add(n); m && (sauverFav(), majCoeurs()); I.suite.map((g) => g()); }).catch(Boolean); };
  const PLUS_AU_PROGRAMME = { fr: "n'est plus au programme", en: 'no longer on the schedule', it: 'non è più in programma', es: 'ya no está en el programa', zh: '已不在节目中', ar: 'لم تعد ضمن البرنامج' };
  try { favInfo = JSON.parse(localStorage.getItem('teufy-favoris-info') || '{}') || {}; } catch {}
  const sauverFav = () => { try { localStorage.removeItem('teufy-fav-finis'); localStorage.setItem('teufy-favoris', JSON.stringify([...favoris])); localStorage.setItem('teufy-favoris-info', JSON.stringify(Object.fromEntries([...favoris].filter((id) => favInfo[id]).map((id) => [id, favInfo[id]])))); } catch {} };
  // D-10 : noms des favoris terminés gardés pour le dire
  { const fin = [...favoris].filter((id) => (id.match(/(\d{4}-\d{2}-\d{2})(?:-\d+)?$/) || [])[1] < auj || [...finies].some((c) => c.dataset.id === id)); fin.forEach((id) => favoris.delete(id)); if (fin.length) { sauverFav(); try { localStorage.setItem('teufy-fav-finis', JSON.stringify(fin.map((id) => favInfo[id]?.nom || id.replace(/-\d{4}-\d\d-\d\d(-\d+)?$/, '').replace(/-/g, ' ')))); } catch {} } }
  try { const f = JSON.parse(localStorage.getItem('teufy-fav-finis')); if (f?.length && T.favFini && !favoris.size) T.aucunFav = T.favFini.replace('{n}', f[0]); } catch {}
  // position du visiteur (« Près de moi »), jamais envoyée nulle part
  let position = null;
  // km
  const RAYON = 10;
  const distanceKm = (c) => {
    if (!position || !c.dataset.lat) return null;
    const la = +c.dataset.lat, lo = +c.dataset.lng;
    const r = Math.PI / 180, x = (lo - position.lng) * r * Math.cos(((la + position.lat) / 2) * r), y = (la - position.lat) * r;
    return Math.sqrt(x * x + y * y) * 6371;
  };
  // Liste de soirées partagée par un ami (?liste=id1,id2…) : sans compte, rien n'est envoyé à Teufy.
  const listePartagee = new Set((new URLSearchParams(location.search).get('liste') || '').split(',').filter((x) => /^[a-z0-9-]{3,120}$/.test(x)).slice(0, 60));
  if (listePartagee.size && qs('.liste')) {
    etat.quand = 'liste';
    const n = cartes.filter((c) => listePartagee.has(c.dataset.id)).length;
    const bandeau = mk('div'); bandeau.className = 'liste-partagee';
    const titre = mk('p'); titre.textContent = (T.listePartagee || '{n}').replace('{n}', nb(n));
    const ajouter = mk('button'); ajouter.type = 'button'; ajouter.className = 'bouton petit'; ajouter.textContent = T.toutAjouter;
    ajouter.addEventListener('click', () => { listePartagee.forEach((id) => favoris.add(id)); try { localStorage.setItem('teufy-favoris', JSON.stringify([...favoris])); } catch {} majCoeurs?.(); majNbFav(); toast(T.ajoute); });
    const tout = mk('a'); tout.className = 'bouton contour petit'; tout.href = location.pathname; tout.textContent = T.voirAgenda;
    bandeau.append(titre, ajouter, tout);
    qs('.liste').before(bandeau);
  }
  // Panel tour 23 : même règle de moment que la couche de la loupe (quandOk) ; « jeudi » élargi = les 4 prochains jeudis (jourSem).
  const ctxQuand = { auj, jPlus, dow, vendredi, dimanche, maintenant, duree: DUREE };
  const dansQuand = (c) => {
    if (etat.quand === 'favoris') return favoris.has(c.dataset.id);
    if (etat.quand === 'liste') return listePartagee.has(c.dataset.id);
    // 28/11/2026 : « ce soir » comme le bloc Ce soir (pas de journée, pas de soirée finie)
    return quandOk({ j: c.dataset.jour, m: c.dataset.moment, d: debut(c), ...(c.dataset.fin ? { e: finC(c) } : {}) }, etat, ctxQuand);
  };
  // 24/11/2026 (directeur) : les événements de journée restent, mais bien séparés de la nuit (menu « Moment »).
  const momentOk = (c) => etat.moment === 'tout' || (c.dataset.moment || 'nuit') === etat.moment;
  const accesOk = (c) => {
    for (const a of etat.acces) {
      if (a === 'pres') { const d = distanceKm(c); if (d == null || d > RAYON) return false; } else if (!(c.dataset.acces || '').split(' ').includes(a)) return false;
    }
    return true;
  };
  let visibles = 0;
  // Affichage progressif : les premières soirées, puis « Voir plus » (pages courtes sur mobile, chargement léger).
  // Les filtres et la recherche portent toujours sur TOUTES les soirées ; seul l'affichage est étalé.
  const PAQ = matchMedia('(min-width: 980px)').matches ? 36 : 20;
  let limite = PAQ;
  const paginer = () => {
    const liste = qs('.liste'); if (!liste) return;
    const vis = [...liste.querySelectorAll('.carte')].filter((c) => !c.hidden);
    vis.forEach((c, i) => c.classList.toggle('plus-loin', i >= limite));
    cartes.filter((c) => c.hidden).forEach((c) => c.classList.remove('plus-loin'));
    liste.querySelectorAll('.jour').forEach((j) => { j.hidden = !j.querySelector('.carte:not([hidden]):not(.plus-loin)'); });
    let b = qs('.voir-plus');
    const reste = vis.length - limite;
    if (reste > 0) {
      if (!b) { b = mk('button'); b.type = 'button'; b.className = 'bouton contour voir-plus'; b.addEventListener('click', () => { limite += PAQ; paginer(); animerCartes(); ajusterStyles(); }); liste.after(b); }
      // panel tour 7 : plus de « 1 left » (lu comme une place restante) ; contrôle terrain 09/12 : b.hidden = false était tombé dans ce commentaire, le bouton ne revenait plus
      b.textContent = texteVoirPlus(langueCourte(), reste); b.hidden = false;
    } else if (b) b.hidden = true;
  };
  // Filtres gardés pour la session (23/11/2026, testeur agenda : Nice + Techno perdus après « retour » depuis une fiche).
  const CLE_FILTRES = `teufy-filtres:${location.pathname}`;
  // filtres d'avant une recherche tapée traduite en filtres (voir interpreter)
  const avantAuto = { fait: false };
  // Panel tour 7 (jeunes) : les filtres qu'une recherche tapée a posés (« techno toulon » → Var + Techno) ne sont plus gardés :
  // revenus à l'accueil, ils faisaient répondre « Aucune soirée » à « brodinski ». On garde ceux d'avant la recherche.
  const garderFiltres = () => { const f = avantAuto.fait ? avantAuto : etat; try { sessionStorage.setItem(CLE_FILTRES, JSON.stringify({ quand: f.quand, date: f.date, tri: etat.tri, prix: f.prix, moment: f.moment, ville: [...f.ville], style: [...f.style], acces: [...f.acces].filter((a) => a !== 'pres') })); } catch {} };
  // 28/11/2026 : date passée gardée = agenda vide
  const reprendreFiltres = () => { try { const f = JSON.parse(sessionStorage.getItem(CLE_FILTRES) || 'null'); if (!f) return false; if (f.quand === 'date' && (!f.date || f.date < auj)) { f.quand = 'tout'; f.date = ''; } if (f.quand === 'liste' && !listePartagee.size) f.quand = 'tout'; Object.assign(etat, { quand: f.quand || 'tout', date: f.date || '', tri: f.tri || 'date', prix: f.prix || 'tout', moment: f.moment || 'tout', ville: new Set(f.ville || []), style: new Set(f.style || []), acces: new Set(f.acces || []) }); return true; } catch { return false; } };
  // Bouton « Tout effacer » (23/11/2026, testeur agenda : il fallait remettre les 6 menus à zéro un par un).
  const filtresActifs = () => etat.quand !== 'tout' || etat.prix !== 'tout' || etat.moment !== 'tout' || etat.tri !== 'date' || etat.ville.size || etat.style.size || etat.acces.size || !!etat.q;
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.reinit-filtres')) return;
    Object.assign(etat, { quand: 'tout', date: '', tri: 'date', prix: 'tout', moment: 'tout', ville: new Set(), style: new Set(), acces: new Set(), q: '', qBrut: '' });
    compris = prixMaxTape = null; avantAuto.fait = reponseSeule = false; // B-01 (terrain 24/12)
    champs.forEach((c) => { c.value = ''; const x = c.parentElement.querySelector('.effacer'); if (x) x.hidden = true; });
    // 28/11/2026 : la recherche ne revient plus au rechargement (« ?q= » retiré de l'adresse).
    try { const u = new URL(location.href); if (u.searchParams.has('q')) { u.searchParams.delete('q'); history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash); } } catch {}
    appliquer();
  });
  const appliquer = () => {
    garderFiltres();
    qsa('.reinit-filtres').forEach((b) => { b.hidden = !filtresActifs(); });
    // Pendant une recherche ou avec des filtres, l'encadré « pas de soirée ce soir » de l'accueil n'a plus de sens.
    // Exception (panel tour 3) : seule une ville est choisie → les lieux ouverts de cette ville restent affichés.
    // Panel tour 4 : « monaco samedi » élargi à « Monaco » (rien samedi) remontait « Ouverts ce soir » et « Pas de soirée ce
    // soir » AVANT la réponse pour samedi. Pendant une recherche tapée, ce bloc du soir reste caché.
    qsa('.pcs-accueil').forEach((p) => { p.hidden = !!(etat.q || filtresActifs()); });
    if (etat.qBrut) document.querySelectorAll('.pcs-accueil').forEach((p) => { p.hidden = true; });
    const seuleVille = etat.ville.size && !etat.q && !etat.qBrut && etat.quand === 'tout' && etat.prix === 'tout' && etat.moment === 'tout' && !etat.style.size && !etat.acces.size;
    qsa('.pcs-accueil').forEach((p) => { if (!p.villes) return; if (seuleVille) p.hidden = !p.villes(etat.ville); else if (!etat.ville.size) p.villes(null); });
    limite = PAQ;
    visibles = 0;
    // Panel tour 4 : « rap nice » montrait Roller Disco (tech house, « rap » seulement dans ses mots-clés cachés) en 2e. Panel tour 24 :
    // une soirée a TOUS ses styles (classement et texte affiché, jamais les mots-clés cachés) ; le genre affiché qui correspond passe
    // en tête (trier, rangStyle), au lieu de ne garder que le style principal (Honey Club X Shafro perdu pour « shatta »).
    for (const c of cartes) {
      const p = c.dataset.prix === '' ? null : +c.dataset.prix;
      const ok = !(reponseSeule && etat.q) && !finies.has(c) && dansQuand(c)
        && texteOk(c)
        && (!etat.ville.size || etat.ville.has(c.dataset.ville))
        && styleOkRech(etat.style, (c.dataset.styles || '').split(' '), c.dataset.sv ?? texteVisible(c))
        && (etat.prix === 'tout' || (etat.prix === 'gratuit' ? p === 0 : p != null && p < 10))
        && prixDansMax(p, prixMaxTape)
        && momentOk(c) && accesOk(c);
      c.hidden = !ok;
      if (ok) visibles++;
      const d = distanceKm(c), span = c.querySelector('.distance');
      // terrain 12/12 : pas de distance sur une position approximative
      if (span) span.textContent = d == null || c.dataset.approx ? '' : `${d < 1 ? Math.round(d * 1000) + ' m' : kmLangue(d) + ' km'}`;
    }
    qsa('.liste .jour').forEach((j) => { j.hidden = !j.querySelector('.carte:not([hidden])'); });
    // Vue « Favoris » : un bouton pour envoyer sa liste à ses potes (un simple lien).
    let pl = qs('.partager-liste');
    let ailleurs = qs('.fav-ailleurs');
    const horsPage0 = etat.quand === 'favoris' ? [...favoris].filter((id) => !cartes.some((c) => c.dataset.id === id)) : [];
    // Contrôle terrain du 09/12/2026 (favori d'une soirée retirée compté et listé sans explication, « ♥ Benjamin biolay ») : les
    // favoris des autres pages sont confrontés à l'index des soirées en ligne ; une soirée absente n'est plus comptée et la liste
    // dit qu'elle n'est plus au programme.
    // terrain 12/12 : l'identifiant est sous « u » (o.id : tout favori en ligne était dit retiré)
    if (horsPage0.length) chargerIdsEnLigne(appliquer);
    const horsProgramme = IDS_EN_LIGNE.ids ? horsPage0.filter((id) => !IDS_EN_LIGNE.ids.has(id)) : [];
    const horsPage = horsPage0.filter((id) => !horsProgramme.includes(id));
    if ((horsPage.length || horsProgramme.length) && qs('.liste')) {
      if (!ailleurs) { ailleurs = mk('div'); ailleurs.className = 'fav-ailleurs'; qs('.liste').before(ailleurs); }
      const nomDe = (id) => favInfo[id]?.nom || id.replace(/-\d{4}-\d{2}-\d{2}(-\d+)?$/, '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
      const lienDe = (id) => favInfo[id]?.url || `${T.base}${T.langue && T.langue !== 'fr' ? T.langue + '/' : ''}soiree/${id}/`;
      ailleurs.replaceChildren(Object.assign(mk('p'), { textContent: T.favAilleurs || 'Tes autres favoris :' }), ...horsPage.map((id) => { const a = mk('a'); a.href = lienDe(id); a.textContent = `♥ ${nomDe(id)}`; return a; }), ...horsProgramme.map((id) => { const a = mk('a'); a.href = lienDe(id); a.className = 'fav-retiree'; a.textContent = `♥ ${nomDe(id)} (${PLUS_AU_PROGRAMME[langueCourte()] || PLUS_AU_PROGRAMME.fr})`; return a; }));
      ailleurs.hidden = false;
    } else if (ailleurs) ailleurs.hidden = true;
    if (etat.quand === 'favoris' && (visibles || horsPage.length) && qs('.liste')) {
      if (!pl) { pl = mk('button'); pl.type = 'button'; pl.className = 'bouton petit partager-liste'; pl.textContent = `↗ ${T.partagerListe}`;
        pl.addEventListener('click', async () => { const url = `${location.origin}${location.pathname}?liste=${[...favoris].slice(0, 60).join(',')}`;
          if (navigator.share) { try { await navigator.share({ title: 'Teufy', url }); return; } catch { return; } }
          try { await navigator.clipboard.writeText(url); toast(T.lienCopie); } catch { toast(url); } });
        qs('.liste').before(pl); }
      pl.hidden = false;
    } else if (pl) pl.hidden = true;
    const aucune = byId('aucune');
    // panel tour 19 : « museum »
    if (aucune) { aucune.hidden = visibles > 0 || !cartes.length; aucune.dataset.texte ??= aucune.textContent;
      const seulFav = etat.quand === 'favoris' && !favoris.size, sansFiltre = !filtresActifs();
      aucune.textContent = etat.q && !visibles ? `${(T.aucunRes || '').replace('{q}', etat.qBrut)}${RE_CULTURE.test(etat.q) ? ` ${texteSugg('culture', langueCourte())}` : ''}` : seulFav && T.aucunFav ? T.aucunFav : sansFiltre && aucune.dataset.vide ? aucune.dataset.vide : aucune.dataset.texte; }
    autresResultats(etat.qBrut || '', visibles);
    // 09/12/2026 (panel tour 8 : « No party for “xyzzy” yet. » puis rien) : sans aucun résultat, des pistes : Ce soir, toutes les
    // soirées (recherche effacée) et les styles les plus suivis.
    { let pi = byId('pistes-res'); const vide = !!(etat.q && !visibles && cartes.length && aucune);
      if (vide) {
        if (!pi) { pi = mk('p'); pi.id = 'pistes-res'; pi.className = 'liens-styles pistes-res'; aucune.after(pi); }
        const L = langueCourte(), P = PISTES_RECHERCHE[L] || PISTES_RECHERCHE.fr;
        pi.innerHTML = `<a class="bouton" href="${echap(lienLang('ce-soir/'))}">${echap(P[0])}</a><a class="bouton contour" href="${echap(lienLang(''))}#agenda" data-toutes>${echap(P[1])}</a>${[['soirees-techno/', 'Techno'], ['soirees-house/', 'House'], ['soirees-rap/', P[2]], ['soirees-latino/', P[3]]].map(([u, n]) => `<a class="puce" href="${echap(lienLang(u))}">${echap(n)}</a>`).join('')}${pistesPages(L).map(([u, n]) => `<a class="puce" href="${echap(lienLang(u))}">${echap(n)}</a>`).join('')}`;
        pi.querySelector('[data-toutes]')?.addEventListener('click', (e) => { if (!qs('.reinit-filtres')) return; e.preventDefault(); qs('.reinit-filtres').click(); byId('agenda')?.scrollIntoView(); });
        pi.hidden = false;
      } else if (pi) pi.hidden = true; }
    // rubrique qui répond (« after », « bar ouvert ») : en tête, avant les soirées
    try {
      const qn = etat.qBrut ? norm(etat.qBrut).replace(/[^a-z0-9]+/g, ' ').trim() : '';
      const r = qn ? pisteRecherche(qn, langueCourte()) : null;
      // Panel tour 23 (même réponse que la couche) : « is Teufy a scam? », « kids », « spectacle cabaret » : phrase honnête + pages.
      const h = qn ? pistesHonnetes(qn, langueCourte()) : null;
      const liens = [...(r ? [[r.u, r.n]] : []), ...(h ? h.pages.filter(([u]) => !r || u !== r.u) : [])];
      let b = byId('rac-res'); const liste = qs('.liste');
      if (liens.length && liste) {
        if (!b) { b = mk('p'); b.id = 'rac-res'; b.className = 'rac-res'; }
        // Panel tour 24 (curieux : « what to do with kids in Nice » : la phrase honnête était dans la liste, sous 33 soirées, à 5 700 px) :
        // juste après « Compris », sinon juste avant la liste, jamais dedans.
        { const cp = qs('.compris'), au = byId('aucune');
          // Panel tour 27 (curieux : « museum » : « Activities → » avant « No party for “museum” yet… » ; « is Teufy a scam? » : bonne réponse
          // suivie de « No party for “is Teufy a scam?” yet ») : la phrase d'abord, puis le bouton ; une réponse dédiée remplace « Aucune soirée ».
          if (au && !visibles && h?.info) au.hidden = true;
          if (au && !au.hidden && au.parentElement === liste.parentElement) au.after(b); else if (cp && !cp.hidden && cp.parentElement === liste.parentElement) cp.after(b); else liste.before(b); }
        const fl = DE.dir === 'rtl' ? '←' : '→';
        b.replaceChildren(...(h?.info ? [Object.assign(mk('span'), { className: 'rac-info', textContent: h.info })] : []), ...liens.map(([u, n], i) => { const a = mk('a'); a.className = i ? 'bouton contour' : 'bouton'; a.href = `${lienLang(u)}`; a.textContent = `${n} ${fl}`; return a; })); b.hidden = false;
      } else if (b) b.hidden = true;
      // panel tour 30
      { const sp = [...qsa('section.bloc-large')].find((x) => x.querySelector('.code-promo')); if (sp) sp.hidden = promosACacher({ q: etat.q, visibles, honnete: h, seule: reponseSeule }); }
      // panel tour 28 : même réponse que la couche, en tête
      teteReponse();
    } catch {}
    // Vue Favoris : les favoris des autres pages comptent aussi (23/11 : « 0 soirées » affiché à côté de favoris listés plus bas).
    const nbVus = visibles + (typeof horsPage !== 'undefined' ? horsPage.length : 0);
    qsa('.nb-res').forEach((p) => { p.dataset.base = p.textContent = etat.q ? (!visibles ? '' : accordResultats((T.resultats || '').replace('{n}', visibles).replace('{q}', etat.qBrut), visibles)) : cartes.length ? nb(etat.quand === 'favoris' ? nbVus : visibles) : ''; });
    qsa('.ouvrir-filtres .compte, .voir-n').forEach((b) => { b.textContent = cartes.length ? (b.classList.contains('voir-n') ? accordSoirees(visibles, T.voirN1, T.voirN, langueCourte()) : visibles) : ''; });
    majNbRes();
    majBoutons();
    remettreAutres();
    trier();
    marquerAutreStyle();
    rangerAutres();
    paginer();
    qsa('.liste .jour').forEach((j) => suggerer(j.querySelector('.grille'), j.dataset.jour === auj && !j.hidden && etat.tri === 'date' ? j.querySelectorAll('.carte:not([hidden]):not(.plus-loin)').length : 0));
    jourCourts();
    completerRangees();
    majCompris();
    ajusterStyles();
    animerCartes();
  };
  // Panel tour 25 (« rap nice » : 2e carte « ÉLECTRO · CLUB » sans explication) : une soirée gardée par son classement mais affichée d'un
  // autre style le dit sur sa carte, comme dans la couche (texteAutreStyle). Le texte cherché de la carte est lu avant (jamais ce marqueur).
  function marquerAutreStyle() {
    for (const c of cartes) { const g = c.querySelector('.genre:not(.autre-style)'); if (!g) continue; let m = c.querySelector('.autre-style');
      const t = c.hidden ? '' : texteAutreStyle(etat.style, (c.dataset.styles || '').split(' '), g.textContent, langueCourte(), c.querySelector('h3')?.textContent || '', compris?.c?.lu);
      if (!t) { m?.remove(); continue; }
      texteVisible(c); if (!m) { m = Object.assign(mk('p'), { className: 'genre autre-style' }); g.after(m); } m.textContent = t.replace(/\s*[(（].*$/, ''); }
  }
  // Panel tour 26 (curieux : « hip hop tonight », « live music tonight ») : pendant une recherche par style, les soirées marquées « Autre
  // style annoncé » passent en fin de liste, sous « Autres idées », quand des soirées du style sont montrées ; remises à leur place ensuite.
  const placesAutres = new Map(); let blocAutres = null;
  function remettreAutres() { for (const [c, m] of placesAutres) m.replaceWith(c); placesAutres.clear(); blocAutres?.remove(); blocAutres = null; }
  function rangerAutres() {
    remettreAutres();
    const liste = qs('.liste'); if (!liste || etat.tri !== 'date' || !etat.style.size) return;
    const vis = cartes.filter((c) => !c.hidden), autres = vis.filter((c) => c.querySelector('.autre-style'));
    if (!autres.length || autres.length === vis.length) return;
    blocAutres = Object.assign(mk('section'), { className: 'jour autres-idees' });
    blocAutres.append(Object.assign(mk('h2'), { textContent: (AUTRES_IDEES[langueCourte()] || AUTRES_IDEES.fr).replace(/\s*[:：]\s*$/, '') }), Object.assign(mk('div'), { className: 'grille' }));
    liste.append(blocAutres);
    for (const c of autres) { const m = document.createComment('autre'); c.replaceWith(m); placesAutres.set(c, m); blocAutres.lastChild.append(c); }
    if (!etat.q) qsa('.nb-res').forEach((p) => { p.textContent = nb(vis.length - autres.length); }); // B-05
  }
  // Tri : par date (groupé par jour, comme la page), ou en une seule liste par prix ou par soirées les plus attendues.
  const places = new Map();
  let grilleTri = null;
  function trier() {
    const liste = qs('.liste'); if (!liste) return;
    if (etat.tri === 'date') {
      liste.querySelectorAll('.jour .grille').forEach((g) => { const cs = [...g.children].filter((c) => c.classList.contains('carte')); if (cs.length < 2) return;
        cs.forEach((c, i) => { if (c.dataset.rang === undefined) c.dataset.rang = i; });
        const ordre = ordreRecherche(cs.map((c) => ({ c, sans: !!c.querySelector('.affiche.sans'), rang: +c.dataset.rang, st: rangStyle(etat.style, (c.dataset.styles || '').split(' '), c.querySelector('.genre')?.textContent || '') + rangClub(norm(etat.qBrut || ''), (c.__ql ??= [...(c.querySelector('.infos') || c).querySelectorAll('*')].filter((e) => !e.children.length).map((e) => e.textContent).join(' ')), clubsConnus()) })), !!etat.q).map((x) => x.c);
        if (ordre.some((c, i) => c !== cs[i])) { let ref = cs[0].previousElementSibling; for (const c of ordre) { if (ref) ref.after(c); else g.prepend(c); ref = c; } } });
      if (!grilleTri) return;
      for (const [c, marque] of places) marque.replaceWith(c);
      places.clear(); grilleTri.remove(); grilleTri = null;
      liste.querySelectorAll('.jour').forEach((j) => { j.hidden = !j.querySelector('.carte:not([hidden])'); });
      return;
    }
    if (!grilleTri) {
      grilleTri = Object.assign(mk('div'), { className: 'grille grille-triee' });
      liste.prepend(grilleTri);
      for (const c of cartes) { const m = document.createComment('carte'); c.replaceWith(m); places.set(c, m); }
    }
    const prix = (c) => (c.dataset.prix === '' ? Infinity : +c.dataset.prix), buzz = (c) => +(c.dataset.buzz || 0);
    const ordre = [...cartes].sort(etat.tri === 'prix' ? (a, b) => prix(a) - prix(b) || debut(a) - debut(b) : (a, b) => buzz(b) - buzz(a) || debut(a) - debut(b));
    grilleTri.append(...ordre);
    liste.querySelectorAll('.jour').forEach((j) => { j.hidden = true; });
  }
  document.addEventListener('change', (e) => {
    const i = e.target.closest('.choix-date input'); if (!i) return;
    etat.date = i.value; etat.quand = i.value ? 'date' : 'tout';
    qsa('.choix-date input').forEach((x) => { x.value = i.value; });
    if (!feuille) i.closest('details')?.removeAttribute('open');
    appliquer();
  });
  const majBoutons = () => qsa('.filtres .groupe').forEach((g) => {
    const f = g.dataset.filtre;
    g.querySelectorAll('button').forEach((b) => {
      const actif = MULTI.has(f) ? (b.dataset.v === 'tout' ? !etat[f].size : etat[f].has(b.dataset.v)) : etat[f] === b.dataset.v;
      b.classList.toggle('actif', actif);
      b.setAttribute('aria-pressed', actif);
    });
    // Résumé du choix dans le titre du menu (« Nice, Cannes », « Techno +2 »…).
    const choix = g.closest('details')?.querySelector('.choix');
    if (choix) {
      const pt = g.dataset.filtre === 'prix' && prixMaxTape && etat.prix === 'tout', actifs = pt ? [pucePrix(langueCourte(), prixMaxTape)] : [...g.querySelectorAll('button.actif')].map((b) => b.textContent.trim());
      choix.textContent = g.dataset.filtre === 'quand' && etat.quand === 'date' ? new Intl.DateTimeFormat(T.locale, { day: 'numeric', month: 'short' }).format(new Date(etat.date + 'T12:00:00Z')) : actifs.length > 2 ? `${actifs[0]} +${actifs.length - 1}` : actifs.join({ zh: '、', ar: '، ' }[langueCourte()] || ', ');
      g.closest('details').classList.toggle('filtre-actif', g.dataset.filtre === 'tri' ? etat.tri !== 'date' : g.dataset.filtre === 'quand' ? etat.quand !== 'tout' : pt || !g.querySelector('button[data-v="tout"].actif'));
    }
  });
  const demanderPosition = () => new Promise((ok) => {
    if (!navigator.geolocation) { toast(T.geoImpossible); ok(false); return; }
    // tout de suite : la demande d'autorisation peut rester sans réponse
    if (T.geoAttente) toast(T.geoAttente);
    navigator.geolocation.getCurrentPosition((p) => { position = { lat: p.coords.latitude, lng: p.coords.longitude }; ok(true); }, (e) => { toastLong(erreurGeo(e)); ok(false); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  });
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('.filtres .groupe button'); if (!b) return;
    const f = b.closest('.groupe').dataset.filtre, v = b.dataset.v;
    // l'utilisateur reprend la main sur les filtres
    avantAuto.fait = false; compris = null;
    if (MULTI.has(f)) {
      if (v === 'tout') etat[f].clear();
      else if (etat[f].has(v)) etat[f].delete(v);
      else {
        if (v === 'pres' && !position && !(await demanderPosition())) return;
        etat[f].add(v);
      }
    } else { etat[f] = v; if (!feuille) b.closest('details')?.removeAttribute('open'); }
    appliquer();
    // 09/12/2026 (panel tour 10 : après « Techno », le haut de l'écran gardait « À la une » non filtré, il fallait défiler pour
    // voir une soirée techno) : une pastille rapide de style ou de ville amène la rangée des filtres en haut de l'écran ; les
    // soirées filtrées suivent juste dessous, au premier écran.
    if (b.closest('.rapides') && v !== 'tout') allerFiltres();
  });
  function allerFiltres() {
    requestAnimationFrame(() => {
      const r = qs('.agenda .rapides'), c = cartes.find((x) => !x.hidden && x.offsetParent !== null);
      if (r && c && c.getBoundingClientRect().top > innerHeight * 0.7) r.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
  }
  // Menus déroulants des filtres : un seul ouvert à la fois, fermés par un clic ailleurs ou Échap.
  document.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!d.matches?.('details.filtre') || !d.open || feuille) return;
    qsa('details.filtre[open]').forEach((x) => { if (x !== d) x.removeAttribute('open'); });
    // 23/11/2026 (testeur visuel, tablette) : la liste sortait de l'écran (« Trier » de -55 px à 339 px) : on la recale.
    const p = d.querySelector(':scope>.groupe'); if (!p) return;
    p.style.translate = '';
    const r = p.getBoundingClientRect(), W = DE.clientWidth;
    const dx = r.right > W - 12 ? W - 12 - r.right : r.left < 12 ? 12 - r.left : 0;
    // 03/12/2026 (contrôle terrain, tablette 768 px) : un menu resté ouvert (choix multiples) recouvrait le titre « Trier » de la
    // ligne suivante : toucher « Trier » cochait « Tous les sons ». La liste descend sous les titres qu'elle recouvrirait.
    const r2 = p.getBoundingClientRect(); let dy = 0;
    for (const s of qsa('details.filtre>summary')) {
      if (d.contains(s)) continue;
      const q = s.getBoundingClientRect();
      if (q.width && q.left < r2.right + dx && q.right > r2.left + dx && q.top < r2.bottom && q.bottom > r2.top) dy = Math.max(dy, q.bottom + 8 - r2.top);
    }
    if (dx || dy) p.style.translate = `${Math.round(dx)}px ${Math.round(dy)}px`;
  }, true);
  document.addEventListener('click', (e) => { if (feuille || e.target.closest('details.filtre')) return; qsa('details.filtre[open]').forEach((x) => x.removeAttribute('open')); });
  // Échap ferme le filtre ouvert et rend le focus à son titre (27/11/2026, audit d'accessibilité : le focus se perdait).
  addEventListener('keydown', (e) => { if (e.key !== 'Escape' || feuille) return; qsa('details.filtre[open]').forEach((x) => { const dedans = x.contains(document.activeElement); x.removeAttribute('open'); if (dedans) x.querySelector('summary')?.focus(); }); });

  // --- Recherche -------------------------------------------------------------------------------------------
  const champs = [...qsa('.recherche input')];
  // 09/12/2026 (contrôle terrain) : sur téléphone l'exemple du champ était coupé au milieu d'un mot (« …artiste, lie ») :
  // exemple court (data-ph-court) sous 480 px, l'exemple complet au-delà.
  const mqCourt = matchMedia('(max-width:480px)'), exempleCourt = () => champs.forEach((c) => { if (!c.dataset.phCourt) return; c.dataset.phLong ??= c.placeholder; c.placeholder = mqCourt.matches ? c.dataset.phCourt : c.dataset.phLong; });
  exempleCourt(); mqCourt.addEventListener?.('change', exempleCourt);
  const aucuneP = byId('aucune'); if (aucuneP) aucuneP.dataset.texte = aucuneP.textContent;
  let minuteur = 0;
  const qSansIntention = (q) => sansMotsIntention(q, [...cartes.map((k) => k.dataset.q), ...(INDEX || []).map((x) => x.q)])?.q ?? q;
  const chercher = (v, source) => {
    // panel tour 24 : « le 109 », « jdt » ; tour 29 : « billet brodinski »
    etat.qBrut = v.trim(); etat.q = qSansIntention(aliasRech(norm(v)));
    champs.forEach((c) => { if (c !== source) c.value = v; const x = c.parentElement.querySelector('.effacer'); if (x) x.hidden = !v; });
    clearTimeout(minuteur);
    minuteur = setTimeout(lancerRecherche, 120);
  };
  function lancerRecherche() {
    clearTimeout(minuteur); minuteur = 0;
    if (cartes.length) { interpreter(); appliquer(); }
    // la phrase d'origine (même entièrement convertie en filtres)
    const u = new URL(location.href); if (etat.qBrut) u.searchParams.set('q', etat.qBrut); else u.searchParams.delete('q');
    history.replaceState(null, '', u);
  }
  // Entrée ou « Rechercher » (panel tour 7, « monaco samedi » : « Rien d'exact… » restait au-dessus de l'écran, 3e tour) : la
  // recherche est appliquée tout de suite, PUIS on défile jusqu'au premier message ou résultat visible (rubrique, « compris »,
  // « aucune soirée », liste), une fois la page remise en place (avant : défilement calculé avant la mise à jour de la liste).
  function allerResultats() {
    if (minuteur) lancerRecherche();
    requestAnimationFrame(() => {
      // Panel tour 22 : plus de liste de saisie (« appuie sur Entrée ») restée ouverte ; lieux en tête quand la phrase cherche un lieu.
      document.querySelectorAll('.sugg').forEach((p) => { p.hidden = true; });
      allerVersLieux = Date.now();
      allerReponse(); garderReponse();
    });
  }
  // Panel tour 24 (curieux : « kids », « jazz concert » arrivaient sur le pied de page, « museum » laissait la phrase honnête au-dessus de
  // l'écran) : le PREMIER bloc visible de la réponse dans l'ordre de la page (lieux en tête, « Compris », piste, message, liste), jamais un
  // bloc placé plus bas. Rappelé une fois quand les lieux arrivent (chargement de l'index), dans les 4 s qui suivent Entrée.
  function premierBlocReponse() {
    const vus = ['#reponse-res', '#autres-res.en-tete', '.compris', '#rac-res', '#aucune', '.liste'].map((x) => qs(x)).filter((e) => e && !e.hidden && e.offsetParent !== null);
    return vus.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0] || null;
  }
  // Panel tour 31 (autres : après Entrée, le lecteur d'écran repartait du haut) : le focus va sur la réponse, sans défiler une 2e fois.
  function allerReponse() { const b = premierBlocReponse(); if (!b) return; b.scrollIntoView({ behavior: 'auto', block: 'start' }); if (!b.hasAttribute('tabindex')) b.tabIndex = -1; if (document.activeElement !== b) b.focus({ preventScroll: true }); }
  // Panel tour 29 (curieux : la réponse, juste, finissait sous l'en-tête qui grandissait après le défilement) : pendant 4 s après Entrée
  // ou un lien ?q=, si l'en-tête change de hauteur, on revient sur la réponse (sauf si la personne a défilé elle-même).
  function garderReponse() {
    const h = qs('main .hero'); if (!h || !window.ResizeObserver) return;
    let hh = h.offsetHeight, bouge = false; const stop = () => { bouge = true; };
    addEventListener('wheel', stop, { once: true, passive: true }); addEventListener('touchmove', stop, { once: true, passive: true });
    const ro = new ResizeObserver(() => { if (bouge || h.offsetHeight === hh) return; hh = h.offsetHeight; requestAnimationFrame(allerReponse); });
    ro.observe(h); setTimeout(() => ro.disconnect(), 4000);
  }
  // --- Recherche en langage naturel : « soirée techno ce soir à Cannes », « gratuit demain Nice », « rap samedi Toulon ».
  // Si la phrase ne correspond telle quelle à aucune soirée, elle est traduite en filtres (quand, ville, style, prix,
  // accès) ; s'il n'y a rien d'exact, on élargit pas à pas et on montre les soirées les plus proches, en le disant.
  // dictionnaire partagé avec la couche de la loupe (comprendreRecherche, panel tour 23)
  const SYN = { ...SYN_RECHERCHE };
  const restaurer = () => { if (!avantAuto.fait) return; Object.assign(etat, { quand: avantAuto.quand, date: avantAuto.date, prix: avantAuto.prix, moment: avantAuto.moment, ville: new Set(avantAuto.ville), style: new Set(avantAuto.style), acces: new Set(avantAuto.acces) }); avantAuto.fait = false; };
  const sauverAvant = () => { Object.assign(avantAuto, { fait: true, quand: etat.quand, date: etat.date, prix: etat.prix, moment: etat.moment, ville: [...etat.ville], style: [...etat.style], acces: [...etat.acces] }); };
  const compte = () => cartes.filter((c) => { const p = c.dataset.prix === '' ? null : +c.dataset.prix; return !finies.has(c) && dansQuand(c) && texteOk(c) && (!etat.ville.size || etat.ville.has(c.dataset.ville)) && styleOkRech(etat.style, (c.dataset.styles || '').split(' '), c.dataset.sv ?? texteVisible(c)) && (etat.prix === 'tout' || (etat.prix === 'gratuit' ? p === 0 : p != null && p < 10)) && prixDansMax(p, prixMaxTape) && momentOk(c) && accesOk(c); }).length;
  let compris = null;
  // Panel tour 22 : prix maximum tapé (« moins de 30 euros ») : un vrai filtre, jamais retiré quand la recherche s'élargit.
  let prixMaxTape = null;
  // Lieux, artistes et villes qui correspondent à la recherche (« bisous bisous » → la fiche du club), même quand
  // aucune soirée ne correspond. Index : site/recherche.json (généré avec le site).
  // 20/11/2026 : le site charge app.min.js ; l'ancien sélecteur (« app.js ») ne le trouvait pas, et l'index de recherche était
  // demandé à côté de la page (introuvable dans /en/, /es/… : « autres résultats » absents hors du français).
  const RACINE = (qs('script[src*="site/app"]')?.src || '').replace(/site\/app(\.min)?\.js.*$/, '');
  const LANGUE = DE.lang || 'fr', PRE = LANGUE.startsWith('fr') ? '' : `${LANGUE.slice(0, 2)}/`;
  let INDEX = null, dernierQ = null;
  // Panel tour 23 : statut d'un lieu de l'index ce soir (horaires publiés h, saison sa, soirées so) : même calcul que les fiches.
  const instantLieux = instantParis(maintenant);
  const statutIndex = (x) => (x && (x.h || x.sa || x.so) ? statutLieu({ plages: x.h && x.h.length ? x.h : null, saison: x.sa === 1 ? true : x.sa || null, soir: (x.so || []).find((y) => y[0] === auj) || null }, instantLieux) : { cls: '' });
  const texteStatutIndex = (pi, x, L) => { if (x?.ro) return texteReouvre(x.ro, L, T.locale); const pr = texteProchaineLieu(x, auj, L, T.locale);
    // panel tour 29 : un autre jour demandé (« sabato ») : jamais le statut de ce soir
    if (pi?.jour) return pr;
    // Contrôle terrain 09/12 (loupe « Kosma », « High Club » : type et ville seulement, sans ouvert / fermé) : recherche par nom, le
    // statut est calculé comme sur la fiche (lieu avec horaires, saison ou soirées) ; sans aucune de ces données, rien n'est deviné.
    if (!pi.statuts?.size) { const s0 = x && (x.h || x.sa || x.so) ? statutIndex(x) : null; if (!s0 || !s0.cls) return pr; const t0 = texteStatutLieu(s0, T, L);
      const t1 = s0.cls === 'bientot' && s0.fin != null && s0.fin < 2880 ? `${t0} – ${heureLangue(heureFin(s0.fin), L)}` : t0; return s0.cls === 'soiree' || !pr ? t1 : `${t1} · ${pr}`; }
    const st = pi.statuts.get(x) || (x && (x.h || x.sa || x.so) ? statutIndex(x) : null);
    if (!st || !st.cls) return [texteCouche('sansHoraire', L), pr].filter(Boolean).join(' · ');
    // panel tour 24 : « Ouvre ce soir à 23h – 2h » quand l'heure de fermeture est publiée
    const t = texteStatutLieu(st, T, L);
    const t2 = st.cls === 'bientot' && st.fin != null && st.fin < 2880 ? `${t} – ${heureLangue(heureFin(st.fin), L)}` : t;
    // panel tour 25 : la prochaine soirée du lieu à côté de son statut
    return st.cls === 'soiree' || !pr ? t2 : `${t2} · ${pr}`; };
  let nomsClubs = null; const clubsConnus = () => (nomsClubs ||= INDEX ? nomsClubsIndex(INDEX) : null);
  // Panel tour 24 : « on sort ce soir » sans soirée ce soir : les lieux ouverts ce soir (ville tapée, sinon Nice d'abord), en tête.
  // Panel tour 25 (« hip hop tonight » : 8 bars de Nice sans rapport en tête) : un style tapé, ce sont des soirées de ce style ; les lieux
  // ne passent en tête que si un mot de lieu est tapé (« club techno ce soir »), jamais des bars au hasard.
  // Panel tour 29 (jeunes : « pas cher ce soir » → des bars sans prix publié) : un prix demandé (pas cher, gratuit, maximum) : pas de lieux.
  const intentionSoir = (q, quand, raison, nbSoirees) => (quand === 'soir' && (!nbSoirees || raison === 'date') && !styleTape(q, { auj, jPlus, dow }) ? (prixTape(q, { auj, jPlus, dow }) ? null : { ...intentionLieu(`${q} bar club`), soiree: false, ceSoir: true }) : null);
  // Panel tour 26 : les lieux montrés pour la phrase (mêmes que le bloc « Lieux ») : un mot qu'ils satisfont n'est pas « absent ».
  function lieuxCompris(q) { try { const it = INDEX ? intentionLieu(q) : null; return it ? lieuxPourIntention(INDEX, it, q, 8, statutIndex).lieux : []; } catch { return []; } }
  async function autresResultats(qBrut, visibles) {
    const q = aliasRech(norm(qBrut).replace(/[^a-z0-9]+/g, ' ').trim());
    if (q === dernierQ) return; dernierQ = q;
    let bloc = byId('autres-res');
    if (!q || q.length < 3) { if (bloc) bloc.hidden = true; nbLieuxTete = 0; majNbRes(); organisateursListe(''); return; }
    const avaitIndex = !!INDEX;
    try { INDEX ||= indexSaison(await (await fetch(`${RACINE}site/recherche.json`)).json(), auj); } catch { return; }
    // panel tour 24 : les soirées en boîte d'abord, dès que les noms des clubs sont connus
    if (!avaitIndex && RE_T_CLUB.test(` ${q} `)) trier();
    if (q !== dernierQ) return;
    // Panel tour 18 (concurrents : « gay bar » validé répondait « Aucune soirée » sans les 5 lieux LGBTQ+ sourcés, que les suggestions
    // sous le champ trouvaient) : même lecture que les suggestions (« bar » général retiré à côté de « gay », mot LGBTQ+ entier).
    const tous = q.split(' '), mots = motsRecherche(tous), generaux = tous.filter((m) => !mots.includes(m));
    const horsType = (x) => +generaux.some((g) => !norm(x.d || '').includes(g.replace(/s$/, '')));
    // terrain 19/12 (AG-04 : « rap » trouvait Saint-Raphaël) : un mot de moins de 4 lettres est cherché entier
    const a = (x, m) => (RE_LGBT.test(m) ? motLgbtEntier(x.q, m) : m.length < 4 ? ` ${x.q} `.includes(` ${m} `) : x.q.includes(m));
    // Les correspondances exactes d'abord (23/11/2026 : « Cannes » proposait d'abord des lieux de Cagnes-sur-Mer).
    const exacts = INDEX.filter((x) => mots.every((m) => a(x, m)));
    // Panel tour 22 (jeunes : « bar lgbt nice » + Entrée mettait les lieux 8 400 px plus bas ; « bar ouvert tard Cannes » n'en montrait
    // aucun) : une phrase qui cherche un lieu (bar, boîte, resto…) donne les lieux de ce type et de cette ville, EN TÊTE des résultats.
    const c0 = comprendreRecherche(q, { jPlus, dow }), it = intentionLieu(q) || intentionSoir(q, c0.quand, compris?.raison, visibles && !(compris && compris.raison === 'date') ? visibles : 0);
    const parIntention = it ? lieuxPourIntention(INDEX, it, intentionLieu(q) ? q : '', 8, statutIndex) : { lieux: [], repli: false, statuts: new Map() };
    const enTete = !!(parIntention.lieux.length && !it.soiree);
    const trouves = parIntention.lieux.length ? parIntention.lieux : ordreFermes((exacts.length ? exacts : INDEX.filter((x) => mots.every((m) => contient(netRech(`${x.n} ${x.d}`), m)))).filter((x) => !lieuHorsSujet(x, q)).sort((x, y) => rangNom(x.n, q) - rangNom(y.n, q) || horsType(x) - horsType(y)), auj).slice(0, 6);
    nbLieuxTete = enTete ? trouves.length : 0; majNbRes();
    organisateursListe(q);
    // Index chargé après la lecture de la phrase (arrivée avec ?q=) : la phrase honnête tient compte des lieux montrés.
    if (compris?.c && compris.raison === 'mots' && !compris.sansFiltres) { const h = textePasCeSoir(compris.c, compris.raison, langueCourte()) || texteSansMot(compris.c, compris.raison, langueCourte(), enTete ? trouves : [], etat.qBrut); if (h !== compris.honnete) { compris.honnete = h; majCompris(); } }
    // 08/12/2026 (panel tour 5) : un seul message « aucune soirée », puis ce que Teufy propose à la place (dessous).
    if (!bloc) { bloc = mk('div'); bloc.id = 'autres-res'; bloc.className = 'autres-res';
      const aucune = byId('aucune'); if (aucune) aucune.after(bloc); else qs('.liste')?.before(bloc); }
    if (!bloc) return;
    bloc.hidden = !trouves.length;
    bloc.classList.toggle('en-tete', enTete);
    // En tête : avant la rubrique, le « Compris » et la liste (jamais dans la liste, où se trouve « Aucune soirée » sur l'accueil).
    if (enTete) { const liste = document.querySelector('.liste'); const ref = liste && [...liste.parentElement.children].find((e) => e.id === 'rac-res' || e.classList.contains('compris') || e === liste); if (ref && ref !== bloc) ref.before(bloc); }
    else { const aucune = byId('aucune'), liste = qs('.liste');
      // Panel tour 26 : des festivals hors saison seulement (« jazz » en décembre) : après les soirées à venir, jamais avant.
      if (visibles && liste && trouves.length && trouves.every((x) => festivalHorsSaison(x, auj))) { if (liste.nextElementSibling !== bloc) liste.after(bloc); }
      else if (aucune && bloc.previousElementSibling !== aucune) aucune.after(bloc); }
    const titreBloc = parIntention.repli ? texteCouche('restosA', langueCourte()).replace('{v}', it.villeNom) : enTete && !intentionLieu(q) ? (T.suggOuverts || texteCouche('lieux', langueCourte())) : enTete ? texteCouche('lieux', langueCourte()) : visibles ? (T.aussi || 'Aussi sur Teufy') : (T.pasDeSoireeMais || 'Pas de soirée à venir, mais sur Teufy');
    const lienAutre = (x) => `<a class="autre${x.i ? ' avec-vignette' : ''}${x.ro ? ' couche-ferme' : ''}" href="${RACINE}${PRE}${x.u}">${x.i ? `<img class="couche-vignette" src="${RACINE}${x.i}" alt="" width="40" height="50" loading="lazy" decoding="async">` : ''}<b>${nomIndex(x.n, langueCourte()).replace(/[<>&]/g, '')}</b><small>${[descIndex(x.d, langueCourte()), texteStatutIndex(parIntention, x, langueCourte()), texteSaisonFestival(x, auj, langueCourte(), T.locale), motTrouveCache(mots, norm(`${x.n} ${x.d}`), x.q)].filter(Boolean).join(' · ').replace(/[<>&]/g, '')}</small><span aria-hidden="true">${flecheLecture()}</span></a>`;
    // Panel tour 28 : trois états (ouvert, fermé d'après les horaires publiés, inconnu) ; sans ville tapée, un groupe par ville.
    const eo = parIntention.lieux.length ? etatOuvertureLieux(trouves, parIntention, it) : {}, phraseOuv = texteOuvertureLieux(eo, langueCourte());
    const grpV = parIntention.parVille && trouves === parIntention.lieux ? groupesVille(trouves) : [];
    bloc.innerHTML = !trouves.length ? '' : grpV.length > 1 ? grpV.map(([v, l], i) => `<p class="pied-titre"${i ? ' style="margin-top:14px"' : ''}>${echap(`${titreBloc} · ${v}`)}</p><div class="autres-liste">${l.map(lienAutre).join('')}</div>`).join('')
      : `<p class="pied-titre">${echap(titreBloc)}</p>${phraseOuv ? `<p class="rac-info">${echap(phraseOuv)}</p>` : ''}<div class="autres-liste">${trouves.map(lienAutre).join('')}</div>`;
    try { teteReponse(); } catch {}
    if (allerVersLieux && Date.now() - allerVersLieux < 4000) { allerVersLieux = 0; requestAnimationFrame(allerReponse); }
  }
  let allerVersLieux = 0, nbLieuxTete = 0;
  // Panel tour 27 (organisateurs, 3e tour : « panda events » + Entrée : 3 soirées sans raison visible, alors que la couche l'écrit) : sur les
  // cartes de la liste complète, la même ligne « Organisé par X » (texteOrganise) quand les mots tapés sont dans le nom de l'organisateur.
  let ORGS = null;
  async function organisateursListe(q) {
    if (!q) { qsa('.orga-rech').forEach((e) => e.remove()); return; }
    try { ORGS ||= new Map((await (await fetch(`${RACINE}site/recherche-soirees.json`)).json()).filter((x) => x && x.u && x.o).map((x) => [x.u, x])); } catch { ORGS ||= new Map(); }
    for (const c of cartes) { c.querySelector('.orga-rech')?.remove(); const x = !c.hidden && q ? ORGS.get(c.dataset.id) : null; const t = x ? texteOrganise(x, q, langueCourte()) : '';
      // Style posé ici (la feuille de style masque .quand-long dans la liste) ; le lot pages peut le reprendre dans site/style.css (.orga-rech).
      if (t) { const e = Object.assign(mk('p'), { className: 'orga-rech', textContent: t }); e.style.cssText = 'margin:2px 0 4px;font-size:0.8125rem;font-weight:700;opacity:.85'; c.querySelector('h3')?.after(e); } }
  }
  // Compteur au-dessus des résultats : « 5 lieux · 12 soirées » quand des lieux sont montrés en tête (panel tour 24).
  // Panel tour 27 (jeunes : « bar lgbt nice » : « 4 lieux · 35 soirées », les 35 soirées sans rapport) : soirées élargies (pistes) non comptées.
  function majNbRes() { const pistes = !!(compris?.raison && !['ville-precise', 'filtres'].includes(compris.raison)); qsa('.nb-res').forEach((p) => { const b = p.dataset.base ?? p.textContent; p.textContent = texteCompteurTete(langueCourte(), etat.qBrut ? nbLieuxTete : 0, b, pistes); }); }
  // --- Suggestions instantanées sous le champ (08/12/2026, directeur : « je cherchais où manger après Bisous Bisous, pas
  // facile ni intuitif, 5 min pour trouver ») : dès 2 lettres, sans appuyer sur Entrée, une liste juste sous le champ :
  // raccourcis (manger tard, afters, ce soir…), lieux (avec « Manger en sortant » pour un club), soirées qui correspondent.
  // 08/12/2026 (panel critique : « festival », « restaurant », « club » ne proposaient pas la page de la rubrique) : une
  // recherche qui nomme une rubrique la propose en premier, et Entrée y mène directement (raccourciSeul). Libellés en 6 langues.
  const RACCOURCIS = raccourcisRecherche(langueCourte());
  const echapper = (x) => String(x).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  let jetonSugg = 0;
  async function suggestions(champ) {
    const boite = champ.closest('.recherche'); if (!boite) return;
    let panneau = boite.querySelector('.sugg');
    const q = aliasRech(norm(champ.value).replace(/[^a-z0-9]+/g, ' ').trim());
    if (q.length < 2) { if (panneau) panneau.hidden = true; return; }
    const jeton = ++jetonSugg;
    try { INDEX ||= indexSaison(await (await fetch(`${RACINE}site/recherche.json`)).json(), auj); } catch { INDEX ||= []; }
    if (jeton !== jetonSugg) return;
    const mots = motsRecherche(q.split(' ')), generaux = q.split(' ').filter((m) => !mots.includes(m));
    // « gay bar » : les bars d'abord
    const horsType = (x) => +generaux.some((g) => !norm(x.d).includes(g.replace(/s$/, '')));
    const trouve = (texte) => mots.length > 0 && mots.every((m) => (RE_LGBT.test(m) ? motLgbtEntier(texte, m) : (texte || '').includes(m)));
    const lignes = [];
    const cv = clubsDeLaVille(q);
    if (cv) lignes.push({ n: nomClubsVille(cv, q, langueCourte()), d: MOT_RACCOURCI[langueCourte()] || MOT_RACCOURCI.en, u: `${RACINE}${PRE}${lienClubsVille(cv, q)}`, raccourci: true });
    for (const [re, txt, u] of RACCOURCIS) if (re.test(q) && !(cv && u === 'clubs-bars/') && !lignes.some((l) => l.u === `${RACINE}${PRE}${u}`)) lignes.push({ n: txt, d: MOT_RACCOURCI[langueCourte()] || MOT_RACCOURCI.en, u: `${RACINE}${PRE}${u}`, raccourci: true });
    const lieux = INDEX.filter((x) => !/^artistes\//.test(x.u) && trouve(x.q)).sort((a, b) => rangNom(a.n, q) - rangNom(b.n, q) || horsType(a) - horsType(b)).slice(0, 4);
    const L = langueCourte();
    for (const x of lieux) lignes.push({ n: nomIndex(x.n, L), d: [descIndex(x.d, L), texteSaisonFestival(x, auj, L, T.locale), motTrouveCache(mots, norm(`${x.n} ${x.d}`), x.q)].filter(Boolean).join(' · '), u: `${RACINE}${PRE}${x.u}`, apres: apresUtile(q, x) ? `${RACINE}${PRE}${x.u}#manger` : '' });
    const artistes = INDEX.filter((x) => /^artistes\//.test(x.u) && trouve(x.q)).slice(0, 2);
    for (const x of artistes) lignes.push({ n: x.n, d: descIndex(x.d, L), u: `${RACINE}${PRE}${x.u}` });
    const soireesToutes = cartes.filter((c) => !finies.has(c) && trouve(c.dataset.q));
    const soireesVues = soireesToutes.filter((c) => trouve(texteVisible(c)));
    // ce qui se lit sur la carte d'abord (« jazz »)
    const soirees = (soireesVues.length ? soireesVues : soireesToutes).slice(0, 3);
    for (const c of soirees) { const a = c.querySelector('h3 a'); if (a) lignes.push({ n: a.textContent, d: [c.querySelector('.quand-long')?.textContent, c.querySelector('.ville-tag')?.textContent || c.dataset.commune].filter(Boolean).join(' · ') || texteSugg('soiree', L), u: a.getAttribute('href') }); }
    // Panel tour 3 : « christmas market » et « gay » / « LGBT » sans réponse : une phrase honnête plutôt que « rien ».
    const info = RE_MARCHE_NOEL.test(q) ? texteSugg('marche', L) : RE_CULTURE.test(q) && !lieux.length && !soirees.length ? texteSugg('culture', L) : RE_LGBT.test(q) && !lieux.length && !soirees.length ? texteSugg('lgbt', L) : '';
    if (!panneau) { panneau = mk('div'); panneau.className = 'sugg'; panneau.setAttribute('role', 'listbox'); panneau.id = `sugg-${champ.id || 'q'}`; boite.append(panneau); champ.setAttribute('aria-controls', panneau.id); }
    panneau.innerHTML = (info ? `<p class="sugg-vide">${echapper(info)}</p>` : '') + (lignes.slice(0, 8).map((l) => `<div class="sugg-ligne${l.raccourci ? ' sugg-raccourci' : ''}" role="option"><a href="${echapper(l.u)}"><b>${echapper(l.n)}</b><small>${echapper(l.d)}</small></a>${l.apres ? `<a class="sugg-apres" href="${echapper(l.apres)}">${echapper(texteSugg('apres', L))}</a>` : ''}</div>`).join('')
      // panel tour 22 : jamais « appuie sur Entrée » seul
      || (info ? '' : pistesPages(L).map(([u, n]) => `<div class="sugg-ligne sugg-raccourci" role="option"><a href="${echapper(`${RACINE}${PRE}${u}`)}"><b>${echapper(n)}</b><small>${echapper(MOT_RACCOURCI[L] || MOT_RACCOURCI.en)}</small></a></div>`).join('')));
    panneau.hidden = false;
  }
  document.addEventListener('click', (e) => { if (!e.target.closest('.recherche')) qsa('.sugg').forEach((p) => { p.hidden = true; }); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') qsa('.sugg').forEach((p) => { p.hidden = true; }); });
  function interpreter() {
    restaurer(); compris = null; prixMaxTape = null; reponseSeule = false;
    // sans ville, style, moment ni prix reconnus : recherche texte classique (plus bas)
    if (!etat.q || !cartes.length) return;
    // Panel tour 28 (curieux : « what to do with kids in Nice » : la phrase honnête, puis 35 soirées de club ; « is it safe… » : une soirée) :
    // enfants, sécurité : la réponse dédiée seule (teteReponse), aucune soirée ni étiquette.
    if (pistesHonnetes(netRech(etat.q), langueCourte())?.seul) { reponseSeule = true; return; }
    // Panel tour 23 : la phrase est lue par comprendreRecherche, LA MÊME lecture que la couche de la loupe (mêmes résultats).
    const c = comprendreRecherche(etat.q, { auj, jPlus, dow, noms: [...cartes.map((k) => k.dataset.q), ...(INDEX || []).map((x) => x.q)] });
    const { lu } = c;
    // panel tour 22 : un vrai filtre, jamais retiré quand la recherche s'élargit
    if (c.prixMax) prixMaxTape = c.prixMax;
    // « près de moi » tapé dans la recherche : on demande la position comme le bouton (avant : étiquette vide, rien ne se passait).
    // 03/12/2026 (contrôle terrain) : « techno près de moi » accepté affichait toute la Côte : le second passage relisait etat.q,
    // déjà vidé par la recherche élargie. On le relance avec la phrase d'origine.
    const qTape = etat.q;
    if (c.acces.has('pres') && !position) demanderPosition().then((ok) => { if (ok) { etat.q = qTape; interpreter(); appliquer(); } });
    // panel tour 21 : « sushi nice » ne devient pas « toutes les soirées de Nice » (piste : les restos)
    if (c.cuisine) { sansFiltres(); return; }
    // rien de reconnu : recherche texte classique (« aucun résultat »)
    // panel tour 32 : « 17 ans » : un mot vide (« ans ») ne fait jamais trouver une soirée, sauf s'il n'y a que lui.
    if (!lu.length) etat.q = etat.q.split(' ').filter((w) => !VIDES_RECHERCHE.has(w)).join(' ') || etat.q;
    if (!lu.length) { sansFiltres(); return; }
    sauverAvant();
    const tenter = (o) => { prixMaxTape = o.prixLibre ? null : c.prixMax || null; etat.q = o.q; etat.quand = o.quand || 'tout'; etat.date = o.date || ''; etat.jourSem = o.jourSem; etat.prix = o.prix || (o.prixLibre ? 'tout' : avantAuto.prix); etat.ville = new Set(o.ville); etat.style = new Set(o.style); etat.acces = new Set([...o.acces].filter((a) => a !== 'pres' || position)); return compte(); };
    const etapes = etapesRecherche(c);
    let choisi = null;
    // Panel tour 26 : même règle que la couche (chercherSoireesRech) : une date élargie qui ne montre que des soirées d'un autre style
    // reste en réserve si une étape suivante (date encore élargie) montre le style tapé.
    const bonsPage = () => cartes.filter((k) => !k.hidden && !texteAutreStyle(etat.style, (k.dataset.styles || '').split(' '), k.querySelector('.genre:not(.autre-style)')?.textContent || '', 'fr', k.querySelector('h3')?.textContent || '', lu)).length;
    let reserve = null;
    for (const [o, raison] of etapes) if (tenter(o) > 0) {
      if (raison === 'date' && o.style.size && !bonsPage()) { reserve ||= [o, raison]; continue; }
      choisi = reserve && raison !== 'date' ? reserve : [o, raison]; break; }
    choisi ||= reserve;
    // panel tour 22 : la phrase d'origine (avant : la dernière étape, vide, restait)
    if (!choisi) etat.q = qTape;
    if (!choisi) { restaurer(); sansFiltres(); return; }
    const [o, raison] = choisi; tenter(o);
    const btn = (f, v) => qs(`.filtres .groupe[data-filtre="${f}"] button[data-v="${v}"]`)?.textContent.trim();
    // Contrôle terrain du 09/12/2026 (/en/ « cheap parties under 10 euros » : « Under €10 Under €10 ») : jamais deux fois la même étiquette.
    // Panel tour 31 : les marques cachées (after, étudiant, Nouvel An, Noël) s'affichent par le nom de leur rubrique, jamais « teufynoel ».
    const qM = o.q.replace(/\s*teufy(etudiant|nouvelan|after|noel)\s*/g, ' ').trim();
    const etiquettes = [...new Set([o.quand === 'date' ? new Intl.DateTimeFormat(T.locale || 'fr-FR', { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(o.date + 'T12:00:00Z')) : o.quand === 'jourSem' ? new Intl.DateTimeFormat(T.locale || 'fr-FR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(jPlus((o.jourSem - dow + 7) % 7) + 'T12:00:00Z')) : o.quand && o.quand !== 'tout' ? btn('quand', o.quand) || lu.find((k) => SYN.quand[k] === o.quand) || o.quand : '',
      ...[...o.ville].map((v) => qs(`.filtres .groupe[data-filtre="ville"] button[data-v="${v}"]`)?.textContent.trim() || v),
      ...[...o.style].map((v) => qs(`.filtres .groupe[data-filtre="style"] button[data-v="${v}"]`)?.textContent.trim() || v),
      o.prix ? btn('prix', o.prix) || '' : '', prixMaxTape ? pucePrix(langueCourte(), prixMaxTape) : '', ...Object.entries({ after: 'after/', etudiant: 'soirees-etudiantes/', nouvelan: 'nouvel-an/', noel: 'noel/' }).map(([k, u]) => (o.q.includes(`teufy${k}`) ? RACCOURCIS.find((r) => r[2] === u)?.[1] : '')), etiquetteMots(qM, [...cartes.map((k) => k.dataset.q), ...(INDEX || []).map((x) => x.q)]) ? `« ${qM} »` : ''].filter(Boolean))];
    compris = { etiquettes, proche: !!raison && raison !== 'mots', raison, c, honnete: textePasCeSoir(c, raison, langueCourte()) || texteSansMot(c, raison, langueCourte(), lieuxCompris(etat.q), etat.qBrut) || texteVoisines(c, raison, langueCourte()) || textePrixRelache(c, raison, langueCourte()), restos: /\s(restaurant|restaurants|resto|restos|manger|diner|bouffe|kebab|pizza)\s/.test(` ${etat.qBrut.toLowerCase()} `) };
  }
  // Panel tour 7 (jeunes) : une recherche tapée qui ne trouve rien à cause des filtres déjà posés (ville, style, date, prix,
  // moment, accès) est relancée sans eux, et on dit lesquels ont été retirés ; sinon « Aucune soirée » laissait croire que
  // l'artiste ne venait pas. Les filtres reviennent dès que la recherche est effacée (restaurer).
  function sansFiltres() {
    const poses = etat.quand !== 'tout' || etat.prix !== 'tout' || etat.moment !== 'tout' || etat.ville.size || etat.style.size || etat.acces.size;
    if (!etat.q || !poses || compte() > 0) return;
    const nom = (f, v) => qs(`.filtres .groupe[data-filtre="${f}"] button[data-v="${v}"]`)?.textContent.trim() || v;
    const retires = [etat.quand === 'date' && etat.date ? new Intl.DateTimeFormat(T.locale || 'fr-FR', { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(etat.date + 'T12:00:00Z')) : etat.quand !== 'tout' ? nom('quand', etat.quand) : '',
      ...[...etat.ville].map((v) => nom('ville', v)), ...[...etat.style].map((v) => nom('style', v)), etat.prix !== 'tout' ? nom('prix', etat.prix) : '', etat.moment !== 'tout' ? nom('moment', etat.moment) : '', ...[...etat.acces].map((v) => nom('acces', v))].filter(Boolean);
    sauverAvant();
    Object.assign(etat, { quand: 'tout', date: '', prix: 'tout', moment: 'tout', ville: new Set(), style: new Set(), acces: new Set() });
    if (!compte()) { restaurer(); return; }
    compris = { etiquettes: [`« ${etat.qBrut} »`], proche: false, raison: 'filtres', sansFiltres: texteSansFiltres(langueCourte(), retires), restos: false };
  }
  function majCompris() {
    let bloc = qs('.compris');
    const liste = qs('.liste');
    if (!compris || !liste) { if (bloc) bloc.hidden = true; return; }
    if (!bloc) { bloc = mk('div'); bloc.className = 'compris'; bloc.setAttribute('role', 'status'); liste.before(bloc); }
    const p = mk('p');
    p.textContent = `${compris.sansFiltres || (compris.proche ? T.proches : T.compris)} `;
    if (compris.proche && T['elargi_' + compris.raison]) p.textContent = `${T.proches.replace(/\s*[:：]\s*$/, '')} (${T['elargi_' + compris.raison]}) : `;
    // panel tour 25 : même phrase que la couche
    if (compris.honnete && !compris.sansFiltres) p.textContent = `${compris.honnete} `;
    const puces = compris.etiquettes.map((e) => Object.assign(mk('span'), { className: 'puce', textContent: e }));
    const x = Object.assign(mk('button'), { type: 'button', className: 'compris-x', textContent: T.effacerRech || '✕' });
    x.addEventListener('click', () => { champs.forEach((c) => { c.value = ''; }); chercher('', null); });
    bloc.replaceChildren(p, ...puces, x);
    // panel tour 24 : « Compris », puis la piste
    { const r = byId('rac-res'); if (r && r.parentElement === bloc.parentElement && bloc.nextElementSibling !== r) bloc.after(r); }
    if (compris.restos) { const a = Object.assign(mk('a'), { className: 'lien', href: `${T.base || '/'}${T.langue && T.langue !== 'fr' ? T.langue + '/' : ''}ce-soir/#manger-tard`, textContent: T.ouManger }); bloc.append(a); }
    bloc.hidden = false;
  }
  const agenda = byId('agenda');
  // Entrée : la rubrique qui répond (clubs d'une ville, raccourci, page pro), avec les surnoms de la couche (panel tour 31 : « un bar sympa »).
  const allerRubrique = (v) => { const q = aliasRech(norm(v).replace(/[^a-z0-9]+/g, ' ').trim()), cv = clubsDeLaVille(q), u = cv ? lienClubsVille(cv, q) : raccourciSeul(q, RACCOURCIS) || destinationEntree(norm(v)); if (u) location.href = `${RACINE}${PRE}${u}`; return !!u; };
  champs.forEach((c) => {
    c.addEventListener('input', () => { chercher(c.value, c); suggestions(c); });
    c.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault(); c.blur();
      if (allerRubrique(c.value)) return;
      // Panel tour 22 (jeunes : sur /soirees-nice/, « bar ouvert tard Cannes » cherchait à Nice) : une autre ville que celle de la page
      // est cherchée sur l'accueil, qui a toutes les villes.
      if (!estAccueil(document) && villeAilleurs(norm(c.value), cartes.map((k) => k.dataset.ville), SYN.ville)) { location.href = `${RACINE}${PRE}?q=${encodeURIComponent(c.value.trim())}`; return; }
      if (feuilleOuverte()) fermer(); else if (vue === 'liste') allerResultats();
    });
    c.parentElement.querySelector('.effacer')?.addEventListener('click', () => { c.value = ''; chercher('', null); c.focus(); });
  });
  qs('.hero-recherche')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (allerRubrique(e.target.querySelector('input')?.value)) return;
    if (!agenda) return;
    chercher(e.target.querySelector('input')?.value || '', null);
    allerResultats();
  });

  // --- Couche de recherche (panel tour 22) : la loupe ouvre la couche (script de l'en-tête) ; ici, les résultats instantanés (rubriques,
  // lieux, soirées de site/recherche-soirees.json, artistes). Entrée : la rubrique qui répond, sinon la recherche complète.
  // --- Réponse d'une recherche (panel tour 28) : UNE fonction lit la phrase et calcule la réponse ; la couche l'affiche, et la liste
  // complète après Entrée en reprend la tête (teteReponse) avant ses soirées.
  let SOIREES_IDX = null, chargement = null;
  const charger = () => (chargement ||= Promise.all([
    INDEX ? Promise.resolve(INDEX) : fetch(`${RACINE}site/recherche.json`).then((r) => r.json()).then((x) => { INDEX ||= indexSaison(x, auj); }).catch(() => { INDEX ||= []; }),
    fetch(`${RACINE}site/recherche-soirees.json`).then((r) => r.json()).then((x) => { SOIREES_IDX = Array.isArray(x) ? x : []; }).catch(() => { SOIREES_IDX = []; }),
  ]));
  const ctxSoirees = () => ({ auj, jPlus, dow, vendredi, dimanche, maintenant, duree: DUREE, trouveTexte, unSeulMot: (x) => motsUtiles(x).filter((m) => !court(m)).length === 1, trouveExact: (t, q) => trouveTexte(t, q, false), noms: [...(SOIREES_IDX || []).map((x) => x.q), ...(INDEX || []).map((x) => x.q)], nomsClubs: clubsConnus() });
  function reponseRecherche(brut, L) {
      // panel tour 29
      const q0 = aliasRech(norm(brut).replace(/[^a-z0-9]+/g, ' ').trim()), si = !pagePro(q0) && sansMotsIntention(q0, ctxSoirees().noms), q = si ? si.q : q0;
      // la soirée nommée, sans le mot d'intention (billet, horaire, prix)
      if (si) brut = si.q;
      const pages = [];
      const ajouterPage = (u, n) => { if (u && n && !pages.some((p) => p[0] === u)) pages.push([u, n]); };
      const cv = clubsDeLaVille(q); if (cv) ajouterPage(lienClubsVille(cv, q), nomClubsVille(cv, q, L));
      const dest = destinationEntree(norm(brut)); if (dest) ajouterPage(dest, RACCOURCIS.find((r) => r[2] === dest)?.[1]);
      const piste = pisteRecherche(q, L); if (piste) ajouterPage(piste.u, piste.n);
      const honnete = pistesHonnetes(q, L); if (honnete) honnete.pages.forEach(([u, n]) => ajouterPage(u, n));
      // Panel tour 27 (curieux : « sortir avec des ados » proposait « Où manger après la boîte » et « Les afters ») : enfants, ados : la phrase
      // honnête et sa rubrique seulement.
      if (honnete?.seul) pages.splice(0, pages.length, ...honnete.pages);
      else for (const [re, txt, u] of RACCOURCIS) if (pages.length < 3 && re.test(q) && !(cv && u === 'clubs-bars/')) ajouterPage(u, txt);
      // Panel tour 23 : les soirées viennent du MÊME moteur que la page après Entrée (comprendreRecherche, étapes, texteOk).
      let soirees = soireesCouche(SOIREES_IDX || [], norm(brut), ctxSoirees());
      const itMot = intentionLieu(q), it = itMot || (SOIREES_IDX ? intentionSoir(q, soirees.quand, soirees.raison, soirees.length) : null);
      const pi = it && INDEX ? lieuxPourIntention(INDEX, it, itMot ? q : '', 6, statutIndex) : { lieux: [], repli: false, statuts: new Map() };
      const mots = motsRecherche(q.split(' ')).filter((m) => !VIDES_RECHERCHE.has(m));
      const exact = (texte, villes = []) => mots.length > 0 && mots.every((m) => (RE_LGBT.test(m) ? motLgbtEntier(texte, m) : debutMot(texte, m) && !prefixeVilleSeul(texte, m, villes)));
      // Tolérance aux fautes quand rien n'est exact (panel tour 23), sur le nom et le type du lieu, jamais sa description (terrain 09/12) ;
      // un mot écrit tel quel dans une soirée n'est pas une faute : pas de lieu « approchant » (panel tour 27, « santa »).
      const exactTrouve = (INDEX || []).some((x) => exact(x.q, [villeDuLieu(x)])), soireeExacte = !exactTrouve && (SOIREES_IDX || []).some((x) => exact(x.q, [x.v]));
      const trouve = exactTrouve ? (x) => exact(x.q, [villeDuLieu(x)]) : soireeExacte ? () => false : (x) => mots.length > 0 && mots.every((m) => contient(netRech(`${x.n} ${x.d}`), m) && !prefixeVilleSeul(netRech(`${x.n} ${x.d}`), m, [villeDuLieu(x)]));
      // panel tour 30 : page pro seule
      const pro = pagePro(q);
      const lieux0 = honnete?.seul || pro ? [] : pi.lieux.length ? pi.lieux : ordreFermes((INDEX || []).filter((x) => !/^artistes\//.test(x.u) && !lieuHorsSujet(x, q) && trouve(x)).sort((a, b) => rangNom(a.n, q) - rangNom(b.n, q)), auj).slice(0, 5);
      // panel tour 30 : « high club »
      const entiers = !honnete?.seul && !pro && !(soirees.length && !soirees.raison) ? lieuxNomEntier(INDEX, q).slice(0, 3) : [];
      // panel tour 27
      // Panel tour 32 (jeunes : « bâoli » : « Aucune soirée » et 8 puces avant la fiche) : un lieu trouvé par son nom, sans soirée, passe en tête.
      const nommes = entiers.length ? entiers : !lieux0.length && !honnete?.seul && !pro && mots.length > 1 ? lieuxNommes(INDEX, mots).slice(0, 3) : exactTrouve && !soirees.length && !pi.lieux.length && lieux0.length < 4 ? lieux0 : [], lieux = [...(nommes.length ? nommes : lieux0)];
      const artistes = honnete?.seul || pro ? [] : (INDEX || []).filter((x) => /^artistes\//.test(x.u) && trouve(x)).slice(0, 2);
      // Panel tour 27 : festivals (voir festivalsDuGuide) ; « jazz » seul (seulement des festivals de juillet) : les concerts à venir aussi.
      let concertSeul = '';
      const motsFest = q.split(' ').filter((w) => !RE_FESTIVAL_MOT.test(` ${w} `));
      const guideFest = RE_FESTIVAL_MOT.test(` ${q} `) && motsFest.every((w) => RE_SAISON_FEST.test(w)) && !soirees.some((x) => !soirees.raison) && INDEX ? festivalsDuGuide(INDEX, auj) : [];
      const festStyle = !guideFest.length && !RE_FESTIVAL_MOT.test(` ${q} `) && soirees.length && soirees.c?.style?.size ? lieux.filter((x) => /^Festival\b/.test(x.d || '')) : [];
      if (guideFest.length) lieux.splice(0, lieux.length, ...guideFest);
      else if (festStyle.length) lieux.splice(0, lieux.length, ...lieux.filter((x) => !festStyle.includes(x)));
      if (!soirees.length && lieux.length && lieux.every((x) => festivalHorsSaison(x, auj)) && RE_CONCERT.test(` ${q} `) && !/(^| )concerts?( |$)/.test(` ${q} `)) {
        const s2 = soireesCouche(SOIREES_IDX || [], `concert ${norm(brut)}`, ctxSoirees()); if (s2.length) { soirees = s2; concertSeul = q; } }
      // Ouverture (panel tours 24, 28) : ouvert, fermé (horaires publiés), inconnu ; « aucun ouvert » seulement si chaque lieu montré a des
      // horaires publiés, sinon « horaires non confirmés, appelle avant ».
      const etatOuv = etatOuvertureLieux(lieux, pi, it), { aucunOuvert, inconnus } = etatOuv, ouverture = texteOuvertureLieux(etatOuv, L);
      // Panel tour 25 : « Pas de soirée hip hop ce soir ; les prochaines : », « Pas de « jazz » annoncé pour l'instant ; autres soirées proches : ».
      // Panel tour 26 : que des soirées d'un autre style : pas « les prochaines » du style, mais « Pas de soirée X annoncée. Autres idées : ».
      const styleSeul = soirees.length && !soirees.bons ? (soirees.c?.lu || []).find((k) => SYN_RECHERCHE.style[k]) : '';
      const honneteSoirees = concertSeul ? tx(PAS_DE_CONCERT, L).replace('{m}', concertSeul) : styleSeul && !(soirees.c?.mots || []).length ? tx(SANS_STYLE, L).replace('{s}', styleSeul) : soirees.length ? textePasCeSoir(soirees.c, soirees.raison, L) || texteVoisines(soirees.c, soirees.raison, L) || textePrixRelache(soirees.c, soirees.raison, L) : '';
      // « jazz » : dit en premier
      let sansMot = soirees.length && !nommes.length ? texteSansMot(soirees.c, soirees.raison, L, lieux, brut) : '';
      // Recherche de nourriture ou de lieu (bar, resto) qui trouve ses lieux : pas de soirées « élargies » sans rapport (panel tours 27, 29).
      const lieuSeul = !!(itMot && !itMot.soiree && (itMot.type === 'bar' || itMot.type === 'resto') && pi.lieux.length && soirees.raison && soirees.raison !== 'ville-precise');
      // la phrase « pas de soirée … autres idées » ne parle plus de rien
      if (lieuSeul) sansMot = '';
      const nourriture = itMot?.type === 'resto' && !itMot.soiree, sansSoirees = !!honnete?.seul || !!pro || lieuSeul || ((nourriture || !!honnete?.sport || nommes.length > 0) && !!soirees.raison && soirees.raison !== 'ville-precise');
      const lieuxDabord = it && !it.soiree && (itMot || pi.lieux.length);
      // Panel tour 27 : « samedi à Monaco » sans soirée ce jour-là : les lieux ouverts ce soir-là (horaires publiés).
      // Panel tour 29 (jeunes : /it/ « discoteca Monaco sabato » : « Chiuso stasera » alors qu'on demande samedi) : avec un mot de boîte ou
      // de bar aussi, les lieux ouverts le jour tapé ; et jamais le statut de ce soir pour un autre jour (pi.jour : seulement la prochaine soirée).
      const cJ = soirees.c, kV = (cJ?.lu || []).find((k) => VILLES_CLUBS[k]), oJ = (!itMot || (itMot.type !== 'resto' && !itMot.lgbt && !itMot.cuisine.length)) && cJ && cJ.quand === 'date' && cJ.jourSem != null && kV && !cJ.style.size && soirees.raison && soirees.raison !== 'ville-precise' && INDEX
        ? lieuxOuvertsLeJour(INDEX, VILLES_CLUBS[kV][1], cJ.jourSem || 7, String(cJ.date).slice(5)) : [];
      const nomJour = oJ.length ? new Intl.DateTimeFormat(T.locale || 'fr-FR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${cJ.date}T12:00:00Z`)) : '';
      const titreJour = oJ.length ? tx(OUVERTS_JOUR, L).replace('{j}', nomJour).replace('{v}', VILLES_CLUBS[kV][1]) : '';
      if (oJ.length) lieux.splice(0, lieux.length, ...lieux.filter((x) => !oJ.some((o) => o.x === x)));
      const piR = cJ?.quand === 'date' && cJ.date && cJ.date !== auj ? { ...pi, statuts: new Map(), jour: cJ.date } : pi;
      // Réponse dédiée : une phrase qui répond à la question elle-même (pas « autres soirées »). La liste complète la reprend en tête.
      const infoDediee = si && soirees.length && !soirees.raison ? texteIntention(soirees[0], L, T.locale) : guideFest.length ? FESTIVALS_GUIDE[L] || FESTIVALS_GUIDE.fr : RE_MARCHE_NOEL.test(q) ? texteSugg('marche', L) : RE_CULTURE.test(q) ? texteSugg('culture', L) : RE_TENUE.test(` ${q} `) && !nommes.length ? TENUE[L] || TENUE.fr : honnete?.info ? honnete.info : nommes.length && detailDemande(mots, nommes) ? DETAIL_LIEU[L] || DETAIL_LIEU.fr : RE_LGBT.test(q) && !lieux.length ? texteSugg('lgbt', L)
        : RE_LGBT.test(q) && it?.lgbt && pi.lieux.length && !(soirees.length && (!soirees.raison || soirees.raison === 'ville-precise')) ? SANS_SOIREE_LGBT[L] || SANS_SOIREE_LGBT.fr : '';
      const info = (si && infoDediee) || guideFest.length || RE_MARCHE_NOEL.test(q) || RE_CULTURE.test(q) || honnete?.info || RE_TENUE.test(` ${q} `) ? infoDediee : sansMot || infoDediee;
      // Panel tour 30 (curieux : « dress code monaco ») : la tenue sans lieu nommé : la phrase et les boîtes de la ville tapée.
      if (RE_TENUE.test(` ${q} `) && !nommes.length) { const kv = Object.keys(VILLES_CLUBS).sort((a, b) => b.length - a.length).find((v) => ` ${q} `.includes(` ${v} `)), cvT = kv ? { slug: VILLES_CLUBS[kv][0], nom: VILLES_CLUBS[kv][1] } : null;
        if (cvT) { if (!pages.some(([u]) => u === lienClubsVille(cvT, 'club'))) pages.unshift([lienClubsVille(cvT, 'club'), nomClubsVille(cvT, 'club', L)]); } else if (!pages.some(([u]) => u === 'clubs-bars/')) pages.push(['clubs-bars/', RACCOURCIS.find((r) => r[2] === 'clubs-bars/')?.[1] || 'clubs-bars/']); }
      const titreLieux = pi.repli ? texteCouche('restosA', L).replace('{v}', it.villeNom) : it && !itMot && pi.lieux.length ? (T.suggOuverts || texteCouche('lieux', L)) : texteCouche('lieux', L);
      const vide = !lieux.length && !soirees.length && !artistes.length && !(aucunOuvert && pi.fermes) && !info, pret = !!(SOIREES_IDX && INDEX);
      return { pro, lieuSeul, q, pages, honnete, soirees, it, itMot, pi: piR, mots, lieux, artistes, nommes, guideFest, festStyle, concertSeul, aucunOuvert, inconnus, ouverture, honneteSoirees, sansMot, nourriture, sansSoirees, lieuxDabord, oJ, titreJour, info, infoDediee, titreLieux, vide, pret };
  }
  // Tête de la liste complète (après Entrée ou avec ?q=) : la réponse dédiée de la couche (phrase, rubriques, lieux ouverts ce jour-là,
  // festivals du guide, fiche du lieu nommé) avant les soirées, à la place de « Aucune soirée pour … », de la piste et des lieux du dessous.
  // enfants, sécurité : la phrase et sa rubrique seulement, aucune soirée listée (interpreter)
  let reponseSeule = false;
  function teteReponse() {
    let b = byId('reponse-res');
    const liste = qs('.liste'), brut = etat.qBrut || '';
    const cacher = () => { if (b && !b.hidden) { b.hidden = true; nbLieuxTete = 0; majNbRes(); } };
    if (!liste || aliasRech(norm(brut).replace(/[^a-z0-9]+/g, ' ').trim()).length < 2) { cacher(); return; }
    if (!INDEX || !SOIREES_IDX) { charger().then(() => { if ((etat.qBrut || '') === brut) teteReponse(); }); return; }
    const L = langueCourte(), r = reponseRecherche(brut, L);
    if (!teteActive(r)) { cacher(); return; }
    // Panel tour 29 : recherche de lieu (« bar de tapas en Niza ») : les lieux seuls, sans soirées élargies sans rapport.
    if (r.lieuSeul && !reponseSeule) { reponseSeule = true; compris = null; majCompris(); appliquer(); return; }
    const fl = DE.dir === 'rtl' ? '←' : '→';
    const lien = (x, d) => `<a class="autre${x.i ? ' avec-vignette' : ''}${x.ro || festivalHorsSaison(x, auj) ? ' couche-ferme' : ''}" href="${echapper(`${RACINE}${PRE}${x.u}`)}">${x.i ? `<img class="couche-vignette" src="${echapper(`${RACINE}${x.i}`)}" alt="" width="40" height="50" loading="lazy" decoding="async">` : ''}<b>${echapper(nomIndex(x.n, L))}</b><small>${echapper(d.filter(Boolean).join(' · '))}</small><span aria-hidden="true">${fl}</span></a>`;
    const bloc = (titre, info, html) => (html ? `<div class="autres-res"><p class="pied-titre">${echapper(titre)}</p>${info ? `<p class="rac-info">${echapper(info)}</p>` : ''}<div class="autres-liste">${html}</div></div>` : '');
    const jour = bloc(r.titreJour, '', r.oJ.map((o) => lien(o.x, [descIndex(o.x.d, L), `${heureLangue(o.de === '24:00' ? '00:00' : o.de, L)} – ${heureLangue(o.a, L)}`])).join(''));
    const lieux = bloc(r.titreLieux, r.lieux.length ? r.ouverture : '', r.lieux.map((x) => lien(x, [descIndex(x.d, L), texteStatutIndex(r.pi, x, L), texteSaisonFestival(x, auj, L, T.locale), motTrouveCache(r.mots, norm(`${x.n} ${x.d}`), x.q)])).join(''));
    const pages = r.pages.map(([u, n], i) => `<a class="${i ? 'bouton contour' : 'bouton'}" href="${echapper(lienLang(u))}">${echapper(`${n} ${fl}`)}</a>`).join('');
    if (!b) { b = Object.assign(mk('div'), { id: 'reponse-res', className: 'reponse-res' }); b.setAttribute('role', 'status'); b.style.scrollMarginTop = 'calc(var(--barre, 56px) + 12px)'; }
    const ref = [...liste.parentElement.children].find((e) => e === b || e.id === 'autres-res' || e.id === 'rac-res' || e.id === 'aucune' || e.classList.contains('compris') || e === liste);
    if (ref !== b) ref.before(b);
    b.innerHTML = `${r.infoDediee || pages ? `<p class="rac-res">${r.infoDediee ? `<span class="rac-info">${echapper(r.infoDediee)}</span>` : ''}${pages}</p>` : ''}${jour}${lieux}`;
    b.hidden = false;
    // Une seule réponse : plus de « Aucune soirée pour … », ni la piste, ni les lieux du dessous (déjà dans la tête).
    for (const id of ['aucune', 'rac-res', 'autres-res']) { const e = document.getElementById(id); if (e) e.hidden = true; }
    if (pages || r.lieux.length || r.oJ.length) { const e = byId('pistes-res'); if (e) e.hidden = true; }
    if (reponseSeule) qs('.compris')?.setAttribute('hidden', '');
    nbLieuxTete = r.lieux.length + r.oJ.length; majNbRes();
  }
  const couche = document.getElementById('couche-rech'), champC = document.getElementById('couche-q');
  if (couche && champC) {
    const resC = couche.querySelector('.couche-res'), formC = couche.querySelector('form');
    let minuteurC = 0;
    const L = langueCourte(), RTL = DE.dir === 'rtl' || L === 'ar';
    const fmtJour = (j) => { try { return new Intl.DateTimeFormat(T.locale || 'fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${j}T12:00:00Z`)); } catch { return j; } };
    // Panel tour 23 (concurrents, autres) : prix écrits comme sur les cartes (« 15,99 € », jamais « 15.99 € ») ; en arabe, chaque morceau
    // isolé (<bdi>) pour que « 5 € · Nice » ne s'affiche pas « € Nice · 5 », et la flèche dans le sens de lecture.
    const fmtPrix = (p) => { try { return `${new Intl.NumberFormat(localePrix(T.locale || 'fr-FR'), { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(p) ? 0 : 2 }).format(p)} €`; } catch { return `${p} €`; } };
    const ligne = (u, n, d, cls = '', img = '') => `<a class="couche-ligne${cls}${img ? ' avec-vignette' : ''}" href="${echapper(u)}">${img ? `<img class="couche-vignette" src="${echapper(img)}" alt="" width="40" height="50" loading="lazy" decoding="async">` : ''}<b>${echapper(n)}</b>${d ? `<small>${(Array.isArray(d) ? d : [d]).filter(Boolean).map((x) => `<bdi>${echapper(x)}</bdi>`).join(' · ')}</small>` : ''}<span aria-hidden="true">${RTL ? '←' : '→'}</span></a>`;
    const section = (titre, html) => (html ? `<section class="couche-bloc"><h2>${echapper(titre)}</h2>${html}</section>` : '');
    const pagesHtml = () => pistesPages(L).map(([u, n]) => ligne(`${RACINE}${PRE}${u}`, n, MOT_RACCOURCI[L] || MOT_RACCOURCI.en, ' couche-page')).join('');
    const statutC = couche.querySelector('.couche-statut');
    let minuteurStatut = 0;
    const annoncer = (txt) => { clearTimeout(minuteurStatut); minuteurStatut = setTimeout(() => { if (statutC && statutC.textContent !== txt) statutC.textContent = txt; }, 400); };
    function rendre() {
      const brut = champC.value.trim(), q = aliasRech(norm(brut).replace(/[^a-z0-9]+/g, ' ').trim());
      if (q.length < 2) { resC.innerHTML = section(texteCouche('depart', L), `${ligne(lienLang('ce-soir/'), tx(PISTES_RECHERCHE, L)[0], MOT_RACCOURCI[L] || MOT_RACCOURCI.en, ' couche-page')}${pagesHtml()}`); annoncer(''); return; }
      const { pages, honnete, soirees, it, pi, mots, lieux, artistes, festStyle, aucunOuvert, inconnus, ouverture, honneteSoirees, sansMot, nourriture, sansSoirees, lieuxDabord, oJ, titreJour, info, titreLieux, vide, pret } = reponseRecherche(brut, L);
      const statutTxt = (x) => texteStatutIndex(pi, x, L);
      const ligneLieu = (x) => ligne(`${RACINE}${PRE}${x.u}`, nomIndex(x.n, L), [descIndex(x.d, L), statutTxt(x), texteSaisonFestival(x, auj, L, T.locale), motTrouveCache(mots, norm(`${x.n} ${x.d}`), x.q)], x.ro || festivalHorsSaison(x, auj) ? ' couche-ferme' : '', x.i ? `${RACINE}${x.i}` : '');
      // Panel tour 28 : sans ville tapée (« on sort ce soir »), une section par ville.
      const villes = pi.parVille ? groupesVille(lieux) : [];
      const blocLieux = villes.length > 1 ? villes.map(([v, l]) => section(`${titreLieux} · ${v}`, l.map(ligneLieu).join(''))).join('') : section(titreLieux, (ouverture && (lieux.length || pi.fermes) ? `<p class="couche-info">${echapper(ouverture)}</p>` : '') + lieux.map(ligneLieu).join('') + artistes.map((x) => ligne(`${RACINE}${PRE}${x.u}`, x.n, descIndex(x.d, L))).join('')
        // panel tour 27 : une ligne, en fin
        + (festStyle.length ? ligne(`${RACINE}${PRE}festivals/`, RACCOURCIS.find((r) => r[2] === 'festivals/')?.[1] || 'Festivals', MOT_RACCOURCI[L] || MOT_RACCOURCI.en, ' couche-page') : ''));
      // Panel tour 27 (« bar de tapas en Niza » : les soirées de Nice sous Magnolia, sans rien dire) : des soirées élargies sans phrase sont
      // annoncées « Autres soirées : ».
      // Panel tour 32 (curieux : « things to do in Nice tonight » : 8 lieux avant « Pas de soirée ce soir ») : la phrase d'abord.
      const hTete = !info && !sansSoirees && (lieuxDabord || oJ.length) ? honneteSoirees : '';
      const proche = honneteSoirees ? (hTete ? '' : `<p class="couche-info">${echapper(honneteSoirees)}</p>`) : soirees.length && soirees.raison === 'mots' && !sansMot ? `<p class="couche-info">${echapper(AUTRES_SOIREES[L] || AUTRES_SOIREES.fr)}</p>` : soirees.length && soirees.raison && soirees.raison !== 'mots' ? `<p class="couche-info">${echapper(T['elargi_' + soirees.raison] ? `${String(T.proches || '').replace(/\s*[:：]\s*$/, '')} (${T['elargi_' + soirees.raison]})` : String(T.proches || '').replace(/\s*[:：]\s*$/, ''))}</p>` : '';
      const blocSoirees = sansSoirees ? '' : section(texteCouche('soirees', L), proche + soirees.map((x, i) => (i && i === soirees.bons ? `<p class="couche-info">${echapper(AUTRES_IDEES[L] || AUTRES_IDEES.fr)}</p>` : '') + ligne(`${RACINE}${PRE}soiree/${x.u}/`, x.n, [jourCouche(x, { jPlus, auj }, L, fmtJour), x.v, x.p != null ? (x.p === 0 ? texteCouche('gratuit', L) : fmtPrix(x.p)) : '', texteOrganise(x, q, L), texteAutreStyle(soirees.o?.style, x.s, x.g, L, x.n, soirees.c?.lu)], '', x.a ? `${RACINE}${x.a}` : '')).join(''));
      const blocPages = section(texteCouche('pages', L), pages.map(([u, n]) => ligne(`${RACINE}${PRE}${u}`, n, MOT_RACCOURCI[L] || MOT_RACCOURCI.en, ' couche-page')).join(''));
      const blocJour = oJ.length ? section(titreJour, oJ.map((o) => ligne(`${RACINE}${PRE}${o.x.u}`, nomIndex(o.x.n, L), [descIndex(o.x.d, L), `${heureLangue(o.de === '24:00' ? '00:00' : o.de, L)} – ${heureLangue(o.a, L)}`], '', o.x.i ? `${RACINE}${o.x.i}` : '')).join('')) : '';
      // « Pas de réponse directe » seulement quand rien n'est proposé ; le bloc « Rubriques » n'apparaît jamais deux fois.
      const corps = `${info || hTete ? `<p class="couche-info">${echapper(info || hTete)}</p>` : ''}${blocPages}${lieuxDabord ? blocJour + blocLieux + blocSoirees : blocJour + blocSoirees + blocLieux}`
        + (vide && !pages.length ? `${pret ? `<p class="couche-info">${echapper(texteCouche('rien', L))}</p>` : ''}${section(texteCouche('pages', L), pagesHtml())}` : '')
        + `<button type="submit" form="couche-form" class="bouton couche-tout">${echapper(soirees.total > soirees.length && !lieuxDabord && !sansSoirees && T.voirN ? accordResultats(T.voirN.replace('{n}', soirees.total), soirees.total) : texteCouche('tout', L))}</button>`;
      resC.innerHTML = corps;
      if (!pret) return;
      // Panel tour 24 (autres : « soirée gratuite » annonçait 6 résultats, la page après Entrée en trouve 13) : le vrai total des soirées.
      annoncer(texteAnnonceCouche({ soirees: soirees.total ?? soirees.length, exactes: !soirees.raison || soirees.raison === 'ville-precise', lieux: lieux.length, repli: pi.repli, ville: it?.villeNom, artistes: artistes.length, pages: pages.length, aucunOuvert, inconnus, nourriture, sansSoirees, ouvertsJour: oJ.length, horsSaison: lieux.filter((x) => festivalHorsSaison(x, auj)).length }, L));
    }
    formC.id = 'couche-form';
    // Fermeture : le script de l'en-tête rend la page de derrière active et remet le focus sur la loupe (panel tour 23, WCAG 2.4.3).
    const fermerC = (rendreFocus = true) => { if (window.teufyFermerRecherche) window.teufyFermerRecherche(rendreFocus); else { couche.hidden = true; DE.classList.remove('rech-ouverte'); } };
    window.teufyCouche = () => { rendre(); charger().then(rendre); };
    champC.addEventListener('input', () => { clearTimeout(minuteurC); minuteurC = setTimeout(rendre, 60); if (!chargement) charger().then(rendre); });
    formC.addEventListener('submit', (e) => {
      const v = champC.value.trim(); e.preventDefault(); if (!v) return;
      if (allerRubrique(v)) return;
      if (estAccueil(document) && agenda && champs.length && cartes.length) { fermerC(false); champC.blur(); champs.forEach((c) => { c.value = v; }); chercher(v, null); allerResultats(); return; }
      location.href = `${formC.action.split('?')[0]}?q=${encodeURIComponent(v)}`;
    });
    // Phrase tapée avant le chargement de ce script : les résultats arrivent dès qu'il est prêt.
    if (!couche.hidden) window.teufyCouche();
  }

  // --- Favoris (gardés dans ce navigateur uniquement) ------------------------------------------------------
  const majCoeurs = () => qsa('[data-id] .coeur').forEach((b) => b.setAttribute('aria-pressed', favoris.has(b.closest('[data-id]').dataset.id)));
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('.coeur'); if (!b) return;
    ev.preventDefault();
    const id = b.closest('[data-id]')?.dataset.id; if (!id) return;
    if (favoris.has(id)) favoris.delete(id); else {
      favoris.add(id); toast(T.ajoute);
      const k = b.closest('[data-id]'), a = k.querySelector('h3 a, h1');
      favInfo[id] = { nom: (k.querySelector('h3, h1')?.textContent || '').trim().slice(0, 90), url: a?.href || location.href, jour: k.dataset.jour || '' };
    }
    sauverFav();
    majCoeurs(); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    // Dans la vue « Favoris », une soirée retirée reste visible (estompée) jusqu'au prochain changement de filtre :
    // pas de saut de mise en page sous le doigt, et on peut la remettre d'un tap.
    if (etat.quand === 'favoris') b.closest('.carte')?.classList.toggle('retiree', !favoris.has(id));
  });
  majCoeurs();

  // --- Partage, copie de code promo, retour en haut ---------------------------------------------------------
  document.addEventListener('click', async (ev) => {
    const p = ev.target.closest('.partager');
    if (p) {
      const d = { title: p.dataset.titre || document.title, url: p.dataset.url || location.href.split('#')[0] };
      if (navigator.share) { try { await navigator.share(d); } catch {} return; }
      // Sans partage natif : copie du lien, et si le presse-papiers est refusé, le lien s'affiche pour être copié à la main.
      try { await navigator.clipboard.writeText(d.url); toast(T.lienCopie); } catch { toast(d.url); }
      return;
    }
    const lien = ev.target.closest('[data-lien]');
    if (lien) { ev.preventDefault(); try { await navigator.clipboard.writeText(lien.dataset.lien); toast(T.lienCopie); } catch { toast(lien.dataset.lien); } return; }
    const code = ev.target.closest('[data-copier]');
    // 26/12/2026 (skills du fondateur) : le bouton se transforme 1,6 s (fond corail, coche), seulement si la copie a vraiment réussi.
    if (code) { try { await navigator.clipboard.writeText(code.dataset.copier); toast(T.codeCopie); code.classList.add('copie'); clearTimeout(code.copieT); code.copieT = setTimeout(() => code.classList.remove('copie'), 1600); } catch { toast(code.dataset.copier); } }
  });
  const haut = qs('.haut');
  haut?.addEventListener('click', () => scrollTo({ top: 0, behavior: reduit ? 'auto' : 'smooth' }));

  // --- Filtres en feuille (mobile) ----------------------------------------------------------------------------
  // Le bloc de filtres est déplacé dans une feuille plein écran (au-dessus de tout), la page derrière est bloquée.
  // On ferme : bouton « Voir les N soirées », croix, tap sur le fond, glisser vers le bas, touche Échap.
  const place = qs('.filtres-place'), filtres = qs('.filtres');
  const flottant = qs('.flottant');
  const mobile = matchMedia('(max-width: 759px)');
  let feuille = null, scrollAvant = 0, etatAvant = '';
  const signature = () => JSON.stringify([etat.quand, etat.date, etat.tri, etat.prix, etat.moment, [...etat.ville], [...etat.style], [...etat.acces], etat.q]);
  let focusAvant = null;
  const feuilleOuverte = () => !!feuille;
  const ouvrir = () => {
    if (feuille || !filtres) return;
    scrollAvant = scrollY;
    etatAvant = signature();
    place.style.minHeight = place.offsetHeight + 'px';
    feuille = mk('div');
    feuille.className = 'feuille-filtres';
    feuille.setAttribute('role', 'dialog');
    feuille.setAttribute('aria-modal', 'true');
    // 27/11/2026 (audit d'accessibilité) : la feuille a un nom, garde le focus (Tab ne passe plus derrière) et le rend en se fermant.
    feuille.setAttribute('aria-label', T.filtres || 'Filtres');
    focusAvant = document.activeElement;
    feuille.innerHTML = `<div class="feuille-fond"></div><div class="feuille-boite"><div class="feuille-poignee"><span></span><button type="button" class="feuille-x" aria-label="${T.fermerX || '×'}">×</button></div><div class="feuille-corps"></div><div class="feuille-pied"><button type="button" class="bouton voir-n"></button></div></div>`;
    feuille.querySelector('.feuille-corps').append(filtres);
    filtres.querySelectorAll('details.filtre').forEach((d) => { d.open = true; });
    document.body.append(feuille);
    DE.classList.add('bloque');
    document.body.style.top = `-${scrollAvant}px`;
    flottant.hidden = true;
    feuille.querySelector('.feuille-fond').addEventListener('click', fermer);
    feuille.querySelector('.feuille-x').addEventListener('click', fermer);
    feuille.querySelector('.voir-n').addEventListener('click', fermer);
    // Glisser vers le bas depuis la poignée (ou depuis le haut du contenu) pour fermer.
    const boite = feuille.querySelector('.feuille-boite'), corps = feuille.querySelector('.feuille-corps');
    let y0 = null, dy = 0;
    // Fermeture au doigt seulement depuis la poignée (20/11/2026 : en faisant défiler la liste en haut, toute la feuille
    // bougeait et sautait sur iPhone).
    boite.addEventListener('touchstart', (e) => { if (e.target.closest('.feuille-poignee') && !e.target.closest('.feuille-x')) { y0 = e.touches[0].clientY; dy = 0; } }, PAS);
    boite.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 0) boite.style.transform = `translateY(${dy}px)`; }, PAS);
    boite.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; boite.style.transform = ''; if (dy > 90) fermer(); });
    feuille.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); fermer(); return; }
      if (e.key === 'Tab') piegerTab(e, feuille, true);
    });
    appliquer();
    setTimeout(() => feuille?.querySelector('.voir-n')?.focus(PSC), 50);
  };
  function fermer() {
    if (!feuille) return;
    place.append(filtres);
    filtres.querySelectorAll('details.filtre').forEach((d) => d.removeAttribute('open'));
    place.style.minHeight = '';
    feuille.remove(); feuille = null;
    DE.classList.remove('bloque');
    document.body.style.top = '';
    scrollTo({ top: scrollAvant, behavior: 'instant' });
    // Filtres changés : on montre le début des résultats ; sinon on reste exactement où on était.
    const cible = qs('.liste');
    if (signature() !== etatAvant && cible && cible.getBoundingClientRect().top < 0) cible.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
    majFlottant();
    const liste = qs('.liste'); if (liste && !liste.hasAttribute('tabindex')) liste.setAttribute('tabindex', '-1');
    const retour = focusAvant && focusAvant !== document.body && document.contains(focusAvant) && focusAvant.offsetParent !== null ? focusAvant : flottant && !flottant.hidden ? flottant.querySelector('button') : liste;
    focusAvant = null;
    retour?.focus?.(PSC);
  }
  const majFlottant = () => {
    if (!flottant || !place || feuille) return;
    const r = place.getBoundingClientRect(), a = agenda.getBoundingClientRect();
    flottant.hidden = !(mobile.matches && r.bottom < 0 && a.bottom > innerHeight * 0.6);
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });
  if (place && flottant) {
    flottant.querySelector('button').addEventListener('click', ouvrir);
    // 08/12/2026 : « Plus de filtres » sous les pastilles
    qsa('.plus-filtres').forEach((b) => b.addEventListener('click', ouvrir));
    mobile.addEventListener?.('change', () => { if (!mobile.matches) fermer(); majFlottant(); });
  }
  // Boutons flottants (Filtres, retour en haut) : cachés quand on descend (ils ne masquent jamais une carte),
  // de retour dès qu'on remonte un peu — comme la barre de Safari.
  let attente = false, dernierY = scrollY, versLeBas = false;
  addEventListener('scroll', () => {
    if (attente || feuille) return;
    attente = true;
    requestAnimationFrame(() => {
      attente = false;
      const y = scrollY, d = y - dernierY;
      if (Math.abs(d) > 6) { versLeBas = d > 0; dernierY = y; }
      majFlottant(); if (haut) haut.hidden = mobile.matches || y < Math.max(900, innerHeight * 1.5);
      DE.classList.toggle('defile-bas', versLeBas && y > 300);
      // Barre d'onglets : cachée en descendant (lecture), revient en remontant ou en bas de page.
      const enBas = innerHeight + y >= DE.scrollHeight - 40;
      DE.classList.toggle('onglets-caches', versLeBas && y > 300 && !enBas && !DE.classList.contains('menu-ouvert'));
    });
  }, PAS);

  let promesse = null;
  // Carte : MapLibre (version compatible CSP, hébergée sur le site) + fonds vectoriels OpenFreeMap (gratuits, sans clé),
  // recolorés aux couleurs de Teufy (site/vendor/maplibre/teufy-style.json). Chargée seulement quand une carte s'affiche.
  // Une seule vue : la liste.
  const VENDOR = T.base + 'site/vendor/maplibre/', vue = 'liste';
  const chargerCarte = () => promesse ||= new Promise((ok, ko) => {
    const css = Object.assign(mk('link'), { rel: 'stylesheet', href: VENDOR + 'maplibre-gl.css' });
    const js = Object.assign(mk('script'), { src: VENDOR + 'maplibre-gl-csp.js' });
    js.onload = () => { try { window.maplibregl.setWorkerUrl(new URL(VENDOR + 'maplibre-gl-csp-worker.js', location.href).href); ok(window.maplibregl); } catch (e) { ko(e); } };
    js.onerror = () => { promesse = null; ko(); };
    document.head.append(css, js);
  });
  const nouvelleCarte = (ml, conteneur, opts) => {
    const m = new ml.Map({ container: conteneur, style: new URL(VENDOR + 'teufy-style.json', location.href).href, attributionControl: false, cooperativeGestures: false, dragRotate: false, pitchWithRotate: false, scrollZoom: false, ...opts });
    m.touchZoomRotate.disableRotation();
    m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-left');
    m.on('click', () => m.scrollZoom.enable());
    // Mentions OpenFreeMap / OSM posées au chargement, repliées aussitôt sur petite carte (E-04 : plus de décalage).
    m.once('load', () => { m.addControl(new ml.AttributionControl({ compact: true }), 'bottom-right'); if (conteneur.clientWidth < 720) conteneur.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); });
    return m;
  };
  // Le conteneur est positionné par MapLibre (transform) ; la goutte tournée est à l'intérieur.
  const repere = (html, cls = '') => { const e = mk('div'); e.className = 'repere-ancre'; const r = mk('div'); r.className = `repere ${cls}`.replace(/\s+/g, ' ').trim(); r.innerHTML = html; e.append(r); return e; };
  const nommer = (marqueur, nom) => { const e = marqueur.getElement(); e.setAttribute('aria-label', nom); e.setAttribute('role', 'button'); e.tabIndex = 0; return marqueur; };
  const el = (tag, cls, txt) => { const e = mk(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  // --- Animations ---------------------------------------------------------------------------------------------
  const io = 'IntersectionObserver' in window;
  const compter = (s) => {
    const n = +s.dataset.compte, pre = s.dataset.prefixe || '', suf = s.dataset.suffixe || '';
    if (reduit || !n) return;
    const t0 = performance.now();
    const pas = (t) => { const k = Math.min(1, (t - t0) / 1200); s.textContent = pre + Math.round(n * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  };
  const montrer = (e) => { e.classList.add('vu'); e.querySelectorAll('[data-compte]').forEach(compter); };
  const obs = io ? new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { montrer(x.target); obs.unobserve(x.target); } }), { rootMargin: '0px 0px -4% 0px' }) : null;
  qsa('.reveal').forEach((e) => (obs ? obs.observe(e) : montrer(e)));

  const obsCartes = io && !reduit ? new IntersectionObserver((es) => es.forEach((x) => {
    if (x.isIntersecting) { x.target.classList.add('entre'); obsCartes.unobserve(x.target); }
  }), { rootMargin: '0px 0px -6% 0px' }) : null;
  let premier = true;
  function animerCartes() {
    if (!obsCartes) { cartes.forEach((c) => c.classList.add('entre')); return; }
    requestAnimationFrame(() => { premier = false; });
    qsa('.liste .grille').forEach((g) => {
      [...g.querySelectorAll('.carte:not([hidden])')].forEach((c, i) => {
        c.style.setProperty('--i', i % 3);
        if (!premier) c.classList.remove('entre');
        obsCartes.observe(c);
      });
    });
  }
  // Vidéos : lecture seulement si le visiteur accepte les animations ; relancées si le navigateur les a mises en pause.
  qsa('video').forEach((v) => {
    if (reduit) { v.removeAttribute('autoplay'); v.pause(); return; }
    v.muted = true;
    const jouer = () => v.play().catch(() => {});
    v.addEventListener('ended', () => { v.currentTime = 0; jouer(); });
    v.addEventListener('pause', () => { if (!document.hidden && !reduit) setTimeout(jouer, 300); });
    jouer();
  });

  // Diaporama de l'accueil : les photos suivantes se chargent une fois la page affichée (la première arrive plus vite).
  addEventListener('load', () => setTimeout(() => qsa('.diaporama img[data-src]').forEach((i) => { if (i.dataset.srcset) i.srcset = i.dataset.srcset; i.src = i.dataset.src; }), 1500));

  // --- Comptes à rebours (soirées très attendues, page de chaque soirée) : mis à jour chaque seconde -------------
  const rebours = [...qsa('.rebours[data-debut]')];
  const deux = (n) => String(n).padStart(2, '0');
  const majRebours = () => {
    const t0 = Date.now(), [uj, uh, um] = T.u || ['j', 'h', 'min'];
    for (const e of rebours) {
      // Contrôle terrain du 12/12/2026 (« 08 h 59 min » à 15 h pour une soirée à minuit) : le reste est arrondi à la minute
      // supérieure, comme la différence des deux heures affichées (23 h 00 − 15 h 00 = 09 h 00 pendant toute la minute 15 h 00).
      const r = Math.ceil((Date.parse(e.dataset.debut) - t0) / 6e4) * 6e4;
      const bloc = e.closest('.rebours-bloc, .demande');
      // 03/12/2026 (contrôle terrain) : « LA SOIRÉE COMMENCE DANS C'est parti ! » : une fois commencée, le titre « commence dans » se cache.
      if (r <= 0) { e.textContent = t0 - Date.parse(e.dataset.debut) < 6 * 3600e3 ? (T.cestParti || '') : ''; if (bloc && !e.textContent) bloc.hidden = true; const titre = bloc?.querySelector('.pied-titre'); if (titre) titre.hidden = true; continue; }
      if (!e.dataset.long && r > 7 * 864e5) { if (bloc?.classList.contains('demande')) e.textContent = ''; continue; }
      const j = Math.floor(r / 864e5), h = Math.floor(r / 3600e3) % 24, m = Math.floor(r / 60e3) % 60;
      // Panel tour 4 (08/12/2026) : le compte à rebours de la fiche défilait à la seconde en très gros : il dit maintenant
      // discrètement « 3 j 04 h » (ou « 04 h 12 min » le jour même), mis à jour toutes les 30 s, sans secondes.
      e.textContent = e.dataset.long
        ? texteRebours(r, [uj, uh, um])
        : `${T.dans || ''} ${j ? `${j} ${uj} ` : ''}${deux(h)} ${uh} ${deux(m)} ${um}`;
    }
  };
  if (rebours.length) { majRebours(); setInterval(majRebours, 30000); }
  // Contrôle terrain du 09/12/2026 : fiche d'une soirée passée (la page n'est reconstruite qu'une fois par jour) : « Soirée terminée »
  // sous le titre, et plus de bouton Billets / Infos ni de barre Billets (data-fin : fin connue, sinon fin estimée par le site).
  const ficheFin = qs('article.fiche[data-fin]');
  const soireeTerminee = () => { const f = Date.parse(ficheFin?.dataset.fin || ''); if (!Number.isFinite(f) || Date.now() < f) return false;
    if (!ficheFin.querySelector('.soiree-terminee')) { const p = mk('p'); p.className = 'soiree-terminee'; p.setAttribute('role', 'status'); p.textContent = T.terminee || 'Soirée terminée'; const a = ficheFin.querySelector('.fiche-cle-actions'); if (a) a.before(p); else ficheFin.querySelector('h1')?.after(p); }
    qsa('.fiche-cle-actions .bouton, .fiche-cle-actions .pas-billets, .barre-billets, .rebours-bloc').forEach((x) => x.remove());
    return true; };
  if (ficheFin && !soireeTerminee()) { const minuterie = setInterval(() => { if (soireeTerminee()) clearInterval(minuterie); }, 60000); }

  // --- Mini-carte du lieu (page d'une soirée) : chargée seulement quand elle arrive à l'écran ---------------------
  const mini = qs('.mini-carte');
  if (mini) {
    // Sans WebGL (vieux appareil, mode économie, navigateur restreint) : pas de carte, mais l'adresse et l'itinéraire.
    const webgl = () => { try { const c = mk('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };
    const repli = () => {
      mini.classList.add('sans-carte'); mini.removeAttribute('role');
      const a = el('a', 'bouton contour', `${mini.dataset.nom} →`); a.href = `https://www.google.com/maps/search/?api=1&query=${mini.dataset.lat},${mini.dataset.lng}`; a.target = '_blank'; a.rel = 'noopener';
      mini.replaceChildren(a);
    };
    const ouvrir = async () => {
      if (!webgl()) return repli();
      let ml; try { ml = await chargerCarte(); } catch { return repli(); }
      const ll = [+mini.dataset.lng, +mini.dataset.lat];
      let m; try { m = nouvelleCarte(ml, mini, { center: ll, zoom: 15 }); } catch { return repli(); }
      m.on('error', (e) => { if (/webgl/i.test(String(e?.error?.message || e?.error?.statusMessage || ''))) repli(); });
      nommer(new ml.Marker({ element: repere('<b>♪</b>', 'seul'), anchor: 'bottom' }).setLngLat(ll).addTo(m), mini.dataset.nom);
    };
    if ('IntersectionObserver' in window) { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); ouvrir(); } }, { rootMargin: '300px' }); o.observe(mini); } else ouvrir();
  }

  // --- Page d'une soirée sur téléphone : barre « Billets » en bas dès que les boutons principaux sont hors écran ---
  // 08/12/2026 (panel tour 2) : le bouton Billets n'est plus que dans l'en-tête : c'est lui qu'on surveille.
  const barre = document.querySelector('.barre-billets'), actions = document.querySelector('.fiche-cle-actions') || document.querySelector('.fiche-actions');
  if (barre && actions && 'IntersectionObserver' in window) {
    // 23/11/2026 (testeur visuel, 360 × 740) : la barre recouvrait le titre de la soirée à l'arrivée. Elle n'apparaît que quand ni
    // le titre ni les boutons ne sont à l'écran.
    const titre = qs('main h1'), vus = new Map();
    const maj = () => { barre.hidden = [...vus.values()].some(Boolean); };
    const obs = new IntersectionObserver((l) => { l.forEach((e) => vus.set(e.target, e.isIntersecting)); maj(); });
    obs.observe(actions); if (titre) obs.observe(titre);
  }

  // --- Panel tour 17 (09/12/2026) : au texte agrandi (200 %), l'en-tête et la barre « Billets » (ou « Je cherche ») prenaient
  // 31 % de l'écran. Au-delà d’environ 20 % de la hauteur (22 %, pour qu’un téléphone de 640 px garde sa barre au texte normal), ces barres ne collent plus (classe « collants-lourds », style.css).
  const collants = ['.barre', '.je-cherche', '.barre-billets'].map((s) => qs(s)).filter(Boolean);
  if (collants.length) {
    const hauteur = (el) => {
      if (getComputedStyle(el).display === 'none' && !el.hidden) return 0;
      const cache = el.hidden; if (cache) { el.style.visibility = 'hidden'; el.hidden = false; }
      const h = el.getBoundingClientRect().height;
      if (cache) { el.hidden = true; el.style.visibility = ''; }
      return h;
    };
    const mesurer = () => {
      const html = DE, ecran = innerHeight || 1;
      const [tete, ...autres] = collants[0].matches('.barre') ? collants : [null, ...collants];
      const hTete = tete ? hauteur(tete) : 0, total = hTete + autres.reduce((n, el) => n + hauteur(el), 0);
      html.classList.toggle('collants-lourds', total > ecran * 0.22);
      html.classList.toggle('barre-lourde', hTete > ecran * 0.22);
    };
    mesurer(); addEventListener('resize', mesurer);
    if ('ResizeObserver' in window) { let att = 0; const ro = new ResizeObserver(() => { cancelAnimationFrame(att); att = requestAnimationFrame(mesurer); }); [...collants, document.body].forEach((el) => ro.observe(el)); }
  }

  // --- Démarrage -----------------------------------------------------------------------------------------------
  const q0 = new URLSearchParams(location.search).get('q');
  // panel tour 24 : la réponse en haut
  if (q0 && champs.length) { champs.forEach((c) => { c.value = q0; const x = c.parentElement.querySelector('.effacer'); if (x) x.hidden = false; }); etat.qBrut = q0; etat.q = qSansIntention(aliasRech(norm(q0))); if (agenda) setTimeout(() => { if (cartes.length) { allerReponse(); garderReponse(); } else agenda.scrollIntoView(); }, 60); }
  // 09/12/2026 : un lien ?liste= l'emporte sur les filtres mémorisés de l'onglet
  if (!q0 && !listePartagee.size && cartes.length && document.querySelector('.filtres')) reprendreFiltres();
  if (q0 && cartes.length) { interpreter(); allerVersLieux = Date.now(); }
  if (cartes.length || qs('.filtres')) appliquer(); else animerCartes();
  // Fiche soirée (ordinateur) : les blocs secondaires (le lieu, ta nuit complète) passent sous l'affiche tant que la
  // colonne de gauche est plus courte, pour que les deux colonnes finissent à la même hauteur.
  const equilibrerFiche = () => {
    const aside = qs('.fiche-aside'), infos = qs('.fiche-infos'); if (!aside || !infos) return;
    const blocs = [...qsa('.fiche-infos > .fiche-lieu, .fiche-infos > .nuit-complete, .fiche-aside > .fiche-lieu, .fiche-aside > .nuit-complete')];
    const source = infos.querySelector('.source-fiche');
    // ordre d'origine (mobile)
    blocs.forEach((b) => source ? source.before(b) : infos.append(b));
    if (!matchMedia('(min-width: 860px)').matches) return;
    const gauche = () => qs('.fiche-affiche').offsetHeight + aside.offsetHeight;
    for (const b of blocs) { const avant = Math.abs(infos.offsetHeight - gauche()); aside.append(b); if (Math.abs(infos.offsetHeight - gauche()) >= avant) { (source ? source.before(b) : infos.append(b)); } }
  };
  equilibrerFiche(); addEventListener('resize', () => { clearTimeout(equilibrerFiche.t); equilibrerFiche.t = setTimeout(equilibrerFiche, 200); }, PAS);
  // Carte texte : le style trop long pour la place (« Drum & Bass » sur 3 lignes dans une vignette de 86 px) est réduit pas à
  // pas jusqu'à tenir entier, au lieu d'être coupé (« DRUM &… ») ; recalculé quand la largeur change.
  function ajusterStyles() {
    for (const e of qsa('.vtypo .vt-style')) {
      if (e.offsetParent === null) continue;
      e.style.fontSize = '';
      for (let i = 0; i < 7; i++) {
        const r = document.createRange(); r.selectNodeContents(e); const rr = [...r.getClientRects()].filter((q) => q.width); if (!rr.length) break;
        const boite = e.getBoundingClientRect(), taille = parseFloat(getComputedStyle(e).fontSize);
        if (!styleDeborde({ lignes: new Set(rr.map((q) => Math.round(q.top))).size, basTexte: Math.max(...rr.map((q) => q.bottom)), basBoite: boite.bottom, taille })) break;
        e.style.fontSize = `${(taille * 0.88).toFixed(1)}px`;
      }
    }
  }
  ajusterStyles(); addEventListener('resize', () => { clearTimeout(ajusterStyles.t); ajusterStyles.t = setTimeout(ajusterStyles, 200); }, PAS);
  if (document.fonts?.ready) document.fonts.ready.then(ajusterStyles);
  completerRangees(); completerAutres(); new MutationObserver(() => { clearTimeout(completerAutres.t); completerAutres.t = setTimeout(completerAutres, 60); }).observe(qs('main') || document.body, { subtree: true, attributes: true, attributeFilter: ['hidden', 'class'], childList: true });
  // pages sans filtres (festivals, fiche soirée, lieux…)
  majFlottant();
  // 08/12/2026 : l'accueil n'a plus de champ dans l'agenda, la loupe mène au champ du haut (#recherche-hero).
  const allerRecherche = (doux) => { const ici = byId('recherche'), c = ici || byId('recherche-hero'), cible = ici ? agenda : c?.closest('form, .hero-recherche') || c; if (!c || !cible) return false; cible.scrollIntoView({ behavior: doux && !reduit ? 'smooth' : 'auto', block: ici ? 'start' : 'center' }); setTimeout(() => c.focus(PSC), doux ? 350 : 80); return true; };
  // Panel tour 22 : la loupe ouvre la couche de recherche (script de l'en-tête, SCRIPT_COUCHE de src/site.mjs) ; ces chemins ne servent
  // plus que si la couche manque (ancienne page en cache). Arrivée sur …/#recherche : la couche s'ouvre aussi.
  const ouvrirCouche = () => !!(document.getElementById('couche-rech') && window.teufyOuvrirRecherche?.());
  if (location.hash === '#recherche' && !ouvrirCouche()) allerRecherche(false);
  qs('a.loupe[href="#recherche"]')?.addEventListener('click', (e) => { if (allerRecherche(true)) e.preventDefault(); });
  addEventListener('hashchange', () => { if (location.hash === '#recherche' && !ouvrirCouche()) allerRecherche(true); });
  // --- Navigation mobile : menu plein écran + barre d'onglets (Agenda, Ce soir, Chercher, Favoris, Menu) ---------
  const menu = byId('menu');
  let avantMenu = null;
  // terrain 12/12 : le bouton Retour du téléphone ferme le menu plein écran au lieu de quitter la page
  const fermerMenu = () => { if (!menu || menu.hidden) return; menu.hidden = true; DE.classList.remove('menu-ouvert'); if (history.state?.menu) history.back(); else if (location.hash === '#menu') history.replaceState(null, '', location.pathname + location.search); avantMenu?.focus(PSC); };
  const ouvrirMenu = () => { if (!menu) return; avantMenu = document.activeElement; menu.hidden = false; DE.classList.add('menu-ouvert'); menu.querySelector('.menu-corps').scrollTop = 0; menu.querySelector('.menu-x').focus(PSC); history.state?.menu || history.pushState({ menu: 1 }, ''); };
  addEventListener('popstate', () => history.state?.menu || fermerMenu());
  // terrain 16/12 : retour sur l'entrée du menu après un lien suivi : une seule pression sur Retour
  const revenir = () => (history.state?.menu || location.hash == '#menu') && (menu?.hidden ? history.back() : fermerMenu()); addEventListener('pageshow', revenir);
  qsa('[data-menu]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); if (menu.hidden) ouvrirMenu(); else fermerMenu(); }));
  menu?.querySelector('.menu-x').addEventListener('click', (e) => { e.preventDefault(); fermerMenu(); });
  menu?.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && a.hash && a.pathname === location.pathname && !a.hasAttribute('data-chercher')) fermerMenu(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerMenu(); });
  // Le focus reste dans le menu plein écran tant qu'il est ouvert (fenêtre modale : 23/11/2026, la touche Tab passait derrière).
  menu?.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !menu.hidden) piegerTab(e, menu);
  });
  performance.getEntriesByType('navigation')[0]?.type == 'back_forward' ? revenir() : location.hash == '#menu' && ouvrirMenu();
  // « Chercher » : sur une page d'agenda, ouvre directement la recherche et les filtres (feuille sur mobile).
  const ouvrirRecherche = (doux) => {
    if (!filtres) return false;
    fermerMenu();
    // 09/12/2026 (directeur : « la loupe ne permet même pas de chercher un événement, un bar ou une boîte ») : sur l'accueil le
    // champ de recherche est en haut de page, pas dans la feuille des filtres ; la loupe ouvrait la feuille sans champ. Elle
    // amène maintenant au champ de recherche de la page et ouvre le clavier ; la feuille ne s'ouvre que si elle a son champ.
    if (mobile.matches) {
      const dansFeuille = feuille?.querySelector('input[type="search"]');
      if (dansFeuille) { ouvrir(); setTimeout(() => dansFeuille.focus(PSC), 80); return true; }
      const champ = qs('form.recherche input[type="search"], input[type="search"]');
      if (champ) { champ.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); champ.focus(PSC); return true; }
      ouvrir(); return true;
    }
    return allerRecherche(doux);
  };
  qsa('[data-chercher]').forEach((a) => a.addEventListener('click', (e) => { if (ouvrirRecherche(true)) e.preventDefault(); }));
  if (location.hash === '#recherche' && mobile.matches && !document.getElementById('couche-rech')) ouvrirRecherche(false);
  // « Favoris » : affiche les soirées enregistrées (filtre « ♥ Favoris » de l'agenda), avec leur nombre sur l'onglet.
  const montrerFavoris = () => {
    const b = qs('.filtres .groupe[data-filtre="quand"] button[data-v="favoris"]');
    if (!b || !agenda) return false;
    fermerMenu(); b.click(); agenda.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth' });
    if (!favoris.size && T.aucunFav) toast(T.aucunFav);
    return true;
  };
  qsa('[data-favoris]').forEach((a) => a.addEventListener('click', (e) => { if (montrerFavoris()) e.preventDefault(); }));
  if (location.hash === '#favoris') setTimeout(montrerFavoris, 120);
  // Proposition de langue (panel critique du 08/12/2026 : un touriste dont le téléphone est en anglais, italien, espagnol,
  // chinois ou arabe arrivait sur une page française sans le savoir). Petit bandeau en bas, jamais pour un visiteur dont le
  // navigateur est en français, jamais de redirection forcée ; « × » le referme pour de bon sur cet appareil.
  try {
    const l = langueProposee(DE.lang, navigator.languages?.length ? navigator.languages : [navigator.language]);
    const alt = l && qs(`link[rel="alternate"][hreflang="${l}"]`);
    let refus = false; try { refus = !!localStorage.getItem('teufy-langue-refus'); } catch {}
    if (alt && !refus) {
      // L'ancien lien « #carte » (carte générale retirée) n'est pas recopié vers l'autre langue : il mène à l'agenda.
      const u = new URL(alt.href, location.href), [txt, voir, fermerTxt] = TEXTES_LANGUE[l];
      const b = mk('div'); b.className = 'propose-langue'; b.lang = l; b.dir = l === 'ar' ? 'rtl' : 'ltr'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', txt);
      b.innerHTML = `<span>${echap(txt)}</span><a href="${echap(u.pathname + location.search + (location.hash === '#carte' ? '#agenda' : location.hash))}" hreflang="${l}">${echap(voir)}</a><button type="button" aria-label="${echap(fermerTxt)}">×</button>`;
      b.querySelector('button').addEventListener('click', () => { b.remove(); try { localStorage.setItem('teufy-langue-refus', l); } catch {} });
      // Panel tour 4 (08/12/2026) : fixé en bas, le bandeau recouvrait les filtres de style et « Organisé par ». Il est
      // maintenant posé dans la page, sous l'en-tête, avant le contenu : il ne recouvre plus rien (et rien ne le recouvre).
      const main = qs('main');
      // Panel tour 5 : la place est réservée dès le premier affichage (.pl-place, classe « pl » posée dans l'en-tête) :
      // le bandeau s'y glisse sans décaler la page.
      const place = qs('.pl-place');
      if (place) { DE.classList.add('pl'); b.classList.add('dans-page'); place.append(b); b.querySelector('button').addEventListener('click', () => { DE.classList.remove('pl'); }); }
      else if (main) { b.classList.add('dans-page'); main.before(b); } else {
        // Page sans <main> (cas de secours) : fixé en bas, au-dessus des éléments fixés (onglets, barre Billets), comme avant.
        const placer = () => {
          let haut = innerHeight;
          document.querySelectorAll('.onglets, .barre-billets').forEach((el) => {
            if (el.hidden || getComputedStyle(el).position !== 'fixed' || getComputedStyle(el).display === 'none') return;
            const r = el.getBoundingClientRect(); if (r.height && r.top > innerHeight / 2 && r.top < haut) haut = r.top;
          });
          b.style.setProperty('--pl-bas', `${Math.max(0, Math.round(innerHeight - haut))}px`);
        };
        addEventListener('scroll', placer, PAS); addEventListener('resize', placer);
        document.body.append(b); placer();
      }
    }
  } catch {}
  // terrain 12/12 (à 2 h, « 75 soirées à venir » pour 68) : compteurs moins les soirées finies (data-fins)
  qsa('[data-fins]').forEach((el) => { let p = 0; const b = el.dataset.nbAvenir || el.textContent.trim(), n = b - el.dataset.fins.split(',').filter((x) => (p += +x) * 6e4 <= maintenant).length;
    if (n < b) { el.textContent = el.textContent.replace(b, n); el.hidden = n < 1; el.ariaLabel &&= el.ariaLabel.replace(b, n); } });
  // Pastilles « Ce soir » (nombre de soirées de ce soir) et « Actus » (actus pas encore lues sur cet appareil).
  try {
    const N = JSON.parse(qs('.onglets')?.dataset.notif || '{}');
    // Seulement les soirées de ce soir pas encore finies, comme la page Ce soir (28/11/2026 : 21 affiché à 2 h pour 13 en cours).
    // terrain 12/12 : [début, fin] quand la fin est connue ; l'after avant 6 h est rangé la veille (src/site.mjs)
    const S = (N.soirs || {})[auj]; const nSoir = Array.isArray(S) ? S.filter((t) => maintenant < (t[1] ?? t + DUREE / 6e4) * 6e4).length : (S || 0);
    const pastille = (el, n, cls) => { if (!el || el.querySelector(`.${cls}`)) return; const b = mk('b'); b.className = `nb-notif ${cls}`; b.textContent = n > 99 ? '99+' : n; b.setAttribute('aria-label', n); el.append(b); };
    if (nSoir) {
      qsa('.nb-soir').forEach((b) => { b.textContent = nSoir > 99 ? '99+' : nSoir; b.hidden = false; });
      qsa('.nav a[href$="ce-soir/"], .menu-complet a[href$="ce-soir/"]').forEach((a) => pastille(a, nSoir, 'n-soir'));
    }
    const surActus = /\/actus\/?$/.test(location.pathname);
    // Panel critique du 08/12/2026 (pastille « 6 » sur Menu dès la première visite, prise pour des messages non lus) :
    // seulement les actus parues depuis la visite précédente sur cet appareil ; rien à la toute première visite.
    let ls = null, ss = null; try { ls = localStorage; ss = sessionStorage; } catch {}
    const depuis = depuisVisite(ls, ss, Date.now());
    if (surActus) { try { localStorage.setItem('teufy-actus-vu', Date.now()); } catch {} }
    const nActus = surActus ? 0 : (N.actus || []).filter((d) => d > depuis).length;
    if (nActus) {
      qsa('.nb-actus').forEach((b) => { b.textContent = nActus > 9 ? '9+' : nActus; b.hidden = false; });
      qsa('.nav-haut a[href$="actus/"], .menu-complet a[href$="actus/"], .g-teufy>summary').forEach((a) => pastille(a, nActus, 'n-actus'));
    }
  } catch {}
  const majNbFav = () => { const I = IDS_EN_LIGNE.ids, n = I ? [...favoris].filter((d) => I.has(d)).length : favoris.size;
    qsa('.nb-fav:not(.nb-soir):not(.nb-actus)').forEach((b) => { b.textContent = n; b.hidden = !n; }); favoris.size && chargerIdsEnLigne(majNbFav); };
  majNbFav(); document.addEventListener('click', (e) => { if (e.target.closest('.coeur')) setTimeout(majNbFav, 0); });

  // Carrousels (Ce soir, photos) : flèches sur ordinateur à la place de la barre de défilement du navigateur ;
  // elles disparaissent au début et à la fin ; un fondu signale qu'il reste des cartes à droite.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const en = DE.lang !== 'fr';
    qsa('.rangee, .photos').forEach((r) => {
      if (r.parentElement.querySelector(':scope > .fleche')) return;
      r.parentElement.classList.add('a-fleches');
      const f = (sens) => { const b = mk('button'); b.type = 'button'; b.className = `fleche ${sens < 0 ? 'prec' : 'suiv'}`;
        { const L = ({ fr: ['Précédent', 'Suivant'], en: ['Previous', 'Next'], it: ['Precedente', 'Successivo'], es: ['Anterior', 'Siguiente'], zh: ['上一个', '下一个'], ar: ['السابق', 'التالي'] })[langueCourte()] || ['Précédent', 'Suivant']; b.setAttribute('aria-label', sens < 0 ? L[0] : L[1]); }
        b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${sens < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        b.addEventListener('click', () => r.scrollBy({ left: sens * Math.max(240, r.clientWidth * 0.85) * (document.dir === 'rtl' ? -1 : 1), behavior: reduit ? 'auto' : 'smooth' }));
        r.after(b); return b; };
      const p = f(-1), n = f(1);
      // rien ne change sur la rangée elle-même pendant le défilement (Safari iPhone la ramenait au début)
      const maj = () => { const x = Math.abs(r.scrollLeft), max = r.scrollWidth - r.clientWidth - 2; p.hidden = x <= 2; n.hidden = x >= max; };
      r.addEventListener('scroll', maj, PAS); addEventListener('resize', maj); new ResizeObserver(maj).observe(r); maj();
    });
  }
  // Anciens liens « …/#carte » (partagés avant le retrait de la carte générale) : on arrive sur l'agenda.
  if (location.hash === '#carte') { history.replaceState(null, '', location.pathname + location.search + '#agenda'); setTimeout(() => agenda?.scrollIntoView(), 50); }
})();

// --- Vitesse : cache du navigateur (sw.js) et préchargement des pages au survol / au toucher d'un lien -----------
(() => {
  const icone = qs('link[rel=icon]');
  const racine = icone ? icone.href.replace(/site\/img\/[^/]+$/, '') : null;
  if (racine && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker.register(racine + 'sw.js', { scope: racine }).catch(() => {}));
  const vus = new Set();
  // Les pages récentes demandent déjà au navigateur de précharger les liens survolés ou touchés (règles « speculationrules »
  // de src/site.mjs) : le préchargement maison ne sert alors que de repli (Safari, Firefox).
  const regles = HTMLScriptElement.supports?.('speculationrules') && qs('script[type=speculationrules]');
  const precharger = (e) => {
    if (regles) return;
    const a = e.target.closest?.('a[href]');
    if (!a || a.target === '_blank' || a.origin !== location.origin || a.hash && a.pathname === location.pathname || vus.has(a.href) || /\.(ics|mp4|jpg|png|webp)$/.test(a.pathname)) return;
    if (navigator.connection?.saveData) return;
    vus.add(a.href);
    const l = mk('link'); l.rel = 'prefetch'; l.href = a.href; document.head.appendChild(l);
  };
  addEventListener('pointerover', precharger, PAS);
  addEventListener('touchstart', precharger, PAS);
  // Glisser n'est pas cliquer : dans les rangées qui défilent sur le côté, un clic qui suit un déplacement du doigt
  // (ou de la souris) de plus de 10 px est ignoré (sinon un simple glissement ouvrait une soirée sur iPhone).
  { let x0 = 0, y0 = 0, bouge = false;
    const DEFILANTS = '.rangee, .cartes-texte, .nav, .liens-styles, .posts, .vitrine-grille';
    addEventListener('pointerdown', (e) => { if (!e.target.closest(DEFILANTS)) return; x0 = e.clientX; y0 = e.clientY; bouge = false; }, { passive: true, capture: true });
    addEventListener('pointermove', (e) => { if (!bouge && e.target.closest(DEFILANTS) && (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10)) bouge = true; }, { passive: true, capture: true });
    // le navigateur a pris le défilement
    addEventListener('pointercancel', (e) => { if (e.target.closest?.(DEFILANTS)) bouge = true; }, { passive: true, capture: true });
    addEventListener('scroll', (e) => { if (e.target instanceof Element && e.target.matches(DEFILANTS)) bouge = true; }, { passive: true, capture: true });
    addEventListener('click', (e) => { const glisse = bouge; bouge = false; if (glisse && e.target.closest(DEFILANTS)) { e.preventDefault(); e.stopPropagation(); } }, { capture: true });
  }
  // Changement de page fluide (08/12/2026, directeur : « qu'on voie que c'est lié, pas juste une page statique ») :
  // la page glisse en fondu (style.css), l'en-tête reste en place, l'affiche de la soirée touchée vole de sa carte à sa
  // fiche et revient au retour, une fine barre corail montre que la page suivante charge. Le nom « affiche-soiree » est
  // posé ici au dernier moment, sur un seul élément de la page (deux éléments du même nom annulent la transition) ;
  // les pages déjà en ligne (sans le nom dans leur style) en profitent aussi. Navigateurs sans transitions : rien ne change.
  const html = DE, NOM = 'affiche-soiree';
  const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const visuelCarte = (c) => c?.querySelector('.affiche img.principale, .affiche .vignette') || null;
  const visuelFiche = () => qs('.fiche-affiche > img:not(.fond-flou), .fiche-affiche > .affiche-fiche');
  const aLEcran = (el) => { const r = el?.getBoundingClientRect(); return !!r && r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
  const nommes = new Set();
  const effacer = () => { nommes.forEach((el) => { el.style.viewTransitionName = ''; }); nommes.clear(); };
  const nommer = (el, nom) => { el.style.viewTransitionName = nom; nommes.add(el); };
  // el : l'affiche à faire voler (ou null : aucune). L'affiche de la fiche ouverte est neutralisée si ce n'est pas elle.
  const lier = (el) => {
    effacer(); const f = visuelFiche();
    if (!el || reduit() || !aLEcran(el)) { if (f) nommer(f, 'none'); return; }
    if (f && f !== el) nommer(f, 'none');
    nommer(el, NOM);
  };
  const carteDe = (id) => [...qsa(`.carte[data-id="${CSS.escape(id)}"]`)].map(visuelCarte).find(aLEcran) || null;
  let dernierLien = null;
  // Affiche de départ pour aller vers « cible » : la carte touchée, sinon une carte visible de la même soirée ; depuis une
  // fiche vers une page sans cette soirée, l'affiche de la fiche (elle revient vers sa carte au retour).
  const depart = (cible) => {
    const id = idSoiree(cible);
    if (!id) return visuelFiche();
    const c = dernierLien && idSoiree(dernierLien.href) === id ? dernierLien.closest('.carte') : null;
    return (c && aLEcran(visuelCarte(c)) && visuelCarte(c)) || carteDe(id);
  };
  const lienInterne = (e, a) => a && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && a.target !== '_blank' && !a.hasAttribute('download') && a.origin === location.origin && !(a.hash && a.pathname === location.pathname) && !/\.(ics|mp4|jpg|png|webp)$/.test(a.pathname);
  addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]'); if (!lienInterne(e, a)) return;
    dernierLien = a;
    html.classList.remove('arrive'); html.classList.add('en-route'); clearTimeout(lienInterne.t); lienInterne.t = setTimeout(() => html.classList.remove('en-route'), 10000);
    try { sessionStorage.setItem('teufy-depart', String(Date.now())); } catch {}
    // navigateurs sans « pageswap » (Safari) : on décide au clic
    if (!('onpageswap' in window)) lier(depart(a.href));
  });
  // Juste avant la photo de la page de départ : on sait où l'on va (lien, bouton précédent, geste de retour).
  addEventListener('pageswap', (e) => { if (e.viewTransition) lier(depart(e.activation?.entry?.url || dernierLien?.href || '')); });
  // Page gardée en mémoire (retour) : on enlève les noms et la barre restés du départ.
  addEventListener('pageshow', (e) => { html.classList.remove('en-route'); if (e.persisted) effacer(); });
  addEventListener('pagereveal', (e) => {
    html.classList.remove('vt-retour');
    const vt = e.viewTransition; if (!vt) return;
    const act = window.navigation?.activation;
    if (estRetour(act)) html.classList.add('vt-retour');
    const id = idSoiree(act?.from?.url || '');
    // fiche d'arrivée : son affiche reçoit celle de la carte
    if (visuelFiche()) lier(visuelFiche());
    // retour d'une fiche : l'affiche revient se poser sur sa carte
    else if (id) lier(carteDe(id));
    vt.finished.finally(() => { effacer(); html.classList.remove('vt-retour'); });
  });
  // Fin de la barre de chargement sur la page d'arrivée (la page préchargée attend d'être vraiment affichée).
  const arrivee = () => { try {
    const t = Number(sessionStorage.getItem('teufy-depart')); sessionStorage.removeItem('teufy-depart');
    if (finirBarre(t, Date.now())) { html.classList.add('arrive'); setTimeout(() => html.classList.remove('arrive'), 700); }
  } catch {} };
  if (document.prerendering) document.addEventListener('prerenderingchange', arrivee, { once: true }); else arrivee();
  // Retour au toucher : l'élément s'enfonce dès le contact (sans attendre la fin du geste) et revient en douceur.
  // Au doigt, 50 ms d'attente : un simple défilement de la page n'enfonce rien.
  { let appuye = null, minuterie = 0;
    const relacher = () => {
      clearTimeout(minuterie); const el = appuye; appuye = null; if (!el?.classList.contains('appui')) return;
      const s = getComputedStyle(el).scale; el.classList.remove('appui');
      if (s && s !== 'none' && s !== '1' && !reduit() && el.animate) el.animate({ scale: [s, '1'] }, { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
    };
    addEventListener('pointerdown', (e) => {
      relacher(); if (!e.isPrimary || e.button > 0) return;
      const el = cibleAppui(e.target); if (!el) return;
      appuye = el;
      if (e.pointerType === 'mouse') el.classList.add('appui'); else minuterie = setTimeout(() => appuye === el && el.classList.add('appui'), 50);
    }, { passive: true, capture: true });
    for (const t of ['pointerup', 'pointercancel', 'dragstart', 'contextmenu']) addEventListener(t, relacher, { passive: true, capture: true });
    addEventListener('scroll', () => appuye && relacher(), { passive: true, capture: true });
    addEventListener('pagehide', relacher);
  }
  addEventListener('focusin', precharger);
})();

// Abonnement à l'agenda (13/11/2026, « j'ai choisi Google et rien ne se passe ») : le bon bouton en premier selon le
// téléphone, et la marche à suivre affichée (l'appli Google Agenda ne sait pas ouvrir un lien d'abonnement).
qsa('.abonnement').forEach((a) => {
  const ua = navigator.userAgent, android = /android/i.test(ua), apple = /iphone|ipad|macintosh/i.test(ua) && !android;
  const g = a.querySelector('.abo-google'), ap = a.querySelector('.abo-apple');
  if (android && g && ap) { g.classList.remove('contour'); ap.classList.add('contour'); g.parentElement.prepend(g); a.querySelector('.abo-aide-android')?.removeAttribute('hidden'); }
  if (apple) a.querySelector('.abo-aide-apple')?.removeAttribute('hidden');
});


// 26/12/2026 (skills du fondateur) : pastille qui glisse vers le choix voisin (villes, rubriques), compteur « N soirées » en fondu,
// champ en défaut qui tremble (formulaires pros). Rien si l'utilisateur réduit les animations.
(() => { try {
  const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches, o = { duration: 250, easing: 'cubic-bezier(.22,1,.36,1)' };
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('.puce'), g = b?.closest('.filtre-villes,.jc-villes,.jc-rubriques'), de = g?.querySelector('.puce.actif');
    if (!de || de === b || calme() || !g.animate) return;
    g._g?.cancel();
    const x0 = de.offsetLeft, y0 = de.offsetTop, w0 = de.offsetWidth;
    requestAnimationFrame(() => {
      const l = [...g.querySelectorAll('.puce')], vers = g.querySelector('.puce.actif');
      if (!vers || !de.isConnected || Math.abs(l.indexOf(vers) - l.indexOf(de)) !== 1) return;
      vers.style.transition = de.style.transition = 'none';
      const fond = getComputedStyle(vers).backgroundColor, cA = getComputedStyle(vers).color, cI = getComputedStyle(de).color;
      vers.style.transition = de.style.transition = '';
      const p = document.createElement('span'), w = vers.offsetWidth; p.className = 'puce-glisse';
      Object.assign(p.style, { left: `${vers.offsetLeft}px`, top: `${vers.offsetTop}px`, width: `${w}px`, height: `${vers.offsetHeight}px`, backgroundColor: fond });
      de.classList.add('glisse-de'); vers.classList.add('glisse-vers'); g.classList.add('glisse'); g.append(p);
      const a = p.animate([{ transform: `translate(${x0 - vers.offsetLeft}px,${y0 - vers.offsetTop}px)`, width: `${w0}px` }, { transform: 'none', width: `${w}px` }], o);
      vers.animate([{ color: cI }, { color: cI, offset: 0.5 }, { color: cA }], o); de.animate([{ color: cA }, { color: cI, offset: 0.5 }, { color: cI }], o);
      g._g = a; a.onfinish = a.oncancel = () => { if (g._g === a) g._g = null; p.remove(); g.classList.remove('glisse'); de.classList.remove('glisse-de'); vers.classList.remove('glisse-vers'); };
    });
  }, true);
  const mo = window.MutationObserver && new MutationObserver((l) => l.forEach((m) => {
    const n = (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest?.('.nb-res'), t = n?.textContent;
    if (!n || n.dataset.vu === t) return;
    if (n.dataset.vu && t && !calme()) n.animate?.([{ opacity: 0, filter: 'blur(2px)' }, { opacity: 1, filter: 'none' }], { duration: 150 });
    n.dataset.vu = t;
  }));
  document.querySelectorAll('.nb-res').forEach((n) => { n.dataset.vu = n.textContent; mo?.observe(n, { childList: true, characterData: true, subtree: true }); });
  document.addEventListener('click', (e) => {
    const f = e.target.closest?.('.form-contact [data-envoi]')?.closest('.form-contact'), r = f?.querySelector('.retour-form');
    if (r) requestAnimationFrame(() => { if (r.hidden || r.classList.contains('ok') || calme()) return;
      const c = f.contains(document.activeElement) && document.activeElement.matches('input,select,textarea') ? document.activeElement : r;
      c.animate?.([0, -8, 8, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 400 }); });
  }, true);
} catch {} })();
// Mesure d'audience (22/11/2026, demande du directeur : « les données d'utilisation ») : GoatCounter, sans cookie, sans
// identifiant, sans script extérieur (un simple signal image vers teufy.goatcounter.com) : pages vues, provenance, taille d'écran,
// et clics sur « Billets ». Seulement sur teufyparty.com (jamais en test ni en local), jamais pour un robot.
(() => { try {
  if (location.hostname !== 'teufyparty.com' || navigator.webdriver) return;
  const envoi = (p, t, evenement) => {
    const u = new URL('https://teufy.goatcounter.com/count');
    u.searchParams.set('p', p); if (t) u.searchParams.set('t', t.slice(0, 120));
    if (evenement) u.searchParams.set('e', 'true');
    else { if (document.referrer && !document.referrer.startsWith(location.origin)) u.searchParams.set('r', document.referrer); u.searchParams.set('s', String(screen.width)); }
    u.searchParams.set('rnd', Math.random().toString(36).slice(2));
    new Image().src = u.href;
  };
  // Page préparée en avance par le navigateur (préchargement) : comptée seulement si elle est vraiment ouverte.
  const vue = () => envoi(location.pathname, document.title);
  if (document.prerendering) document.addEventListener('prerenderingchange', vue, { once: true }); else vue();
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest && ev.target.closest('a.bouton[target="_blank"]');
    if (a) envoi(`billets${location.pathname}`, (a.closest('[data-nom]') || {}).dataset?.nom || document.title, true);
  }, true);
} catch {} })();
