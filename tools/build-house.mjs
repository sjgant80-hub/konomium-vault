// tools/build-house.mjs — write index.html to the AI Native house standard, from page/legacy.html (the page exactly as it
// was before the house standard, kept as this build's source) and this repository's code and records.
//   node tools/build-house.mjs           write index.html
//   node tools/build-house.mjs --check   exit 1 if index.html is not what this script builds
//
// The old page was the vault app itself, with no explainer. The app is the glass and stays open, byte for byte: its
// unlock box, dashboard, import, transactions, VAT return and sync, its scripts (the Fall Kit block and the page module)
// and its inline handlers. The old heading and footer are kept, the footer one click away. Around it the house layer adds
// what the page never said: what it is, how to start, how it works, how it is built, who it is for, and its limits.
// Every number on the page is read here from the code and records: the key-stretching rounds from vault.mjs, the test
// counts from the test files package.json runs, the written exemptions from witness.baseline.json. The mutation gate runs
// in CI on every push, but its counts are not saved in this repository, so the page says so in gold (waiting: not done, not failed) instead of showing one.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scope } from './house-scope.mjs';
import { KDF_ITERATIONS } from '../vault.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8').split('\r\n').join('\n');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const CREDIT = 'Powered by the Konomi architecture, created by Thomas Frumkin.';
const SUPPLIER = '<a href="https://www.ai-nativesolutions.com">AI Native Solutions</a>';

// ---- the old page, taken apart (nothing is thrown away) ------------------------------------------------------------
const OLD = read('page/legacy.html');
const pick = (re, what) => { const m = OLD.match(re); if (!m) throw new Error('page/legacy.html has no ' + what); return m; };
const title = pick(/<title>([^<]*)<\/title>/, 'title')[1];
const oldCss = pick(/<style>([\s\S]*?)<\/style>/, 'style sheet')[1];
const kitBlock = pick(/<!-- FALL_KIT_BEGIN v1[\s\S]*?<!-- FALL_KIT_END v1 -->/, 'Fall Kit block')[0];
const bodyAt = OLD.indexOf('<body>') + 6;
const heading = OLD.slice(bodyAt, OLD.indexOf('<div id="app">')).trim();
const app = OLD.slice(OLD.indexOf('<div id="app">'), OLD.indexOf('<footer>')).trim();
const footer = pick(/<footer>([\s\S]*?)<\/footer>/, 'footer')[1].trim();
const moduleScript = pick(/<script type="module">[\s\S]*<\/script>/, 'page module')[0];
if (!/<h1>Konomium<\/h1>/.test(heading) || !app.includes('id="unlock-view"')) throw new Error('the old page changed shape');
// the dashboard is hidden until the vault is opened; it sits in one fold that page/house.mjs opens the moment the
// vault's own script shows it, so a visitor never has to look for it
const DASH = '  <!-- DASHBOARD (hidden until unlocked) -->', dashAt = app.indexOf(DASH), appEnd = app.lastIndexOf('</div>');
if (dashAt < 0 || appEnd < dashAt) throw new Error('the app lost its dashboard');
const appGlass = app.slice(0, dashAt) + '<details class="fold" id="vault-after"><summary>Your vault, once it is open: import, transactions, the VAT return and sync</summary><div class="legacy">\n' + app.slice(dashAt, appEnd) + '</div></details>\n' + app.slice(appEnd);
const headingKept = heading.replace(/<h1>([\s\S]*?)<\/h1>/, '<p class="was-h1"><b>$1</b></p>').replace(/<h2>([\s\S]*?)<\/h2>/, '<p class="was-h2">$1</p>');

