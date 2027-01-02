// Sanity checks: things that must hold whatever the scoring is tuned to. Exits with 1 if any fails.
//   node scripts/check.js          everything (about a minute)
//   node scripts/check.js data     one part: data, bars, save, options, better or page
// The page check needs Chrome or Edge; set CHROME to its path if it isn't found.
const fs = require('fs'), crypto = require('crypto'), os = require('os'), path = require('path'), http = require('http');
const {spawn} = require('child_process');
const {Worker, isMainThread, parentPort} = require('worker_threads');
const {ROOT, load, settings, bestSet} = require('./load');

// ---- The data: what a PokeRogue update could break ----
function checkData({D, mons}) {
  const bad = [], need = (ok, msg) => { if (!ok) bad.push(msg); };
  // Just under what there was in January 2027. PokeRogue only adds to these
  for (const [what, n, least] of [['Pokémon', mons.length, 1300], ['fully evolved Pokémon', mons.filter(m => m.fe).length, 800], ['moves', D.moves.length, 600],
    ['TM rarities', Object.keys(D.tmTier).length, 230], ['types', D.types.length, 18]]) need(n >= least, `only ${n} ${what}, expected at least ${least}`);
  need(D.types.every(t => D.chart[t] && D.types.every(u => [0, 0.5, 1, 2].includes(D.chart[t][u]))), 'the type chart is malformed');
  for (const m of mons) {
    need(['hp', 'at', 'df', 'sa', 'sd', 'sp'].every(k => m[k] > 0), `${m.n}: a base stat is missing`);
    need(m.t.length && m.t.every(Boolean), `${m.n}: unknown type`);
    need(m.a.some(Boolean), `${m.n}: no ability`);
    need((m.l.length || m.n === 'Ditto') && m.l.every(([i]) => D.moves[i]), `${m.n}: no moves, or unknown ones`);
  }
  const names = D.moves.map(m => m[0]), move = n => D.moves[names.indexOf(n)] || [];
  need(new Set(names).size === names.length, 'two moves share a name');
  // One move of each kind of effect the scoring reads, so an effect the import stops finding shows up
  const raises = (n, stat) => (move(n)[8] || []).some(([k, by, self]) => k.includes(stat) && by > 0 && self), flag = (n, f) => (move(n)[6] || '').includes(f);
  for (const [ok, msg] of [
    [raises('Torch Song', 's') && raises('Power-Up Punch', 'a'), 'Torch Song or Power-Up Punch no longer raises your attack'],
    [raises('Swords Dance', 'a') && raises('Cotton Guard', 'd'), 'Swords Dance or Cotton Guard no longer raises its stat'],
    [(move('Close Combat')[8] || []).some(([, by, self]) => by < 0 && self), 'Close Combat no longer lowers your defenses'],
    [(move('Recover')[14] || 0) > 0, 'Recover no longer heals'],
    [(move('Spore')[12] || []).some(([st]) => st.includes('slp')), 'Spore no longer puts to sleep'],
    [flag('Stealth Rock', 'S'), 'Stealth Rock no longer sets rocks'],
    [move('Earthquake')[3] > 0 && move('Earthquake')[2] === 0, 'Earthquake is no longer a physical attack'],
  ]) need(ok, msg);
  // Abilities and moves the scoring looks up by name: a renamed one would quietly stop counting
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'), all = re => new Set([...src.matchAll(re)].map(x => x[1]));
  const abilities = new Set(mons.flatMap(m => [...m.a, m.p])), types = new Set(D.types);
  for (const a of all(/\b(?:A|abs)\.(?:has|includes)\('([^']+)'\)/g)) need(abilities.has(a) || types.has(a), `app.js uses the ability ${a}, which no Pokémon has`);
  for (const n of all(/\.name === '([^']+)'/g)) need(names.includes(n), `app.js uses the move ${n}, which isn't in the data`);
  need(mons.every(m => D.starters[m.er] > 0) && D.starters.BULBASAUR === 1 && D.starters.ALOLA_RATTATA === 2019, 'species numbers are missing or wrong, so saves would load onto the wrong Pokémon');
  return bad;
}

// ---- Loading a save: a made-up one, encrypted the way the game's export is ----
function lockSave(data) {
  const salt = crypto.randomBytes(8), pass = Buffer.from('x0i2O7WRiANTqPmZ');
  let key = Buffer.alloc(0), last = Buffer.alloc(0);
  while (key.length < 48) { last = crypto.createHash('md5').update(Buffer.concat([last, pass, salt])).digest(); key = Buffer.concat([key, last]); }
  const c = crypto.createCipheriv('aes-256-cbc', key.subarray(0, 32), key.subarray(32, 48));
  return Buffer.concat([Buffer.from('Salted__'), salt, c.update(JSON.stringify(data), 'utf8'), c.final()]).toString('base64');
}
// Gible's family (Garchomp): egg moves 1 and 3, only the hidden ability, the passive, and Jolly as the one nature
const madeUp = D => ({timestamp: 1, dexData: {[D.starters.GIBLE]: {$ca: '5', $na: 1 << 14, $i: [1, 2, 3, 4, 5, 6]}, [D.starters.RIOLU]: {$ca: '0', $na: 2, $i: [0, 0, 0, 0, 0, 0]}},
  starterData: {[D.starters.GIBLE]: {$em: 5, $a: 4, $pa: 1}, [D.starters.RIOLU]: {$em: 0, $a: 0, $pa: 0}}});
async function checkSave({readSave, D}) {
  const bad = [], got = JSON.stringify((await readSave(lockSave(madeUp(D)))).by), want = JSON.stringify({GIBLE: {iv: [1, 2, 3, 4, 5, 6], em: 5, a: 4, p: 1, n: 1 << 14}});
  if (got !== want) bad.push(`read ${got}, expected ${want}`);
  for (const [what, text] of [['a saved run', lockSave({party: []})], ['another file', 'hello'], ['an unrelated save', lockSave({a: 1})]])
    if (await readSave(text).then(() => true, () => false)) bad.push(`took ${what} for a save`);
  return bad;
}

// ---- A boss's health bars, against the game's own rule played out in HP (calculateBossSegmentDamage) ----
function checkBars({barsDown}) {
  const bad = [], played = (h, strikes, bars) => {
    let hp = bars, i = bars - 1, n = 0;
    while (hp > 1e-9) {
      n++;
      for (const y of strikes) {
        const left = h * y - (hp - i);
        if (i <= 0 || left < -1e-9) hp -= h * y;
        else { const more = Math.min(i, Math.max(0, Math.floor(Math.log2(Math.max(left, 1e-9))))); hp = i - more; i -= more + 1; }
        if (hp <= 1e-9 || i < 0) return n;
      }
    }
    return n;
  };
  // Sizes off the round numbers, where rounding decides
  for (const bars of [2, 3, 4, 5]) for (const strikes of [[1], [0.75, 0.25], [0.5, 0.25, 0.25]]) for (let h = 0.1037; h < 15; h += 0.0417) {
    const a = barsDown(h, strikes, bars), b = played(h, strikes, bars);
    if (a !== b) bad.push(`${bars} bars, ${strikes.length} strikes of ${h.toFixed(2)} bars in all: ${a} attacks, the game takes ${b}`);
  }
  return bad;
}

// ---- Scoring: jobs shared out to workers ----
const SLACK = 0.01; // in log₂, under 1%: a tie broken the other way isn't a bug
const START = (L, n, x = {}) => { Object.assign(L.S, structuredClone(L.DEF), {mon: ''}); if (!L.setMon(n)) throw new Error('not in the data'); Object.assign(L.S, x); };
const keysOf = (r, names) => names.map(n => { const m = r.pool.find(x => x.name === n); if (!m) throw new Error(`can't learn ${n}`); return m.key; });

// Every option, on Pokémon spread over the whole list: it gives a legal set and a real score
function runOption(L, i) {
  const m = L.mons[i], bad = [];
  START(L, m.n, settings(m, i, true));
  const r = L.compute(), set = bestSet(r), names = set.map(x => x.name), on = JSON.stringify(settings(m, i, true));
  if (!Number.isFinite(r.abs)) bad.push(`score is ${r.abs}`);
  // A move with a broken number never wins a comparison, so it would just quietly go missing
  for (const {c: x} of r.singles) for (const k of ['k', 'pacc', 'pc', 'hp', 'tf']) if (k in x && !Number.isFinite(x[k])) { bad.push(`${x.name} has ${k} = ${x[k]}`); break; }
  if (r.singles.some(s => !Number.isFinite(s.g))) bad.push('a move has no score');
  // Ditto has nothing to pick from
  if (!set.length && r.pool.length || set.length > 4 || new Set(names).size < set.length) bad.push(`odd set: ${names.join(', ') || 'empty'}`);
  if (set.length < 4 && r.pool.length >= 4) bad.push(`only ${set.length} moves with ${r.pool.length} to pick from`);
  return bad.map(x => `${m.n} with ${on}: ${x}`);
}

// Pairs where the first must score at least as well: [Pokémon, settings, moves, settings, moves]
const PAIRS = [
  ['Blissey', {}, ['Hyper Voice', 'Cotton Guard'], {}, ['Hyper Voice', 'Defense Curl']],
  ['Garchomp', {}, ['Earthquake', 'Dragon Claw', 'Swords Dance'], {}, ['Earthquake', 'Dragon Claw']],
  ['Garchomp', {}, ['Earthquake', 'Dragon Claw'], {}, ['Earthquake', 'Bulldoze']],
  ['Garchomp', {lens: '3'}, ['Stone Edge'], {}, ['Stone Edge']],
  ['Garchomp', {crit: '2'}, ['Earthquake'], {}, ['Earthquake']],
  ['Garchomp', {nature: 'Adamant'}, ['Earthquake'], {nature: 'Modest'}, ['Earthquake']],
  ...['1', '2'].flatMap(k => ['fe', 'tough'].flatMap(pool => [
    ['Skeledirge', {pool, multi: k}, ['Torch Song'], {pool, multi: String(k - 1)}, ['Torch Song']],
    ['Lucario', {pool, multi: k}, ['Power-Up Punch'], {pool, multi: String(k - 1)}, ['Power-Up Punch']]])),
  ['Skeledirge', {pool: 'one', multi: '2'}, ['Torch Song', 'Earth Power'], {pool: 'one', multi: '1'}, ['Torch Song', 'Earth Power']],
];
function runPair(L, i) {
  const [n, x, a, y, b] = PAIRS[i], score = (opts, names) => {
    START(L, n, {nature: 'Hardy', ...opts});
    return L.compute(keysOf(L.compute(), names)).abs;
  };
  const p = score(x, a), q = score(y, b), say = (o, l) => l.join(' + ') + (Object.keys(o).length ? ` ${JSON.stringify(o)}` : '');
  return p >= q - SLACK ? [] : [`${n}: ${say(x, a)} scores ${p.toFixed(3)}, under ${say(y, b)} at ${q.toFixed(3)}`];
}

// Taking any one move out of a best set never helps
const TRIMMED = ['Garchomp', 'Skeledirge', 'Blissey', 'Metagross', 'Gyarados', 'Toxapex', 'Lucario', 'Spiritomb'];
function runTrim(L, i) {
  const pool = ['fe', 'tough'][i % 2], n = TRIMMED[i >> 1];
  START(L, n, {pool, nature: 'Hardy'});
  const set = bestSet(L.compute()), all = L.compute(set.map(m => m.key)).abs;
  return set.flatMap(m => { const v = L.compute(set.filter(x => x !== m).map(x => x.key)).abs; return v > all + SLACK ? [`${n} (${pool}): ${set.map(x => x.name).join(', ')} scores better without ${m.name}`] : []; });
}

// With its best set, a nature that raises the stat it attacks with beats one that lowers it
const NATURED = ['Garchomp', 'Metagross', 'Gengar', 'Magearna (Mega)', 'Chesnaught', 'Golisopod (Mega)', 'Blissey', 'Skeledirge', 'Gyarados', 'Steelix (Mega)'];
function runNature(L, i) {
  const n = NATURED[i], m = L.mons.find(x => x.n === n), phys = m.at >= m.sa, [up, down] = phys ? ['Adamant', 'Modest'] : ['Modest', 'Adamant'];
  START(L, n, {cat: phys ? 'phys' : 'spec', nature: up, pool: ['fe', 'tough'][i % 2]});
  const set = bestSet(L.compute()), at = x => { L.S.nature = x; return L.compute(set.map(y => y.key)).abs; }, a = at(up), b = at(down);
  return a > b ? [] : [`${n}: ${set.map(x => x.name).join(', ')} scores ${a.toFixed(3)} with ${up}, and ${b.toFixed(3)} with ${down}`];
}

const RUN = {option: runOption, pair: runPair, trim: runTrim, nature: runNature};
function share(jobs) {
  return new Promise(done => {
    const bad = [], workers = Math.max(1, Math.min(jobs.length, os.cpus().length > 4 ? os.cpus().length - 2 : os.cpus().length));
    let next = 0, left = jobs.length;
    for (let w = 0; w < workers; w++) {
      const worker = new Worker(__filename), give = () => next < jobs.length ? worker.postMessage(jobs[next++]) : worker.terminate();
      worker.on('message', b => { bad.push(...b); give(); if (!--left) done(bad); });
      worker.on('error', e => { console.error(e); process.exit(1); });
      give();
    }
  });
}

// ---- The page, in a real browser ----
function findChrome() {
  const pf = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const spots = [process.env.CHROME, ...pf.map(p => path.join(p, 'Google/Chrome/Application/chrome.exe')), ...pf.map(p => path.join(p, 'Microsoft/Edge/Application/msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ...['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map(x => `/usr/bin/${x}`)];
  return spots.find(p => p && fs.existsSync(p));
}
// Runs in the page: every choice of every option, then another Pokémon, then a save
async function tryPage(save) {
  const $ = id => document.getElementById(id), bad = [], wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async f => { for (let k = 0; k < 300; k++) { if (f()) return true; await wait(100); } return false; };
  const look = what => {
    const t = document.body.innerText, odd = t.match(/.{0,30}\b(NaN|undefined|Infinity|\[object Object\]).{0,30}/);
    if (odd) bad.push(`${what}: shows "${odd[0].trim()}"`);
    for (const id of ['moveset', 'rank', 'sets']) if (!$(id) || !$(id).children.length) bad.push(`${what}: #${id} is empty`);
  };
  if (!await until(() => $('rank') && $('rank').children.length && $('sets').children.length)) return [`never finished loading: "${$('nowline') && $('nowline').textContent}"`];
  look('at the start');
  // A Pokémon with few moves, so each redraw is quick
  const pick = async n => { $('mon').value = n; for (const e of ['input', 'change']) $('mon').dispatchEvent(new Event(e, {bubbles: true})); await wait(50); look(n); };
  await pick('Unown (A)');
  const ids = ['ab', 'nature', 'multi', 'lens', 'pool', 'tera', 'orb', 'crit', 'defab'];
  for (const id of ids) {
    if (!$(id)) { bad.push(`the option #${id} is gone`); continue; }
    const was = $(id).value;
    for (const v of [...[...$(id).options].map(o => o.value).filter(v => v !== was), was]) {
      $(id).value = v; $(id).dispatchEvent(new Event('change', {bubbles: true})); await wait(5); look(`${id} = ${v || 'default'}`);
    }
  }
  for (const id of ['pas', 'defpas']) for (let k = 0; k < 2; k++) { $(id).click(); await wait(5); look(id); }
  await pick('Skeledirge');
  const load = async text => { const d = new DataTransfer(); d.items.add(new File([text], 'a.prsv')); $('minefile').files = d.files; $('minefile').dispatchEvent(new Event('change')); await wait(300); };
  const ticked = () => [...document.querySelectorAll('#eggs input')].map(x => +x.checked).join('');
  await pick('Garchomp');
  await load('not a save');
  if (!$('mineerr').textContent) bad.push('a bad save file gives no message');
  await load(save);
  look('with a save');
  const at = [ticked(), $('ab').value, $('pas').checked, $('minenote').textContent.includes('1 HP, 2 Atk, 3 Def, 4 Sp. Atk, 5 Sp. Def, 6 Speed')].join();
  if (at !== '1010,Rough Skin,true,true') bad.push(`a save gives the wrong egg moves, ability, passive or IVs: ${at}`);
  if (!await until(() => $('nature').options[0].textContent.startsWith('Jolly'))) bad.push(`with only Jolly unlocked, the default nature is ${$('nature').options[0].textContent}`);
  $('mineoff').click(); await wait(50); look('without the save');
  if (ticked() !== '1111' || localStorage.getItem('stabcov2-save')) bad.push('removing the save leaves some of it behind');
  return bad;
}
async function checkPage({D}) {
  const exe = findChrome();
  if (!exe) return ['no Chrome or Edge found: set CHROME to its path'];
  const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json'}, bad = [];
  const server = http.createServer((q, a) => {
    const f = path.join(ROOT, q.url === '/' ? 'index.html' : path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { a.writeHead(404); a.end(); return; }
    a.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'text/plain'}); fs.createReadStream(f).pipe(a);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-check-'));
  // Chrome is driven over its debugging pipe. Only this server is reachable, so the web fonts can't make it flaky
  const chrome = spawn(exe, ['--headless=new', '--remote-debugging-pipe', '--no-first-run', '--disable-gpu', '--window-size=1280,900', `--user-data-dir=${dir}`,
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], {stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe']});
  const waiting = new Map(), closed = new Promise(r => chrome.on('exit', r));
  let id = 0, text = '';
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++id, [ok, no]); chrome.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0'); });
  chrome.stdio[3].on('error', () => {});
  chrome.stdio[4].setEncoding('utf8').on('data', s => {
    const parts = (text + s).split('\0');
    text = parts.pop();
    for (const p of parts) {
      const m = JSON.parse(p);
      if (m.id) { const [ok, no] = waiting.get(m.id); waiting.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; bad.push(`error on the page: ${d.exception && d.exception.description || d.text}`); }
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') bad.push(`console error: ${m.params.args.map(a => a.value || a.description).join(' ')}`);
    }
  });
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('took over 2 minutes')), 120000); });
  const died = new Promise((_, no) => { chrome.on('error', no); chrome.on('exit', c => no(new Error(`the browser closed (${c})`))); });
  died.catch(() => {});
  try {
    await Promise.race([late, died, (async () => {
      const {targetId} = await send('Target.createTarget', {url: 'about:blank'}), {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
      await send('Runtime.enable', {}, sessionId); await send('Page.enable', {}, sessionId);
      await send('Page.navigate', {url: `http://127.0.0.1:${server.address().port}/`}, sessionId);
      for (let k = 0; k < 100; k++) {
        const {result} = await send('Runtime.evaluate', {expression: 'location.protocol === "http:" && document.readyState === "complete"', returnByValue: true}, sessionId);
        if (result.value) break;
        await new Promise(r => setTimeout(r, 100));
      }
      const r = await send('Runtime.evaluate', {expression: `(${tryPage})(${JSON.stringify(lockSave(madeUp(D)))})`, awaitPromise: true, returnByValue: true}, sessionId);
      if (r.exceptionDetails) bad.push(`the page check broke: ${r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text}`);
      else bad.push(...r.result.value);
    })()]);
  } catch (e) { bad.push(e.message); }
  clearTimeout(timer);
  chrome.kill(); server.close(); server.closeAllConnections();
  await closed;
  try { fs.rmSync(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 200}); } catch { /* the browser still has a file open: the system clears it */ }
  return bad;
}

if (!isMainThread) {
  const L = load();
  parentPort.on('message', ([kind, i]) => {
    let bad;
    try { bad = RUN[kind](L, i); } catch (e) { bad = [`${kind === 'option' ? L.mons[i].n : kind === 'pair' ? PAIRS[i][0] : kind === 'nature' ? NATURED[i] : TRIMMED[i >> 1]} (${kind} check): ${e.message}`]; }
    parentPort.postMessage(bad);
  });
} else (async () => {
  const want = process.argv[2], L = load(), pick = (n, step) => [...Array(Math.ceil(n / step)).keys()].map(k => k * step);
  const PARTS = {
    data: ['The data is complete', () => checkData(L)],
    bars: ['Boss health bars follow the game\'s rule', () => checkBars(L)],
    save: ['A save from the game loads', () => checkSave(L)],
    // 31 shares no factor with the cycles the settings rotate by, so each choice comes up
    options: ['Every option gives a real score and a legal set', () => share(pick(L.mons.length, 31).map(i => ['option', i]))],
    better: ['A better move, boost or item never scores worse', () => share([...PAIRS.map((_, i) => ['pair', i]), ...Array.from({length: TRIMMED.length * 2}, (_, i) => ['trim', i]), ...NATURED.map((_, i) => ['nature', i])])],
    page: ['The page loads and every option works', () => checkPage(L)],
  };
  if (want && !PARTS[want]) { console.error(`Unknown part ${want}. Pick from: ${Object.keys(PARTS).join(', ')}`); process.exit(2); }
  let failed = 0;
  for (const [k, [what, run]] of Object.entries(PARTS)) {
    if (want && k !== want) continue;
    const t = Date.now(), bad = await run();
    console.log(`${bad.length ? 'FAIL' : 'ok  '}  ${what} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    for (const b of bad.slice(0, 15)) console.log(`      ${b}`);
    if (bad.length > 15) console.log(`      and ${bad.length - 15} more`);
    failed += bad.length > 0;
  }
  process.exit(failed ? 1 : 0);
})();
