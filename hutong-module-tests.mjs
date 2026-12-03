import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const source = await readFile('dist/home/main.js','utf8');
for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*'([^']+)'/g)) {
  const imported = await import(pathToFileURL(resolve('dist/home',match[2])));
  for (const name of match[1].split(',').map(s=>s.trim().split(/\s+as\s+/)[0])) assert(name in imported, `${match[2]} must export ${name}`);
}
console.log('PASS: every named dependency of the student application resolves.');
