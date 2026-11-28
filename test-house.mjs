// test-house.mjs — the page holds to the AI Native house standard and cannot drift back: the seven-rule ship gate and
// the reading check (vendored byte for byte from house-standard a249bef); index.html is exactly what
// tools/build-house.mjs builds from page/legacy.html and the code; the vault app, its scripts and every id it uses are
// kept byte for byte; the one red receipt stays until the gate's results are saved; the credit and supplier are on it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import STANDARD from './vendor/house/standard.mjs';
import { check as plain } from './vendor/house/plain.mjs';
import { build } from './tools/build-house.mjs';

const read = (p) => readFileSync(new URL(`./${p}`, import.meta.url), 'utf8').split('\r\n').join('\n');
const html = read('index.html'), legacy = read('page/legacy.html');
const flat = (h) => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

test('house: the page passes all seven house-standard rules and the reading check', () => {
  const r = STANDARD.check(html), p = plain(html);
  assert.equal(r.pass, true, r.rules.filter((x) => !x.pass).map((x) => `${x.id} ${x.name}: ${x.why}`).join('\n'));
  assert.equal(p.pass, true, p.rules.filter((x) => !x.pass).map((x) => `${x.id} ${x.name}: ${x.why}`).join('\n'));
});
test('house: index.html is exactly what tools/build-house.mjs builds', () => { assert.equal(html, build()); });
test('house: the vault app, its scripts and every id are kept, and no word of the old page is lost', () => {
  const ids = [...legacy.matchAll(/\sid="([\w-]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length > 20, 'the old page has its ids');
  for (const id of ids) assert.ok(html.includes(` id="${id}"`), id);
  for (const m of legacy.matchAll(/onclick="([^"]+)"/g)) assert.ok(html.includes(`onclick="${m[1]}"`), m[1]);
  assert.ok(html.includes(legacy.match(/<!-- FALL_KIT_BEGIN v1[\s\S]*?<!-- FALL_KIT_END v1 -->/)[0]), 'the Fall Kit block');
  assert.ok(html.includes(legacy.match(/<script type="module">[\s\S]*<\/script>/)[0]), 'the page module');
  const have = flat(html), lost = [...new Set(flat(legacy.slice(legacy.indexOf('<body'))).split(' ').filter((w) => w.length > 3 && !have.includes(w)))];
  assert.deepEqual(lost, []);
});
test('house: the gate results are shown as not saved, in gold (waiting), until they are saved', () => {
  let open = html.slice(html.indexOf('<body')); for (;;) { const t = open.replace(/<details\b(?:(?!<details\b)[\s\S])*?<\/details>/g, ' '); if (t === open) break; open = t; }
  assert.match(open, /<span class="wait">0<\/span><\/div><div class="lab">gate results saved in this repository/);
});
test('house: the credit line, the supplier and the name Kar are on the page', () => {
  const t = flat(html);
  for (const s of ['Powered by the Konomi architecture, created by Thomas Frumkin.', 'AI Native Solutions', 'Built by Kar', 'Support is agreed per deployment']) assert.ok(t.includes(s), s);
});
test('house: the page claims only what its own controls do (sync, backup, delete)', () => {
  const t = flat(html);
  // the page has no transport (Join Sync ends "WebRTC transport would connect here in production"), no control to open a
  // backup (the only file input takes .csv), and no control to delete a record
  assert.match(legacy, /WebRTC transport would connect here in production/);
  for (const claim of [/Sync links two of your devices/, /copies your vault to another device/, /Open it on another machine/, /delete a record yourself/]) assert.doesNotMatch(t, claim);
  assert.ok(t.includes('This page cannot connect two devices yet'));
  assert.ok(t.includes('This page has no button to open a backup yet'));
  assert.match(html, /<div class="srow gold" title="sync\.mjs">[\s\S]*?<span class="tag gd">in build/);
  assert.ok(t.includes('contacts an AI provider only if you give it your own key'));
});
