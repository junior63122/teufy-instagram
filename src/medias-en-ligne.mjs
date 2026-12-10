// Médias envoyés à Instagram (10/12/2026) : le carrousel Nouvel An du 09/12 est parti avec deux slides du carrousel du 02/12
// (Wado, Xmas Party by Nightcore), restées en cache sous le même nom de fichier. Désormais chaque adresse porte l'empreinte du
// fichier (?v=) et n'est jugée en ligne que si elle sert exactement le fichier préparé.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

// Empreinte du fichier local, ajoutée à l'adresse (?v=) : jamais deux contenus différents sous la même adresse.
export function empreinteFichier(f) { return existsSync(f) ? createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 12) : ''; }
export const LOCAUX = new Map(); // adresse envoyée à Instagram -> fichier local attendu
export function adresseVersionnee(u, local) { const v = empreinteFichier(local); const a = v ? `${u}?v=${v}` : u; if (v) LOCAUX.set(a, local); return a; }

// En ligne = l'adresse répond ET sert exactement le fichier préparé (octet par octet). Une ancienne version encore en cache
// n'est jamais prise pour la nouvelle : on attend, puis on passe à l'adresse de secours.
export async function servieIdentique(u, local, f = fetch) {
  try {
    const r = await f(u, { cache: 'no-store' });
    if (!r.ok) return false;
    if (!local || !existsSync(local)) return true;
    const recu = createHash('sha1').update(Buffer.from(await r.arrayBuffer())).digest('hex');
    return recu === createHash('sha1').update(readFileSync(local)).digest('hex');
  } catch { return false; }
}

