// Veille hebdomadaire du 21/12/2026 : revue des workflows, règle « aucune entrée collée dans une commande ».
// Le robot Instagram collait `${{ inputs.quoi }}` (texte choisi au lancement) directement dans un script shell.
// Une entrée texte doit passer par `env:` puis être lue comme variable ; seules les cases à cocher (booléens,
// valeur true ou false imposée par GitHub) peuvent rester dans la commande.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const DOSSIER = path.resolve(import.meta.dirname, '..', '.github', 'workflows');

// Entrées de type boolean déclarées dans un workflow (workflow_dispatch / workflow_call).
export function entreesBooleennes(texte) {
  const res = new Set();
  const lignes = texte.split('\n');
  for (let i = 0; i < lignes.length; i++) {
    const m = lignes[i].match(/^(\s+)([A-Za-z_][\w-]*):\s*$/);
    if (!m) continue;
    const ind = m[1].length;
    for (let j = i + 1; j < lignes.length; j++) {
      const l = lignes[j];
      if (!l.trim()) continue;
      const indJ = l.match(/^(\s*)/)[1].length;
      if (indJ <= ind) break;
      if (/^\s+type:\s*boolean\s*$/.test(l) && indJ === ind + 2) { res.add(m[2]); break; }
    }
  }
  return res;
}

// Lignes des blocs `run:` (bloc multiligne ou ligne simple).
export function lignesRun(texte) {
  const out = [];
  const lignes = texte.split('\n');
  for (let i = 0; i < lignes.length; i++) {
    const m = lignes[i].match(/^(\s*)(?:-\s+)?run:\s*(.*)$/);
    if (!m) continue;
    const ind = m[1].length;
    if (m[2] && !/^[|>][-+]?\s*(#.*)?$/.test(m[2])) { out.push({ n: i + 1, l: m[2] }); continue; }
    for (let j = i + 1; j < lignes.length; j++) {
      const l = lignes[j];
      if (l.trim() && l.match(/^(\s*)/)[1].length <= ind) break;
      out.push({ n: j + 1, l });
    }
  }
  return out;
}

const DANGEREUX = /github\.event\.(inputs|issue|comment|pull_request|review|review_comment|head_commit|commits|discussion|pages)\b|github\.head_ref|github\.event\.workflow_run\.(head_branch|display_title|head_commit)/;

export function entreesColleesDansRun(texte) {
  const bool = entreesBooleennes(texte);
  const fautes = [];
  for (const { n, l } of lignesRun(texte)) {
    for (const [, expr] of l.matchAll(/\$\{\{([^}]*)\}\}/g)) {
      if (DANGEREUX.test(expr)) { fautes.push(`${n}: ${expr.trim()}`); continue; }
      // Une comparaison (startsWith, endsWith, contains, ==, !=) ne rend que true ou false : sans danger.
      const reste = expr
        .replace(/\b(startsWith|endsWith|contains)\(\s*inputs\.[\w-]+\s*,\s*'[^']*'\s*\)/g, 'true')
        .replace(/\binputs\.[\w-]+\s*[!=]=\s*'[^']*'|'[^']*'\s*[!=]=\s*inputs\.[\w-]+/g, 'true');
      for (const [, nom] of reste.matchAll(/\binputs\.([A-Za-z_][\w-]*)/g)) {
        if (!bool.has(nom)) fautes.push(`${n}: ${expr.trim()}`);
      }
    }
  }
  return fautes;
}

test('workflows : aucune entrée texte collée dans une commande (seulement via env:)', () => {
  const fichiers = readdirSync(DOSSIER).filter(f => /\.ya?ml$/.test(f));
  assert.ok(fichiers.length >= 5, 'workflows introuvables');
  const fautes = [];
  for (const f of fichiers) for (const x of entreesColleesDansRun(readFileSync(path.join(DOSSIER, f), 'utf8'))) fautes.push(`${f}:${x}`);
  assert.deepEqual(fautes, []);
});

test('le contrôle détecte bien une entrée collée (anomalie injectée)', () => {
  const faux = [
    'on:', '  workflow_dispatch:', '    inputs:', '      quoi:', '        type: choice', '      publier:', '        type: boolean',
    'jobs:', '  a:', '    steps:', '      - name: x', '        run: |', '          Q="${{ inputs.quoi }}"',
    '          [ "${{ inputs.publier }}" = "true" ]', "          ${{ startsWith(inputs.quoi, 'site') }} && echo ok",
    '      - run: echo ${{ github.event.issue.title }}',
  ].join('\n');
  const f = entreesColleesDansRun(faux);
  assert.equal(f.length, 2);
  assert.match(f[0], /inputs\.quoi/);
  assert.match(f[1], /issue\.title/);
  const bon = faux.replace('Q="${{ inputs.quoi }}"', 'Q="$QUOI_ENTREE"').replace('echo ${{ github.event.issue.title }}', 'echo "$TITRE"');
  assert.deepEqual(entreesColleesDansRun(bon), []);
});
