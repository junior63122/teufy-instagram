// 30/11/2026 (audit SEO) : les rapports internes (audits/*.md : noms des secrets, fragilités) étaient servis en public
// sur teufyparty.com. La mise en ligne écarte maintenant audits/ et tous les fichiers .md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('mise en ligne : audits/ et les .md ne sont jamais publiés', () => {
  const wf = readFileSync(new URL('../.github/workflows/teufy-pages.yml', import.meta.url), 'utf8');
  const rsync = wf.slice(wf.indexOf('rsync -a --delete'), wf.indexOf('../_site/'));
  for (const motif of ["--exclude='audits/'", "--exclude='*.md'", "--exclude='contenus/'", "--exclude='src/'", "--exclude='outils/'"]) assert.ok(rsync.includes(motif), `${motif} manquant`);
});
