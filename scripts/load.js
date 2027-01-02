// The page's own scoring code, for the scripts that run it outside a browser
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

// app.js is one block that ends by loading the data and drawing the page: keep the scoring, swap the loading
function load() {
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const cut = src.indexOf('\nlet D;\n'), tail = src.slice(cut);
  const a = tail.indexOf('T = D.types'), b = tail.indexOf('if (!byName.has(');
  if (cut < 0 || a < 0 || b < 0) throw new Error('app.js has changed shape: update load() in scripts/load.js');
  const data = fs.readFileSync(path.join(ROOT, 'data/pokerogue.json'), 'utf8');
  return new Function('localStorage', 'document', 'DATA', src.slice(0, cut) + '\nlet D = JSON.parse(DATA);\n' + tail.slice(a, b)
    + '\nreturn {S, DEF, D, mons, setMon, compute, barsDown, readSave};}')({getItem: () => null, setItem() {}}, {getElementById: () => ({})}, data);
}

const POOLS = ['fe', 'tough', 'one', 'all'], TERAS = ['', 'Fire', '', 'Water', 'Fairy', '', 'Ground'];
const NATS = ['', 'Modest', 'Adamant', 'Timid', 'Lonely'], CATS = ['auto', 'auto', 'phys', 'spec'], TARGETS = ['Eternatus', 'Garchomp', 'Blissey', 'Toxapex'];
// The i-th Pokémon's settings: the defaults, or (varied) ones that rotate through the options
function settings(m, i, varied) {
  if (!varied) return {ab: m.a.find(Boolean) || ''};
  const abs = m.a.filter(Boolean), at = (list, k) => list[Math.floor(i / k) % list.length];
  return {ab: abs[i % abs.length] || '', pas: i % 2 === 0, pool: POOLS[i % 4], target: at(TARGETS, 5), tera: TERAS[i % 7], nature: at(NATS, 3),
    cat: at(CATS, 2), lens: String(i % 4), multi: String(at([0, 1, 0, 2], 5)), crit: String(at([0, 0, 1, 2], 4)),
    defab: at(['reg', 'hid', 'off'], 7), defpas: i % 13 === 0, orb: at(['auto', 'none', 'brn', 'tox'], 6)};
}

// The moves of a result's best set
const bestSet = r => [...(r.combos[0] && r.combos[0].kept || r.base), ...(r.combos[0] ? r.combos[0].ids : [])];

module.exports = {ROOT, load, settings, bestSet};
