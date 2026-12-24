import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';

const app = fileURLToPath(new URL('../app/', import.meta.url));

test('離線清單和 app/ 裡的檔案一致', () => {
  const sw = readFileSync(`${app}sw.js`, 'utf8');
  const listed = [...sw.match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const files = readdirSync(app, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.startsWith('.') && f.name !== 'sw.js')
    .map((f) => relative(app, `${f.parentPath}/${f.name}`));
  assert.deepEqual(listed.sort(), ['./', ...files].sort());
});