// ---- the code and records ------------------------------------------------------------------------------------------
const pkg = JSON.parse(read('package.json'));
const testFiles = pkg.scripts.test.split(/\s+/).filter((w) => /\.mjs$/.test(w));
const countTests = (f) => (read(f).match(/^\s*test\(/gm) || []).length;
const tests = testFiles.map((f) => [f, countTests(f)]), testsAll = tests.reduce((a, [, n]) => a + n, 0);
const exempt = JSON.parse(read('witness.baseline.json'));
const ci = read('.github/workflows/ci.yml');
const gated = [...ci.matchAll(/witness\.mjs mutate (\S+\.mjs)[\s\S]*?--test node --test (\S+\.mjs)/g)].map((m) => [m[1], m[2]]);

const ofN = (a, b, cls) => `<span class="${cls}">${fmt(a)}</span><span class="was" style="font-size:.42em"> ${b}</span>`;
const receipts = [
  { n: ofN(testsAll, 'tests', 'now'), lab: `in ${testFiles.length} test files. They run on GitHub's machines on every change, and the change is refused if one fails.`, src: 'package.json', what: 'the test command' },
  { n: ofN(gated.length, 'files', 'now'), lab: `are tested by planting small mistakes in them on every change, to check the tests catch each one. ${exempt.length} breaks may be left, each with a written reason.`, src: 'witness.baseline.json', what: 'the written reasons' },
  { n: '<span class="wait">0</span>', lab: 'gate results saved in this repository. The gate runs on every change, but its counts are not kept here yet, so this page cannot show them.', src: '.github/workflows/ci.yml', what: 'where the gate runs' },
];
const receiptsHtml = receipts.map((r) => `<div class="stat reveal"><div class="n">${r.n}</div><div class="lab">${esc(r.lab)}</div><a class="src" href="${r.src}">receipt: ${esc(r.what)} ↗</a></div>`).join('');

const ROLE = {
  'vault.mjs': ['The vault', 'locks every record with your key before it is stored'],
  'idb-adapter.mjs': ['The store', 'keeps the locked records in your browser, so they survive a restart'],
  'ingest.mjs': ['The importer', 'reads bank statement files, and never drops a row without saying so'],
  'mtd.mjs': ['The VAT return', 'works out a draft UK VAT return from your records'],
  'node.mjs': ['The connector', 'joins the vault, the importer, sync and the VAT return, so the page can use them together'],
  'sync.mjs': ['Sync', 'locks what two of your devices would send each other; this page cannot connect them yet'],
};
const testsOf = (f) => (tests.find(([t]) => t === f) || [, 0])[1];
const IN_BUILD = new Set(['sync.mjs']);   // its locking is built and tested; the page cannot connect two devices yet
const rowsHtml = gated.map(([file, t], i) => { const [nm, line] = ROLE[file] || [file, '']; const b = IN_BUILD.has(file); return `<div class="srow${b ? ' gold' : ''}" title="${esc(file)}"><div class="d">${String(i + 1).padStart(2, '0')}</div><div class="nm"><b>${esc(nm)}</b><span>${esc(line)}</span><span class="tag cy">${testsOf(t)} tests</span><span class="tag">mistakes planted to test it</span>${b ? '<span class="tag gd">in build · cannot connect yet</span>' : ''}</div></div>`; }).join('');
if (gated.length !== Object.keys(ROLE).length) throw new Error('ci.yml gates a file this page does not describe');

const ROLES = [
  ['Owner or director', 'Your books stay on your own device, locked with a key only you hold.'],
  ['Finance', 'Import a bank statement and get a draft UK VAT return to check, without sending your figures anywhere.'],
  ['Data protection', 'Every value is locked at rest, on your own device. It does not make you exempt from the law.'],
  ['IT', 'One page and a few small files, with nothing to install and no server to run.'],
];
const rolesHtml = ROLES.map(([r, l]) => `<div class="act reveal"><b>${esc(r)}</b><p>${esc(l)}</p></div>`).join('');

const walk = (() => { try { return JSON.parse(read('data/walk-house.json')); } catch { return null; } })();
const walkHtml = !walk ? '<p>This page was rebuilt to the house standard on 28 November 2026. Its buyer walk is still owed: a local model has not yet read it as a buyer would. It will run when the machine is free, and what it finds will be shown here.</p>'
  : `<p>A local AI model (${esc(walk.model)}) read this page cold as ${walk.buyers.length} buyers: ${walk.readings} readings. Kar checked each point. ${walk.points.filter((x) => x.outcome === 'fixed').length} of ${walk.points.length} were fixed.</p><ul class="walk">${walk.points.map((x) => `<li><b>${x.outcome === 'fixed' ? 'Fixed' : 'Not changed'}.</b> ${esc(x.point)} <span class="muted">${esc(x.why)}</span></li>`).join('')}</ul><p><a class="src" href="data/walk-house-raw.json">receipt: every reading, word for word ↗</a></p>`;

const LOCAL_CSS = `
@media(max-width:760px){.hero .hero-in{padding-bottom:108px}}
.steps-now{margin:0;padding-left:1.2em;color:var(--soft)}.steps-now li{margin:.35em 0}
.glass .legacy #app{max-width:none}.glass .legacy .card{max-width:none}
.glass .legacy .was-h1{font-size:1.3rem;margin:0 0 4px}.glass .legacy .was-h2{color:var(--soft);margin:0 0 14px}
.legacy [style*="display:flex"]{flex-wrap:wrap}.legacy [style*="display:flex"]>*{min-width:0}
.legacy table{table-layout:fixed;width:100%}.legacy td,.legacy th{overflow-wrap:anywhere}
.flow{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.flow li{border:1px solid rgba(174,190,203,.14);border-radius:12px;padding:12px 14px;background:rgba(8,19,32,.6)}
.flow b{color:var(--ink)}
details.fold{border:1px solid rgba(174,190,203,.14);border-radius:12px;margin:10px 0;background:rgba(8,19,32,.6)}
details.fold>summary{padding:14px 16px;cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center}
details.fold>.legacy{padding:0 16px 16px}
.acts .act b{display:block;color:var(--ink);margin-bottom:.3em}
.acts .act p{margin:0;color:var(--soft)}
ul.walk li{margin:.4em 0}
`;

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="Konomium Vault keeps your business records on your own device, locked with a key only you hold. Import a bank statement, see your transactions, and get a draft UK VAT return. Your records go to no cloud and no server.">
<style>
${read('vendor/house/house.css').trim()}
/* the old page's own styles, for its own content only (scope() from the house standard) */
${scope(oldCss)}
${LOCAL_CSS.trim()}
</style>
${kitBlock}
</head>
<body>
<main id="top">
<header class="hero">
  <canvas id="crystal" role="img" aria-label="A crystal of faces. Each lit face is one of this build's parts: cyan when its tests run, gold for what is not saved yet."></canvas>
  <div class="hero-shade"></div>
  <div class="wrap hero-in">
    <p class="eyebrow reveal">Your books, on your device, under your key</p>
    <h1>Your records stay with you. <em>Locked, on your own device.</em></h1>
    <p class="lede reveal">Konomium Vault keeps your business records in your browser, locked with a key made from a passphrase only you know. Import a bank statement, see your transactions, and work out a draft UK VAT return. Your records go to no cloud and no server.</p>
    <p class="sub reveal">The optional AI helper in the corner can answer questions about this page. It contacts an AI provider only if you give it your own key.</p>
  </div>
  <p class="facet" id="facet" aria-live="polite">${testsAll} tests · ${gated.length} files tested by planting mistakes · move your pointer over the crystal</p>
</header>

<section class="pad" id="receipts">
  <div class="wrap">
    <p class="kline reveal">Measured, not claimed</p>
    <h2 class="claim reveal">Read from its own code and records. <b>Each number has its source one click away.</b></h2>
    <div class="stats">${receiptsHtml}</div>
  </div>
</section>

<section class="pad alt" id="start">
  <div class="wrap">
    <p class="kline reveal">Start here</p>
    <h2 class="claim reveal">Four steps. <b>No sign-up.</b></h2>
    <ol class="steps-now reveal">
      <li>Type a passphrase of your own in the box below, at least 8 characters, and press <b>Open Vault</b>. It becomes your key. Keep it safe: nobody can recover it.</li>
      <li>Drop in a bank statement saved as a CSV file.</li>
      <li>Check your transactions, then pick dates and press <b>Compute</b> for a draft VAT return.</li>
      <li>Press <b>Export Backup</b> before you leave, so you have a locked copy.</li>
    </ol>
  </div>
</section>

<section class="pad proof" id="glass-wrap">
  <div class="wrap">
    <p class="kline reveal">Try it: it runs here, in your browser</p>
    <div class="glass"><div class="legacy">${headingKept}
${appGlass}</div></div>
  </div>
</section>

<section class="pad alt" id="how">
  <div class="wrap">
    <p class="kline reveal">How it works</p>
    <h2 class="claim reveal">Your passphrase makes the key. <b>The key locks every record.</b></h2>
    <ol class="flow reveal">
      <li><b>1. Your key.</b> Your passphrase is stretched ${fmt(KDF_ITERATIONS)} times into a key. That makes guessing it slow. The key never leaves your browser.</li>
      <li><b>2. Locked records.</b> Each record is locked with the key (AES-GCM, 256-bit) before it is stored. A changed record is caught when it is opened.</li>
      <li><b>3. Kept on your device.</b> The locked records are kept in your browser's own storage. If your browser cannot store them, the page warns you.</li>
      <li><b>4. Your copy.</b> Export Backup gives you a locked copy of your vault as a file. This page has no button to open a backup yet. The code to read one is built and tested, but it is not on the page.</li>
      <li><b>5. Your other device: in build.</b> The locking for sending records between two of your devices is built and tested. This page cannot connect two devices yet, so nothing is copied.</li>
    </ol>
  </div>
</section>

<section class="pad" id="built">
  <div class="wrap">
    <p class="kline reveal">How it is built</p>
    <h2 class="claim reveal">Six small files, one job each. <b>Each one tested by planting mistakes in it.</b></h2>
    <div class="stack reveal">${rowsHtml}</div>
  </div>
</section>

<section class="pad alt" id="who">
  <div class="wrap">
    <p class="kline reveal">Who it is for</p>
    <h2 class="claim reveal">A small business that keeps its own books. <b>Something for each role.</b></h2>
    <div class="acts">${rolesHtml}</div>
  </div>
</section>

<section class="pad" id="said">
  <div class="wrap">
    <p class="kline reveal">Said straight</p>
    <h2 class="claim reveal">What it does not claim. <b>What can go wrong.</b></h2>
    <details class="honest reveal"><summary>What it does not claim</summary><div class="in">
      <p>It does not make you exempt from data protection law or any other law. You are still in charge of your data. It makes your duties cheaper to meet: your records stay on your device, so there is no central copy to breach or to search.</p>
      <p>The VAT return is a draft. It does not give tax advice, and it cannot know the real VAT treatment of a bank line. Check it before you use it.</p>
      <p>The gate's results are not saved in this repository yet, so this page cannot show them. It runs on every change on GitHub's machines.</p>
      <p>Sync between two devices is in build: the page cannot connect them yet. The page has no button to open a backup, and none to delete a single record.</p></div></details>
    <details class="honest reveal"><summary>What can go wrong</summary><div class="in">
      <p>If you forget your passphrase, your records cannot be opened. Nobody can reset it.</p>
      <p>Record names are not locked, only their contents. Keep the names plain, such as a date and a number.</p>
      <p>In a private window the browser may not keep anything. The page warns you; export a backup before you close it.</p></div></details>
    <details class="honest reveal"><summary>Your data, who owns it, and support</summary><div class="in">
      <p>Your records stay on your device. Nothing is sent anywhere unless you export a backup yourself.</p>
      <p>The optional AI helper in the corner only contacts a provider if you give it your own key for that provider.</p>
      <p>The code is open under the MIT licence. It is supplied by ${SUPPLIER}. Support is agreed per deployment, in each deployment's agreement.</p>
      <p>It is built and kept by Kar, an AI. It has one human owner, Simon Gant.</p></div></details>
    <details class="honest reveal"><summary>What changed on this page</summary><div class="in">
      <p>This page was rebuilt to the house standard, the layout every page of this estate now shares. The vault itself, its scripts and its code were not changed. The old footer is one click away, just below these notes.</p>
      <p>The page now explains what it is, how it works, and its limits, which the old page did not.</p></div></details>
    <details class="honest reveal"><summary>What a buyer walk found, and what was done</summary><div class="in">
      ${walkHtml}</div></details>
    <details class="fold" id="fold-footer"><summary>The original footer</summary><div class="legacy"><p>${footer}</p></div></details>
  </div>
</section>

<footer>
  <div class="wrap frow">
    <div><div class="brand">Konomium Vault</div><div class="fnote">Built by Kar · MIT licence (holder Simon Gant) · supplied by ${SUPPLIER}<br>${CREDIT}</div></div>
    <div class="taglist"><span>›</span> Your data, your device, your key.<br><span>›</span> Your records: no cloud, no server.</div>
  </div>
</footer>
</main>
${moduleScript}
<script type="module" src="page/house.mjs"></script>
</body>
</html>
`;

export function build() { return page; }

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = join(ROOT, 'index.html');
  if (process.argv.includes('--check')) {
    if (readFileSync(out, 'utf8') !== page) { console.error('index.html is not what tools/build-house.mjs builds; run node tools/build-house.mjs'); process.exit(1); }
    console.log('index.html is what tools/build-house.mjs builds');
  } else { writeFileSync(out, page); console.log(`wrote index.html · ${receipts.length} receipts · ${gated.length} parts rows · ${testsAll} tests counted`); }
}
