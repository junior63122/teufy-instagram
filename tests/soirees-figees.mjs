// Soirées vérifiées par les tests de données : les données du jour d'abord, puis la copie figée des soirées passées
// (tests/soirees-figees.json). Une soirée finie sort de l'agenda ; ses vérifications restent (14/12/2026).
import { readFileSync } from 'node:fs';
const F = JSON.parse(readFileSync(new URL('./soirees-figees.json', import.meta.url), 'utf8'));
const cle = (e) => `${e.name}|${e.start}|${e.url || ''}`;
const unir = (vivant, fige) => { const vu = new Set(vivant.map(cle)); return [...vivant, ...fige.filter((e) => !vu.has(cle(e)) && !vivant.some((v) => v.name === e.name && v.start === e.start))]; };
export const avecWebFige = (vivant) => unir(vivant, F.web);
export const avecBilletteriesFigees = (vivant) => unir(vivant, F.billetteries);
