// Contrôle du 17/12/2026 (Édition Tekno annulée : affiche de « Technoël 2026 » en 403 sur le CDN d'Instagram, lien expiré,
// carrousel tombé à 2 affiches pour 3 exigées) : quand le lien d'une affiche Instagram a expiré et qu'aucune copie n'existe,
// on relit LE MÊME post (même code /p/…) sur le compte vérifié du lieu par l'API officielle, et on reprend son image du jour.
// Jamais une autre publication du compte, jamais une vidéo (couverture de reel), rien si le post n'est plus visible.
export const codePost = (u) => (String(u || '').match(/instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:p|reels?|tv)\/([A-Za-z0-9_-]+)/i) || [])[1] || '';

export async function lienExpire(url, { fetchImpl = fetch } = {}) {
  if (!/cdninstagram|fbcdn/i.test(String(url || ''))) return false;
  const r = await fetchImpl(url, { signal: AbortSignal.timeout(15000) }).catch(() => null);
  return !r?.ok;
}

export async function imageFraiche(e = {}, { ig, businessDiscovery, fetchImpl = fetch } = {}) {
  if (!ig || !businessDiscovery || !(await lienExpire(e.image, { fetchImpl }))) return '';
  const code = codePost(e.url) || codePost(e.lien_verifie);
  if (!code) return '';
  for (const h of (e.instagram || []).slice(0, 2)) {
    const b = await businessDiscovery(String(h).replace(/^@/, ''), ig).catch(() => null);
    const m = (b?.media?.data || []).find((x) => codePost(x.permalink) === code);
    if (m) return m.media_type === 'VIDEO' ? '' : String(m.media_url || '');
  }
  return '';
}
