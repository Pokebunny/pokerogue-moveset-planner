// Scores every Pokémon with the page's own scoring code and saves the results, or compares them with an earlier
// save, so a change to the scoring shows exactly what it moved.
//   node scripts/scores.js save before.json
//   node scripts/scores.js compare before.json
// Each Pokémon is scored on the default settings, and once more on settings that rotate through the options.
const fs = require('fs'), os = require('os'), path = require('path');
const {Worker, isMainThread, parentPort} = require('worker_threads');
const ROOT = path.join(__dirname, '..');

// app.js is one block that ends by loading the data and drawing the page: keep the scoring, swap the loading
function load() {
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const cut = src.indexOf('\nlet D;\n'), tail = src.slice(cut);
  const a = tail.indexOf('T = D.types'), b = tail.indexOf('if (!byName.has(');
  if (cut < 0 || a < 0 || b < 0) throw new Error('app.js has changed shape: update load() in scripts/scores.js');
  const data = fs.readFileSync(path.join(ROOT, 'data/pokerogue.json'), 'utf8');
  return new Function('localStorage', 'document', 'DATA', src.slice(0, cut) + '\nlet D = JSON.parse(DATA);\n' + tail.slice(a, b)
    + '\nreturn {S, DEF, mons, setMon, compute};}')({getItem: () => null, setItem() {}}, {getElementById: () => ({})}, data);
}

const POOLS = ['fe', 'tough', 'one', 'combo', 'all'], TERAS = ['', 'Fire', '', 'Water', 'Fairy', '', 'Ground'];
const NATS = ['', 'Modest', 'Adamant', 'Timid', 'Lonely'], CATS = ['auto', 'auto', 'phys', 'spec'], TARGETS = ['Eternatus', 'Garchomp', 'Blissey', 'Toxapex'];
function settings(m, i, varied) {
  if (!varied) return {ab: m.a.find(Boolean) || ''};
  const abs = m.a.filter(Boolean), at = (list, k) => list[Math.floor(i / k) % list.length];
  return {ab: abs[i % abs.length] || '', pas: i % 2 === 0, pool: POOLS[i % 5], target: at(TARGETS, 5), tera: TERAS[i % 7], nature: at(NATS, 3),
    cat: at(CATS, 2), lens: String(i % 4), crit: String(at([0, 0, 1, 2], 4)), draw: i % 11 === 0 ? 'off' : 'on',
    defab: at(['reg', 'hid', 'off'], 7), defpas: i % 13 === 0, orb: at(['auto', 'none', 'brn', 'tox'], 6), mode: i % 17 === 0 ? 'any' : 'learn', sig: 'on'};
}

if (!isMainThread) {
  const {S, DEF, mons, setMon, compute} = load(), rnd = x => Number.isFinite(x) ? +x.toFixed(9) : String(x);
  parentPort.on('message', ([i, varied]) => {
    const m = mons[i];
    Object.assign(S, structuredClone(DEF), {mon: ''});
    setMon(m.n);
    Object.assign(S, settings(m, i, varied));
    const r = compute();
    parentPort.postMessage([`${m.n}${varied ? ' (varied)' : ''}`, {score: rnd(r.abs), set: [...(r.combos[0] && r.combos[0].kept || r.base), ...(r.combos[0] ? r.combos[0].ids : [])].map(x => x.name),
      moves: Object.fromEntries(r.singles.map(s => [s.c.name, rnd(s.g)]))}]);
  });
} else {
  const [mode, file] = process.argv.slice(2);
  if (!['save', 'compare'].includes(mode) || !file) { console.error('Usage: node scripts/scores.js save|compare <file>'); process.exit(2); }
  const n = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pokerogue.json'), 'utf8')).mons.length;
  const jobs = [...Array(n).keys()].flatMap(i => [[i, false], [i, true]]), out = {};
  let next = 0, done = 0;
  const finish = () => {
    if (mode === 'save') { fs.writeFileSync(file, JSON.stringify(out)); console.log(`Saved ${jobs.length} results to ${file}`); process.exit(0); }
    const old = JSON.parse(fs.readFileSync(file, 'utf8')), names = [...new Set([...Object.keys(old), ...Object.keys(out)])].sort();
    const pct = d => (d < 0 ? '−' : '+') + Math.abs((2 ** d - 1) * 100).toFixed(2) + '%';
    let same = 0, moved = 0, sets = 0;
    for (const k of names) {
      const a = old[k], b = out[k];
      if (JSON.stringify(a) === JSON.stringify(b)) { same++; continue; }
      if (!a || !b) { console.log(`${k}: only in the ${a ? 'old' : 'new'} results`); continue; }
      if ([...a.set].sort().join() !== [...b.set].sort().join()) { sets++; console.log(`${k}: ${a.set.join(', ')} → ${b.set.join(', ')} (${pct(b.score - a.score)})`); }
      else { moved++; const mv = Object.keys({...a.moves, ...b.moves}).filter(x => a.moves[x] !== b.moves[x]); console.log(`${k}: same set, ${pct(b.score - a.score)}${mv.length ? `; ${mv.length} move scores changed (${mv.slice(0, 3).join(', ')})` : ''}`); }
    }
    console.log(`${same} of ${names.length} identical, ${sets} with a different best set, ${moved} with only scores changed`);
    process.exit(same === names.length ? 0 : 1);
  };
  for (let w = Math.max(1, os.cpus().length - 2); w > 0; w--) {
    const worker = new Worker(__filename);
    const give = () => { if (next < jobs.length) worker.postMessage(jobs[next++]); };
    worker.on('message', ([k, v]) => { out[k] = v; if (++done === jobs.length) finish(); else give(); });
    worker.on('error', e => { console.error(e); process.exit(1); });
    give();
  }
}
