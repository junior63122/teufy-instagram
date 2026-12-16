// Page introuvable dans la langue de l'adresse visitée (/en/…, /ar/…) : 23/11/2026, testeur navigation (toujours en français).
(() => {
  const l = (location.pathname.match(/\/(en|it|es|zh|ar)\//) || [])[1];
  if (!l) return;
  document.querySelectorAll('.l404').forEach((d) => { d.hidden = d.lang !== l; if (d.lang === l && d.dataset.titre) document.title = d.dataset.titre; }); // 09/12/2026 : titre de l'onglet traduit
  document.documentElement.lang = l; if (l === 'ar') document.documentElement.dir = 'rtl';
  // Contrôle terrain du 16/12/2026 : le logo renvoie vers l'accueil de la langue, pas vers l'accueil français.
  const logo = document.querySelector('.page-404 > a'); if (logo) logo.href = new URL(`${l}/`, logo.href).href;
})();
