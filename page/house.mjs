// page/house.mjs — the house layer: the crystal. It loads after the vault's own scripts and changes nothing they do.
// Its faces are this build's parts, as the page lists them: cyan for each file whose tests run on every change, red
// for the one thing not saved yet (the gate's results).
import CRYSTAL from '../vendor/house/crystal.js';
import { reveal, light, bindScroll } from '../vendor/house/house.js';

const $ = (id) => document.getElementById(id);
const faces = [], labels = [];
for (const r of document.querySelectorAll('#built .srow')) { faces.push(r.classList.contains('gold') ? 'build' : true); labels.push(r.querySelector('b').textContent + ' · ' + [...r.querySelectorAll('.tag')].map((t) => t.textContent).join(' · ')); }
faces.push('wait'); labels.push('the gate’s results are not saved in this repository yet · kept in gold');
const crystal = CRYSTAL.mount($('crystal'), { energy: 0.9 });
if (crystal) {
  crystal.setFaces(Array.from({ length: CRYSTAL.FACES }, (_, i) => (faces[i % faces.length] === 'build' || faces[i % faces.length] === 'wait' ? 2 : faces[i % faces.length] ? 1 : 3)));
  crystal.onHover((i) => { $('facet').textContent = labels[i % labels.length]; });
  bindScroll(crystal, 0.9);
}
reveal(document);
light(document);
const after = $('vault-after'), dash = $('dashboard');
if (after && dash) new MutationObserver(() => { if (!dash.classList.contains('hidden')) after.open = true; }).observe(dash, { attributes: true, attributeFilter: ['class'] });
