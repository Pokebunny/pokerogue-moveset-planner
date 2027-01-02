{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const COL = {Normal:'#9fa19f',Fire:'#e62829',Water:'#2980ef',Electric:'#e0ac00',Grass:'#3fa129',Ice:'#3dc7ef',Fighting:'#ff8000',Poison:'#9141cb',Ground:'#915121',Flying:'#81b9ef',Psychic:'#ef4179',Bug:'#91a119',Rock:'#afa981',Ghost:'#704170',Dragon:'#5060e1',Dark:'#624d4e',Steel:'#60a1b8',Fairy:'#ef70ef'};
const ORDER = ['Normal','Fire','Water','Electric','Grass','Ice','Fighting','Poison','Ground','Flying','Psychic','Bug','Rock','Ghost','Dragon','Dark','Steel','Fairy'];
// What the data file's one-letter move flags mean (scripts/extract.py sets them); a move has them as m.is.contact…
const FLAGS = {
  // What abilities look at
  c: 'contact', b: 'bite', p: 'punch', u: 'pulse', s: 'slice', d: 'sound', B: 'ball', w: 'wind', r: 'reckless', e: 'hasEffect', M: 'ignoresAbilities', a: 'neverMisses',
  // Costs and limits
  C: 'charges', R: 'recharges', g: 'noRepeat', y: 'losesType', f: 'delayed', Z: 'locksIn', K: 'crashes', h: 'hpCost', k: 'takesDouble',
  E: 'hpPower', G: 'needsItem', U: 'needsAttacker', j: 'maybeDoubles',
  // Type matchups, and which stats it uses and hits
  F: 'freezeDry', A: 'hitsFlying', P: 'flyingPress', o: 'superBonus', D: 'usesDefense', X: 'higherAttack', W: 'shellSideArm', Y: 'hitsDefense',
  // Hits and crits, and power that depends on the situation
  H: 'rollsEachHit', I: 'risingHits', x: 'highCrit', q: 'alwaysCrits', v: 'varies', O: 'stagePower', J: 'doublesFirst', V: 'doublesIfHit', Q: 'knockOff',
  // What it hits, and what it leaves behind
  n: 'hitsFoes', N: 'hitsAll', L: 'leechSeed', S: 'stealthRock', T: 'spikes', t: 'reflect', l: 'lightScreen',
  // Status moves: Grass types and Overcoat are immune to powder; Thunder Wave respects type immunity
  z: 'powder', i: 'typeImmune',
  // Protect and the like, and Spiky Shield's damage
  0: 'protects', 1: 'spiky',
  // Only works on your first turn against a wave's Pokémon; uses the target's Attack instead of yours
  2: 'opener', 3: 'foulPlay'};
const WX_FLAGS = {T: 'thunder', O: 'storm', Z: 'blizzard', L: 'solar', R: 'electroShot', B: 'weatherBall', H: 'hydroSteam'};
// Moves with their own type rules or lasting effects get their own row in the ranking
const OWN_ROW = ['freezeDry', 'hitsFlying', 'flyingPress', 'stealthRock', 'spikes', 'stagePower', 'weatherBall'];
// Defender abilities
const IMM = {Levitate:'Ground','Earth Eater':'Ground','Flash Fire':'Fire','Well-Baked Body':'Fire','Water Absorb':'Water','Storm Drain':'Water','Dry Skin':'Water','Volt Absorb':'Electric','Lightning Rod':'Electric','Motor Drive':'Electric','Sap Sipper':'Grass'};
const HALF = {'Thick Fat':['Fire','Ice'],Heatproof:['Fire'],'Water Bubble':['Fire'],'Purifying Salt':['Ghost']};
const FILTER = new Set(['Filter','Solid Rock','Prism Armor']);
// Attacker abilities
const MOLD = new Set(['Mold Breaker','Teravolt','Turboblaze']);
const ATE = {Aerilate:'Flying',Pixilate:'Fairy',Refrigerate:'Ice',Galvanize:'Electric',Dragonize:'Dragon'};
const TYPEBOOST = {'Fire Mane':['Fire',1.5],'Dark Aura':['Dark',4/3],'Fairy Aura':['Fairy',4/3],'Water Bubble':['Water',2],Steelworker:['Steel',1.5],'Steely Spirit':['Steel',1.5],"Dragon's Maw":['Dragon',1.5],Transistor:['Electric',1.3],'Rocky Payload':['Rock',1.5]};
const FLAGBOOST = {'Strong Jaw':['bite',1.5],'Iron Fist':['punch',1.2],'Mega Launcher':['pulse',1.5],Sharpness:['slice',1.5],'Tough Claws':['contact',1.3],Reckless:['reckless',1.2],'Sheer Force':['hasEffect',1.3],'Punk Rock':['sound',1.3]};
// Pinch abilities: ×1.5 to one type at a third of your HP or less, counted on about 15% of attacks
const PINCH = {Blaze: 'Fire', Torrent: 'Water', Overgrow: 'Grass', Swarm: 'Bug'};
for (const [a, t] of Object.entries(PINCH)) TYPEBOOST[a] = [t, 1 + 0.5 * 0.15];
// Stat boosts from abilities: on each KO (Moxie and the like; Beast Boost raises your highest stat, '*'), each turn
// (Speed Boost), or each time you're sent out (Intrepid Sword, Dauntless Shield; Download by the target's defenses)
const KO_AB = {Moxie: 'a', 'Chilling Neigh': 'a', 'Grim Neigh': 's', 'Soul-Heart': 's', 'Beast Boost': '*', 'As One': '?'};
const ENTRY_AB = {'Intrepid Sword': 'a', 'Dauntless Shield': 'd'};
// Your abilities that add a status chance to your hits: [statuses, chance, contact only]
const HIT_STATUS_AB = {'Toxic Chain': [['tox'], 0.3, false], 'Poison Touch': [['psn'], 0.3, true], Stench: [['flinch'], 0.1, false]};
// Target abilities that punish contact: Rough Skin and Iron Barbs take 1/8 of your HP each hit; the rest have a
// 30% chance to give you a status, which costs you about this share of your later damage
const CONTACT_HP = new Set(['Rough Skin', 'Iron Barbs']);
const CONTACT_STATUS = {'Flame Body': ['brn'], Static: ['par'], 'Poison Point': ['psn'], 'Effect Spore': ['slp', 'par', 'psn']};
const STATUS_COST = {brn: 0.06, par: 0.12, psn: 0.06, slp: 0.15};
// Target abilities that block your stat drops (Big Pecks: Defense only), and ones that punish them
const DROP_BLOCK = new Set(['Clear Body', 'White Smoke', 'Full Metal Body', 'Mirror Armor']);
const DROP_PUNISH = new Set(['Defiant', 'Competitive']);
// Moves whose type is the form's: Arceus and Silvally take their first type, Ogerpon's masks and Paldean Tauros
// breeds their second
const FORM_MOVE = {Judgment: /^(Arceus|Silvally)/, 'Multi-Attack': /^(Arceus|Silvally)/, 'Ivy Cudgel': /^Ogerpon/, 'Raging Bull': /^Paldean Tauros/};
const STATUS_NAME = {brn: 'burn', par: 'paralysis', psn: 'poison', tox: 'bad poison', slp: 'sleep', frz: 'freeze', conf: 'confusion', flinch: 'flinch',
  trap: 'trapping (1/8 HP a turn)', salt: 'salt (1/16 HP a turn, 1/8 on Water and Steel)'};
const TYPE_SAFE = {brn: ['Fire'], par: ['Electric'], psn: ['Poison', 'Steel'], tox: ['Poison', 'Steel'], frz: ['Ice']};
const NONVOL = ['brn', 'par', 'psn', 'tox', 'slp', 'frz'];
const AB_SAFE = {Limber: ['par'], Insomnia: ['slp'], 'Vital Spirit': ['slp'], 'Sweet Veil': ['slp'], Immunity: ['psn', 'tox'], 'Pastel Veil': ['psn', 'tox'],
  'Magma Armor': ['frz'], 'Water Veil': ['brn'], 'Water Bubble': ['brn'], 'Thermal Exchange': ['brn'], 'Own Tempo': ['conf'], 'Inner Focus': ['flinch'],
  Comatose: NONVOL, 'Purifying Salt': NONVOL, 'Shield Dust': [...NONVOL, 'conf', 'flinch']};
// Weather you set yourself. Abilities (or an unlocked passive) set it on switch-in, which PokeRogue repeats at
// every trainer battle and new biome, so it costs no turn; a move costs one. Either lasts 5 turns.
// 'sun!' / 'rain!': harsh sun / heavy rain, where Water / Fire attacks fail and weather moves can't replace it.
// Mega Sol: your own moves always act as in sun, whatever the weather.
const WEATHER_AB = {Drizzle: 'rain', Drought: 'sun', 'Sand Stream': 'sand', 'Snow Warning': 'snow', 'Orichalcum Pulse': 'sun', 'Primordial Sea': 'rain!', 'Desolate Land': 'sun!', 'Mega Sol': 'sun'};
const WEATHER_NAME = {sun: 'sun', 'sun!': 'harsh sun', rain: 'rain', 'rain!': 'heavy rain', sand: 'sandstorm', hail: 'hail', snow: 'snow'};
const WEATHER_SPEED = {Chlorophyll: ['sun'], 'Swift Swim': ['rain'], 'Sand Rush': ['sand'], 'Slush Rush': ['hail', 'snow']};
const WEATHER_BALL = {sun: 'Fire', rain: 'Water', sand: 'Rock', hail: 'Ice', snow: 'Ice'};
// Terrain you set yourself, from an ability or unlocked passive: like weather, on every switch-in and new biome,
// for 5 turns. A set's field state is a key 'weather|terrain' ('rain', '|electric', 'sun|electric').
const TERRAIN_AB = {'Electric Surge': 'electric', 'Hadron Engine': 'electric', 'Psychic Surge': 'psychic', 'Misty Surge': 'misty', 'Grassy Surge': 'grassy'};
const TERRAIN_NAME = {electric: 'Electric Terrain', psychic: 'Psychic Terrain', misty: 'Misty Terrain', grassy: 'Grassy Terrain'};
const TERRAIN_TYPE = {electric: 'Electric', psychic: 'Psychic', misty: 'Fairy', grassy: 'Grass'};
const TERRAIN_BOOST = {electric: 'Electric', psychic: 'Psychic', grassy: 'Grass'};
const GRASSY_HALF = new Set(['Earthquake', 'Bulldoze', 'Magnitude']);
const wBase = w => (w || '').split('|')[0].replace('!', ''), terrOf = w => (w || '').split('|')[1] || '';
const isHeal = m => m.cat === 2 && !!m.heal, isGuard = m => m.cat === 2 && !!m.is.protects,
  isHazard = m => m.cat === 2 && !!(m.is.stealthRock || m.is.spikes), isAil = m => m.cat === 2 && !isGuard(m) && (!!m.is.leechSeed || (m.sts || []).length > 0),
  isBoost = m => m.cat === 2 && !m.heal && !isAil(m) && !isGuard(m) && !isHazard(m);
// What kind of status move it is ('' for attacks): a set has at most one of each
const kindOf = m => m.cat !== 2 ? '' : isHeal(m) ? 'heal' : isAil(m) ? 'ail' : isGuard(m) ? 'guard' : isHazard(m) ? 'hazard' : 'boost';
// Status orbs: a Flame Orb burns you (1/16 max HP a turn), a Toxic Orb badly poisons you (1/16, 2/16… a turn,
// starting over each battle). Auto holds one when your ability or passive gains from the status: Toxic for
// Toxic Boost or Poison Heal; else Flame for Flare Boost, Guts or Marvel Scale (steady chip, and Guts and Marvel
// Scale don't mind which), Toxic if you can't be burned or have Magic Guard (no chip, and no burn halving).
// Quick Feet isn't here: in PokeRogue it only triggers on paralysis.
const ORB_AB = {Guts: 'brn', 'Marvel Scale': 'brn', 'Flare Boost': 'brn', 'Toxic Boost': 'tox', 'Poison Heal': 'tox'};
const ORB_NAME = {brn: 'Flame Orb', tox: 'Toxic Orb'};
const PRIO_BLOCK = new Set(['Queenly Majesty', 'Dazzling', 'Armor Tail']);
const UNIGNORABLE = new Set(['Comatose', 'Liquid Ooze', 'No Guard', 'Magic Guard', 'Shadow Shield', 'Full Metal Body']);
const SOURCES = [['L','Level-up'],['T','TM']];
// Which of a Pokémon's four egg moves you have, all unless you've unticked some; kept for its whole family (S.eggs: the
// slots unticked, by starter)
const hasEgg = (m, i) => !(S.eggs[m.er] || []).includes(i);
const learns = (m, i, s) => (s[0] !== 'E' && S.src.includes(s[0])) || m.e.some((x, k) => x === i && hasEgg(m, k));
const TIERS = ['Common','Great','Ultra'];

// With no attack in your moveset there's nothing to measure a gain against, so moves are compared with the best one (fmtRef: its gain)
let fmtRef = null;
const fmt = (g, ref = fmtRef) => {
  if (ref != null && g > 0) { const d = (1 - 2 ** (g - ref)) * 100; return d < 0.05 ? 'best' : '−' + (d < 10 ? d.toFixed(1) : Math.round(d)) + '%'; }
  const p = (2 ** g - 1) * 100; return p < 0.05 ? '0%' : '+' + (p < 10 ? p.toFixed(1) : Math.round(p)) + '%';
};
const n = x => Math.round(x);
const tag = (t, txt) => `<span class="tag" style="background:${COL[t]}">${esc(txt ?? t)}</span>`;
const norm = s => (s || '').replace(/’/g, "'");
const key = s => norm(s).trim().toLowerCase();

let T, CH, MOVES, TMT, mons, byName, MED_MON, MED_HB;
// Bulk at level 100 (average IVs): HP × mean defense. Base-stat products underrate HP, which gains 110 more.
const hp100 = hp => 2 * hp + 125, bulk100 = (hp, df, sd) => hp100(hp) * (df + sd + 20);
const DEF = {target:'Eternatus',crit:'0',lens:'0',multi:'0',mon:'Garchomp',stab:['Dragon','Ground'],src:['L','T'],eggs:{},ab:'Rough Skin',nature:'',tera:'',orb:'auto',pas:false,cat:'auto',pool:'fe',defab:'reg',defpas:false,pin:[],keep:null};
let S = {...DEF, eggs: {}};
// Natures: [raised, lowered] (×1.1 / ×0.9, applied to base stats)
const NATURES = {Hardy: [], Lonely: ['at', 'df'], Brave: ['at', 'sp'], Adamant: ['at', 'sa'], Naughty: ['at', 'sd'],
  Bold: ['df', 'at'], Relaxed: ['df', 'sp'], Impish: ['df', 'sa'], Lax: ['df', 'sd'],
  Timid: ['sp', 'at'], Hasty: ['sp', 'df'], Jolly: ['sp', 'sa'], Naive: ['sp', 'sd'],
  Modest: ['sa', 'at'], Mild: ['sa', 'df'], Quiet: ['sa', 'sp'], Rash: ['sa', 'sd'],
  Calm: ['sd', 'at'], Gentle: ['sd', 'df'], Sassy: ['sd', 'sp'], Careful: ['sd', 'sa']};
const NAT_STAT = {at: 'Atk', df: 'Def', sa: 'Sp. Atk', sd: 'Sp. Def', sp: 'Speed'};
const natLabel = n => NATURES[n].length ? `${n} (+${NAT_STAT[NATURES[n][0]]} −${NAT_STAT[NATURES[n][1]]})` : `${n} (no change)`;
// Settings from your last visit, leaving out any that no longer exist
try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('stabcov2') || '{}'))) if (k in DEF) S[k] = v; } catch (e) {}
// The attack type only comes with a picked plan, which also sets the nature
if (!S.nature) S.cat = 'auto';
if (S.pool === 'e4' || S.pool === 'gym') S.pool = 'tough';
if (!['fe', 'all', 'tough', 'one'].includes(S.pool)) S.pool = 'fe';
const save = () => { try { localStorage.setItem('stabcov2', JSON.stringify(S)); } catch (e) {} };
let sel = null;

// Your own Pokémon, from a save exported from the game: by starter, its IVs (iv: HP, Atk, Def, Sp. Atk, Sp. Def, Speed),
// egg moves (em), abilities (a) and passive (p) as bits, and natures (n: bit 1 + its place in NATURE_IDS). Kept in this browser only
let MINE = null;
try { MINE = JSON.parse(localStorage.getItem('stabcov2-save') || 'null'); } catch (e) {}
const mineOf = m => MINE && MINE.by[m.er] || null;
const NATURE_IDS = ['Hardy', 'Lonely', 'Brave', 'Adamant', 'Naughty', 'Bold', 'Docile', 'Relaxed', 'Impish', 'Lax', 'Timid', 'Hasty', 'Serious', 'Jolly',
  'Naive', 'Modest', 'Mild', 'Quiet', 'Bashful', 'Rash', 'Calm', 'Gentle', 'Sassy', 'Careful', 'Quirky'];
const NO_CHANGE = ['Hardy', 'Docile', 'Serious', 'Bashful', 'Quirky'];
// Whether you have it unlocked; without a save, or for a Pokémon that isn't in it, everything is
const hasNature = (m, n) => { const o = mineOf(m); return !o || (n === 'Hardy' ? NO_CHANGE : [n]).some(x => o.n >> NATURE_IDS.indexOf(x) + 1 & 1); };
// A family shares its ability slots. Where a Pokémon has nothing in a slot, it gets its first ability
const hasAbility = (m, ab) => { const o = mineOf(m); return !o || [0, 1, 2].some(k => o.a >> k & 1 && (m.a[k] || m.a[0]) === ab); };
// The ability and passive a Pokémon starts with here: the first you have
const useMine = m => { const o = mineOf(m); if (o) { S.ab = m.a.find(a => a && hasAbility(m, a)) || m.a.find(Boolean) || ''; S.pas = !!(o.p & 1) && !!m.p; } };

// Saves are AES-encrypted text with a passphrase that's in the game's public source: the salt is in the file, and the
// key comes from hashing the two with MD5, which browsers don't offer
function md5(bytes) {
  const n = bytes.length, M = new Uint8Array((n + 72 >> 6) * 64), v = new DataView(M.buffer), rot = (x, c) => x << c | x >>> 32 - c;
  const R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  M.set(bytes); M[n] = 128; v.setUint32(M.length - 8, n * 8, true);
  let h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  for (let o = 0; o < M.length; o += 64) {
    let [a, b, c, d] = h;
    for (let i = 0; i < 64; i++) {
      const q = i >> 4, f = [b & c | ~b & d, d & b | ~d & c, b ^ c ^ d, c ^ (b | ~d)][q], g = [i, 5 * i + 1, 3 * i + 5, 7 * i][q] % 16;
      const x = a + f + Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) + v.getUint32(o + g * 4, true) | 0;
      [a, d, c, b] = [d, c, b, b + rot(x, R[q * 4 + i % 4]) | 0];
    }
    h = [h[0] + a | 0, h[1] + b | 0, h[2] + c | 0, h[3] + d | 0];
  }
  const out = new DataView(new ArrayBuffer(16));
  h.forEach((x, i) => out.setInt32(i * 4, x, true));
  return new Uint8Array(out.buffer);
}
async function readSave(text) {
  const raw = Uint8Array.from(atob(text.trim()), c => c.charCodeAt(0)), pass = new TextEncoder().encode('x0i2O7WRiANTqPmZ'), made = [];
  while (made.length < 48) made.push(...md5(new Uint8Array([...made.slice(-16), ...pass, ...raw.slice(8, 16)])));
  const aes = await crypto.subtle.importKey('raw', new Uint8Array(made.slice(0, 32)), 'AES-CBC', false, ['decrypt']);
  const s = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-CBC', iv: new Uint8Array(made.slice(32, 48))}, aes, raw.slice(16))));
  if (s.party) throw new Error('That\'s a saved run. Use Export Data, which has your whole collection.');
  if (!s.dexData || !s.starterData) throw new Error('That file has no Pokémon data in it.');
  const by = {};
  for (const [er, no] of Object.entries(D.starters)) {
    // Exports shorten the field names
    const d = s.dexData[no], t = s.starterData[no], get = (o, long, short) => o[long] ?? o[short];
    if (!d || !t || !+get(d, 'caughtAttr', '$ca')) continue;
    const iv = get(d, 'ivs', '$i');
    by[er] = {iv: Array.isArray(iv) && iv.length === 6 ? iv.map(x => Math.max(0, Math.min(31, +x || 0))) : Array(6).fill(MY_IV), em: +get(t, 'eggMoves', '$em') || 0,
      a: +get(t, 'abilityAttr', '$a') || 1, p: +get(t, 'passiveAttr', '$pa') || 0, n: +get(d, 'natureAttr', '$na') || 0};
  }
  return {date: +s.timestamp || 0, by};
}

function mkMove(i, src) {
  const [name, ti, cat, power, acc, hits, fl, recoil, sc, mch, pri, drain, sts, wx, heal, weather] = MOVES[i], is = {};
  for (const c of fl) is[FLAGS[c]] = true;
  for (const c of wx || '') is[WX_FLAGS[c]] = true;
  return {key: 'm' + i, i, name, type: T[ti], cat, power, acc, hits, is, recoil: recoil || 0, sc: sc || [], mch: mch ?? -1,
    pri: pri || 0, drain: drain || 0, sts: sts || [], heal: heal || 0, weather: weather || '', src};
}
function srcLabel(m) {
  const s = m.src || '';
  if (!s) return '';
  if (s[0] === 'L') { const lv = s.slice(1); return lv === 'Evo' ? 'Evolution move' : lv === 'Relearn' ? 'Relearn only' : 'Lv ' + lv; }
  if (s === 'T') return 'TM' + (TMT[m.i] != null ? ' (' + TIERS[TMT[m.i]] + ')' : '');
  return s === 'E4' ? 'Rare egg move' : 'Egg move';
}
let curOrb = '';
function powerLabel(m) {
  if (m.cat === 2) return '';
  if (m.is.risingHits) return Array.from({length: m.hits}, (_, k) => m.power * (k + 1)).join('/');
  if (m.name === 'Facade') return curOrb ? `${m.power * 2} (with the ${ORB_NAME[curOrb]})` : `${m.power} (${m.power * 2} with a status, so with a Flame or Toxic Orb)`;
  const label = (POWER_RULES[m.name] || {}).label;
  if (label) return label.startsWith('varies') ? label : `${m.power} (${label})`;
  return m.power + (m.is.varies ? ' (varies)' : '') + (m.hits > 1 ? ` ×${m.hits === 3.1 ? '2–5' : m.hits}` : '')
    + (m.is.maybeDoubles ? ` (${m.power * 2} 30% of the time)` : '') + (m.is.knockOff ? ` (${Math.round(m.power * 1.5)} vs a held item)` : '') + (m.is.superBonus ? ` (${Math.round(m.power * 4 / 3)} if super effective)` : '');
}
const FLAG_NOTES = {hitsFoes: 'hits both foes', hitsAll: 'hits both foes and your partner', hpPower: 'full power only at full HP',
  needsItem: 'fails if the target holds no item', needsAttacker: "fails if the target isn't attacking", takesDouble: 'you take double damage until your next turn',
  stagePower: '+20 power for each stage your set raises', crashes: 'crashes on miss', charges: 'charges', recharges: 'recharges', noRepeat: 'not twice in a row',
  losesType: m => `once per battle (you lose the ${m.type} type)`, delayed: 'lands two turns later',
  thunder: 'always hits in rain, 50% in sun', storm: 'always hits in rain', blizzard: 'always hits in snow or hail', solar: 'no charge in sun, half power in other weather',
  electroShot: 'no charge in rain', weatherBall: "100 power and the weather's type in weather", hydroSteam: 'boosted in sun'};
function drawbacks(m) {
  const out = [];
  if (m.teraT) out.push(`as ${m.teraT} when you Terastallize into it (counted on ${teraShareLabel()}${teraShare() < 1 ? ', Normal otherwise' : ''})`);
  if (m.recoil) out.push(m.is.hpCost ? `costs ${Math.round(m.recoil * 100)}% of max HP` : `${Math.round(m.recoil * 100)}% recoil`);
  if (m.is.locksIn) out.push('locks in, then confuses');
  if (m.pri) out.push(`${m.pri > 0 ? '+' : '−'}${Math.abs(m.pri)} priority${m.pw === 0.5 ? ' at full HP' : ''}`);
  if (m.is.doublesFirst) out.push('doubles if you move first');
  if (m.name === 'Payback') out.push('doubles if the target moves first');
  if (m.is.doublesIfHit) out.push('doubles if the target hit you first');
  if (m.is.leechSeed) out.push('seeds the target');
  if (m.drain) out.push(`heals ${Math.round(m.drain * 100)}% of damage`);
  if (m.is.protects) out.push(`blocks attacks for a turn${m.sts.length ? `, contact ${m.sts[0][0][0] === 'brn' ? 'burns' : 'poisons'}` : m.is.spiky ? ', contact costs 1/8 HP' : ''}`);
  else for (const [kinds, c] of m.st || []) out.push(`${Math.round(c * 100)}% ${kinds.map(k => STATUS_NAME[k]).join('/')}`);
  out.push(...(m.fx || []));
  if (m.is.opener) out.push('only on your first turn of each wave');
  if (m.is.foulPlay) out.push("uses the target's Attack");
  for (const [k, text] of Object.entries(FLAG_NOTES)) if (m.is[k]) out.push(typeof text === 'string' ? text : text(m));
  const h = m.heal;
  if (h) out.push(typeof h === 'number' ? `heals ${Math.round(h * 100)}%` : {sun: 'heals 50%, 67% in sun, 25% in other weather', sand: 'heals 50%, 67% in sandstorm',
    wish: 'heals 50% at the end of next turn', rest: 'heals fully, then sleeps 2 turns', sap: "heals by the target's Attack and lowers it"}[h]);
  if (m.weather) out.push(`sets ${WEATHER_NAME[m.weather]} for 5 turns`);
  return out;
}
function critLabel(m) {
  if (m.pc == null || m.pc <= 1 / 24) return '';
  return m.pc >= 1 ? 'always crits' : `${Math.round(m.pc * 1000) / 10}% crits`;
}
function moveInfo(m) {
  const acc = m.pacc ?? m.acc;
  return [powerLabel(m), acc < 100 ? `${Math.round(acc)}% accurate${m.is.rollsEachHit ? ' per hit' : ''}` : '', critLabel(m), m.cat === 2 ? 'Status' : m.is.usesDefense ? 'Physical, uses Defense' : m.is.higherAttack ? 'Physical or special' : m.cat === 0 ? 'Physical' : 'Special',
    ...drawbacks(m), srcLabel(m)].filter(Boolean).join(' · ');
}

// Expected hits × accuracy. Moves that roll accuracy on every hit check it each time and stop at the first miss;
// Rising-power moves also scale each hit's power (Triple Axel: 20/40/60).
function hitFactor(mv, p, skillLink) {
  const n = mv.hits;
  if (mv.is.rollsEachHit) {
    let sum = 0;
    for (let k = 1; k <= n; k++) sum += (mv.is.risingHits ? k : 1) * (skillLink ? p : p ** k);
    return sum;
  }
  return p * (skillLink && n === 3.1 ? 5 : n);
}

const STAT_NAME = {a: 'Attack', s: 'Sp. Atk', d: 'Defense', f: 'Sp. Def', e: 'Speed'};
const clampStage = v => Math.max(-6, Math.min(6, v));
const stageMult = s => s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
// Stat stages multiply the stat as in the game; what a boost costs (its turn) is counted in the timeline
const atkV = s => stageMult(s);

// The strikes a use of a move makes, as shares of its listed damage. Each Multi Lens turns a quarter of it into an extra
// strike, and Parental Bond adds a strike at a quarter on top. Neither works on moves that already hit several times or
// charge, or on a few more. Stat changes, statuses and what contact does to you come with every strike.
const ONE_STRIKE = new Set(['Uproar', 'Rollout', 'Ice Ball']);
const lensStrikes = C => [1 - 0.25 * S.multi, ...Array(+S.multi + C.A.has('Parental Bond')).fill(0.25)];
const strikesOf = (mv, C) => mv.cat === 2 || mv.hits !== 1 || mv.is.charges || ONE_STRIKE.has(mv.name) ? [1] : lensStrikes(C);

// Stat stages, valued the same way everywhere (attacks here, boosting moves in setupFx):
//  - the stat you attack with, and the target's matching defense: atkV on your hits
//  - Speed, Defense and Sp. Def: what they do to the damage you take (hp, in the HP system's units)
// Your own stages last about C.T more attacks (they carry across wild battles), so an attack's change
// counts on the share T/(T+1) of your hits; a change to the target only helps the hits you still make on it (moreHits).
// In a set, an attack's changes to your own stats build up with each use instead (see buildUp), raises (Torch Song) and
// drops (Close Combat) alike: ub is the stages a use gives, ob what they do to its own hits, and uhp the HP they cost,
// which there only decide when it's worth using over your best hit.
function statEffects(mv, C) {
  let x = 1, xt = 1, xd = 1, drop = 0, ob = 1, hp = 0, uhp = 0;
  const ub = {a: 0, s: 0, d: 0, f: 0, e: 0};
  const notes = [];
  const atkStat = STAGE_OF[attackStat(mv, C)];
  const defStat = mv.cat === 0 ? 'd' : 'f', strikes = strikesOf(mv, C), total = strikes.reduce((a, b) => a + b);
  // What changing a stat with each strike does to the strikes after it in the same use
  const within = st => strikes.reduce((t, y, j) => t + y * atkV(clampStage(j * st)), 0) / total;
  for (const [stats, stages, self, chance] of mv.sc || []) {
    let c = chance / 100;
    if (mv.mch > 0 && C.A.has('Sheer Force')) continue;
    if (mv.mch > 0 && C.A.has('Serene Grace')) c = Math.min(1, c * 2);
    let st = stages;
    if (self && C.A.has('Contrary')) st = -st;
    if (self && C.A.has('Simple')) st *= 2;
    const each = c * st, sure = c === 1;
    st = clampStage(sure ? st * strikes.length : st);
    notes.push(`${c < 1 ? Math.round(c * 100) + '% ' : ''}${st > 0 ? '+' : '−'}${Math.abs(st)} ${self ? '' : 'target '}${[...stats].map(k => STAT_NAME[k]).join('/')}`);
    if (mv.cat === 2) continue;
    // With a chance on each strike: that many more chances, or more stages once it's sure
    if (!sure) { c *= strikes.length; if (c > 1) { st = clampStage(st * c); c = 1; } }
    for (const k of stats) {
      if (self && k in ub) ub[k] += c * st;
      if (self && k === atkStat) { const y = 1 + c * C.w * (atkV(st) - 1); x *= y * within(each); ob *= y; }
      else if (self && k === 'e') uhp -= c * C.w * C.firstGain(st) / C.hb;
      else if (self && (k === 'd' || k === 'f')) uhp += c * C.w * 0.5 * (1 / stageMult(st) - 1) / (k === 'd' ? C.pb : C.sb);
      else if (!self && k === defStat) { const y = (1 + moreHits() * c * (atkV(-st) - 1)) * within(-each); xt *= y; if (k === 'd') xd *= y; }
      else if (!self && k === 'e') hp -= moreHits() * c * C.firstGain(-st) / C.hb;
    }
    if (!self && st < 0) drop = Math.max(drop, c);
  }
  // xt: the part from the target's stats, which some abilities block (xd: Defense alone); drop: chance of any drop
  return {x: x * xt, xt, xd, drop, notes, ob, hp: hp + uhp, uhp, ub: Object.values(ub).some(v => v) ? ub : null};
}

// A set's boosting moves, combined: n turns spent, the stages they give, hp: HP lost each turn (Belly Drum's cost is
// spread over the turns the boost lasts) and dm: multipliers on physical and special damage taken
function setupFx(list, C, w = '') {
  const b = wBase(w), clamp = clampStage;
  // Stages from your abilities (expected over the attacks a boost gets), turned by Contrary and Simple too
  const st = {a: 0, s: 0, d: 0, f: 0, e: 0};
  for (const k in st) st[k] = clamp(C.abSt[k] * (C.A.has('Contrary') ? -1 : 1) * (C.A.has('Simple') ? 2 : 1));
  let hp = 0;
  for (const m of list) {
    for (const [stats, stages] of m.sc) for (const k of stats) {
      let v = stages * (b === 'sun' && m.name === 'Growth' ? 2 : 1);
      if (C.A.has('Contrary')) v = -v;
      if (C.A.has('Simple')) v *= 2;
      st[k] = clamp(st[k] + v);
    }
    if (m.recoil && !C.A.has('Magic Guard')) hp += m.recoil / HIT_HP() / C.T;
  }
  // Weather: Chlorophyll and the like double Speed (+2 stages), Protosynthesis on Speed ×1.5 (+1); Rock types
  // get ×1.5 Sp. Def in sand, Ice types ×1.5 Defense in snow; Solar Power costs ⅛ HP a turn.
  const dm = [1 / stageMult(st.d), 1 / stageMult(st.f)];
  if (b) {
    for (const [a, ws] of Object.entries(WEATHER_SPEED)) if (C.A.has(a) && ws.includes(b)) st.e = clamp(st.e + 2);
    if (b === 'sun' && C.A.has('Protosynthesis') && C.proto === 'sp') st.e = clamp(st.e + 1);
    if (b === 'sand' && C.types.includes('Rock')) dm[1] /= 1.5;
    if (b === 'snow' && C.types.includes('Ice')) dm[0] /= 1.5;
    if (b === 'sun' && C.A.has('Solar Power') && !C.A.has('Magic Guard')) hp += 0.125 / HIT_HP();
  }
  // Terrain: Surge Surfer doubles Speed (+2), Quark Drive on Speed ×1.5 (+1), Grass Pelt ×1.5 Defense
  const tr = terrOf(w);
  if (tr === 'electric' && C.A.has('Surge Surfer')) st.e = clamp(st.e + 2);
  if (tr === 'electric' && C.A.has('Quark Drive') && C.proto === 'sp') st.e = clamp(st.e + 1);
  if (tr === 'grassy' && C.A.has('Grass Pelt')) dm[0] /= 1.5;
  const pos = Object.values(st).reduce((t, v) => t + Math.max(0, v), 0);
  return {n: list.length, st, pos, hp, dm};
}

// Side effects: x multiplies a move's value, hp is the HP each use costs you (HP system units; recoil and draining,
// which depend on the damage done, are in moveHp).
function sideEffects(mv, C) {
  const A = C.A, se = statEffects(mv, C);
  const hz = mv.is.stealthRock ? 'Stealth Rock' : mv.is.spikes ? 'Spikes' : '';
  if (hz) se.notes.unshift(A.has('Sheer Force') && mv.mch > 0 ? `no ${hz} (Sheer Force)` : `sets ${hz}`);
  if (screenOf(mv)) se.notes.unshift(`sets ${mv.is.reflect ? 'Reflect' : 'Light Screen'}`);
  // Turn costs: charging, recharging and Burn Up /
  // Double Shock (one use, then the type is gone) halve a move; every-other-turn moves lose a quarter;
  // Future Sight's delay wastes it on targets that fall first.
  let x = mv.is.charges || mv.is.recharges || mv.is.losesType ? 0.5 : mv.is.noRepeat ? 0.75 : mv.is.delayed ? 0.6 : 1;
  // time: turns one full use takes, so extra damage can't make up for them
  let time = 1 / x;
  // Conditions: Eruption-style power falls with your HP; Poltergeist and Sucker Punch can fail.
  if (mv.is.hpPower) x *= 0.85;
  if (mv.is.needsItem) { x *= 0.95; time /= 0.95; }
  if (mv.is.needsAttacker) { x *= 0.9; time /= 0.9; }
  let hp = se.hp;
  // Double battles: hitting both foes is a small plus; also hitting your partner nets a small minus.
  if (mv.is.hitsFoes) x *= 1.05;
  if (mv.is.hitsAll) x *= 0.95;
  if (mv.is.hpCost && !A.has('Magic Guard')) hp += mv.recoil / HIT_HP();
  if (mv.is.locksIn) { const l = A.has('Own Tempo') ? 0.8 : 0.6; x *= l; time /= l; }
  // A crash costs half your HP on a miss
  if (mv.is.crashes && !A.has('Magic Guard')) hp += (1 - accuracyOf(mv, C) / 100) * 0.5 / HIT_HP();
  // Glaive Rush: you take double damage until your next turn, about half the hits you take
  if (mv.is.takesDouble) hp += 0.5 / C.hb;
  return {x: x * se.x, time, notes: se.notes, xt: se.xt, xd: se.xd, drop: se.drop, ob: se.ob, ub: se.ub, uhp: se.uhp, hp};
}

function ctx() {
  const m = byName.get(key(S.mon));
  const A = new Set([S.ab, S.pas ? m.p : ''].filter(Boolean)), orb = curOrb = orbOf(m, A);
  const atMul = (A.has('Huge Power') || A.has('Pure Power') ? 2 : 1) * (A.has('Gorilla Tactics') || A.has('Hustle') ? 1.5 : 1)
    * ((orb || A.has('Comatose')) && A.has('Guts') ? 1.5 : 1);
  // Nature: the one picked, else the best plan's (see plans). Until that's worked out, a guess by the higher attack
  const natDef = planNature() || (m.at * atMul === m.sa ? 'Hardy' : m.at * atMul > m.sa ? 'Adamant' : 'Modest'), nature = NATURES[S.nature] ? S.nature : natDef;
  const nm = k => NATURES[nature][0] === k ? 1.1 : NATURES[nature][1] === k ? 0.9 : 1;
  // Two IVs are worth a point of base stat, so your own count as a change to those
  const o = mineOf(m), [hpB, atB, dfB, saB, sdB, spB] = ['hp', 'at', 'df', 'sa', 'sd', 'sp'].map((k, i) => Math.max(1, m[k] + (o && m.hp > 1 ? (o.iv[i] - MY_IV) / 2 : 0)));
  const at = atB * nm('at') * atMul, sa = saB * nm('sa');
  const df = dfB * nm('df') * (orb && A.has('Marvel Scale') ? 1.5 : 1), sd = sdB * nm('sd');
  // Bulk against the median: damage taken from physical hits is divided by pb, and from special hits by sb. hb: against
  // an even mix of the two
  let pb = bulk100(hpB, df, df) / MED_HB, sb = bulk100(hpB, sd, sd) / MED_HB, hb = 2 / (1 / pb + 1 / sb);
  // The damage formula against these targets: sets HITS, which the timeline and the rest use
  const R = rowsFor(), W = R.reduce((t, r) => t + r.w, 0), top = Math.max(at, sa), strikes = lensStrikes({A}), bat = fights().map(k => battleStats(k, top, R, W, strikes));
  HITS = Object.fromEntries(fights().map((k, i) => [k, bat[i].hits]));
  PACE = Object.fromEntries(fights().map(k => [k, battleStats(k, Math.max(m.at, m.sa) * 1.1, R, W, strikes).hits]));
  const chip = orbChip(orb, A);
  // Abilities that cut the damage you take count as bulk
  lifeRule = [...A].map(a => FULL_HP_AB[a]).find(Boolean) || '';
  const less = damageTaken(m, A, hb, chip, R).map(x => Math.max(0.05, x));
  pb /= less[0]; sb /= less[1]; hb = 2 / (1 / pb + 1 / sb);
  const sps = fights().map(k => speedAgainst(k, spB, nm('sp'))), sp = sps.reduce((a, b) => a + b) / sps.length, TLs = fights().map(k => timeline(k, hb, chip)), mean = g => TLs.reduce((t, x) => t + g(x), 0) / TLs.length;
  // TL: averaged over the kinds of fight
  const TL = {T: mean(x => x.T), before: mean(x => x.before), share: d => mean(x => x.share(d)),
    odds: Array.from({length: Math.max(...TLs.map(x => x.odds.length))}, (_, t) => mean(x => x.odds[t] || 0))}, T = TL.T;
  // How much more often a Speed stage change has you moving first, averaged over the targets
  const memo = {};
  const firstGain = st => memo[st] ??= R.reduce((t, r) => t + r.w * (firstOf(sps, r.m.sp, st) - firstOf(sps, r.m.sp)), 0) / W;
  // Weather from the ability or passive; Protosynthesis raises the highest stat in sun
  const wxAb = [...A].find(a => WEATHER_AB[a]) || '', nat = {at, df, sa, sd, sp: spB * nm('sp')};
  const proto = Object.keys(nat).reduce((a, b) => nat[b] > nat[a] ? b : a);
  const abSt = abilityStages(m, A, proto, TL, hitsPer(), R, W, sps);
  // Terrain from the ability or passive, set the same way as weather. fld: the field your abilities give, as a
  // 'weather|terrain' key, on the share fldU of attacks (Mega Sol's sun is always on, alone).
  const trAb = [...A].find(a => TERRAIN_AB[a]) || '', wx = wxAb ? WEATHER_AB[wxAb] : '', tr = trAb ? TERRAIN_AB[trAb] : '';
  const wxU = wxAb === 'Mega Sol' ? 1 : TL.share(5);
  // phi(r): share of a target's HP a hit of power index 1 takes; lam: what one unit of HP lost a turn costs (ln)
  const phi = r => bat.reduce((t, b) => t + b.phi(r), 0) / bat.length, r0 = (1 - 0.5 / Math.max(1, hitsPer())) / hb + chip / HIT_HP();
  const lam = Math.log(lifeWith(Math.max(0, r0 - 0.25), 0, 0) / lifeWith(Math.max(0, r0 - 0.25) + 0.5, 0, 0)) / 0.5, lamGain = Math.log(lifeWith(r0, 0.15, 0) / lifeWith(r0, 0, 0)) / 0.15;
  // What differs by kind of fight
  const byFight = TLs.map((x, i) => { const u = wxAb === 'Mega Sol' ? 1 : x.share(5); return {kind: fights()[i], TL: x, T: x.T, hits: bat[i].hits, phi: bat[i].phi, turns: bat[i].turns, turnsBy: bat[i].turnsBy, fldU: tr ? x.share(5) : u, abSt: abilityStages(m, A, proto, x, bat[i].hits, R, W, sps)}; });
  return {byFight, m, A, abSt, at, sa, sp, sps, T, TL, phi, lam, lamGain, w: T / (T + 1), firstGain, df, nature, natDef, top: Math.max(at, sa), mold: [...A].some(a => MOLD.has(a)),
    types: m.t, hb, pb, sb, orb, chip, tera: ORDER.includes(S.tera) ? S.tera : '', wx, wxAb, wxU, proto,
    tr, trAb, fld: wx + (tr ? '|' + tr : ''), fldU: tr ? TL.share(5) : wxU,
    gnd: !m.t.includes('Flying') && !A.has('Levitate')};
}

// Expected stat stages from your abilities over the attacks you get in a stretch (see timeline). PokeRogue keeps stages across wild
// battles, so a KO's +1 (Moxie) or a turn's (Speed Boost) builds up: the k-th attack has k − 1 turns, and KOs at
// one per HITS attacks, none against a single boss (it has several health bars), so they average TL.before of those.
// Speed Boost skips the turn you're sent in, which is already the first. Entry abilities fire each time you're sent
// out, which is when stages reset.
function abilityStages(m, A, proto, TL, hits, R, W, sps) {
  const st = {a: 0, s: 0, d: 0, f: 0, e: 0}, half = TL.before;
  const ko = S.pool === 'one' ? 0 : Math.min(0.95, 1 / hits);
  const PROTO = {at: 'a', sa: 's', df: 'd', sd: 'f', sp: 'e'};
  for (const a of A) {
    let k = KO_AB[a];
    if (k === '*') k = PROTO[proto];
    if (k === '?') k = /Shadow/.test(m.n) ? 's' : 'a';
    if (k) st[k] += ko * half;
    if (ENTRY_AB[a]) st[ENTRY_AB[a]] += 1;
  }
  if (A.has('Speed Boost')) st.e += half;
  // Stamina: +1 Defense each time you're hit. Weak Armor: −1 Defense and +2 Speed each time a physical move hits you.
  // Played out attack by attack, since the faster you get, the less you're hit: every attack but the one that knocks a
  // target out after you move first. They're averaged over the attacks of a stretch.
  if (A.has('Stamina') || A.has('Weak Armor')) {
    const mean = g => R.reduce((t, r) => t + r.w * g(r), 0) / W, phys = mean(r => physShare(r.m)), cap = clampStage;
    let d = 0, e = 0;
    for (const p of TL.odds) {
      st.d += p * d; st.e += p * e;
      const hit = Math.max(0, 1 - mean(r => firstOf(sps, r.m.sp, e)) / Math.max(1, hits));
      if (A.has('Stamina')) d = cap(d + hit);
      if (A.has('Weak Armor')) { d = cap(d - hit * phys); e = cap(e + 2 * hit * phys); }
    }
  }
  // Download: +1 Attack if the target's Defense is lower than its Sp. Def, else +1 Sp. Atk
  if (A.has('Download')) {
    const p = R.reduce((t, r) => t + r.w * (r.m.df < r.m.sd ? 1 : 0), 0) / W;
    st.a += p; st.s += 1 - p;
  }
  return st;
}

// The share of physical and special damage you still take with your abilities, averaged over the targets. Each is taken
// to use its best move against you: one of its own types (×1.5), or a neutral one of another type.
// With orb damage and bulk hb, first is the share of a stretch's hits that come from its first enemy, and hits how many
// there are: Intimidate only lowers the first one's Attack, and Disguise and Ice Face only take one hit.
const CONTACT_SHARE = () => CONTACT_SHARE.v ??= (a => a.filter(m => m[6].includes('c')).length / a.length)(MOVES.filter(m => m[2] === 0));
const NO_INTIMIDATE = new Set(['Inner Focus', 'Own Tempo', 'Oblivious', 'Scrappy', 'Guard Dog', 'Hyper Cutter', ...DROP_BLOCK]);
function damageTaken(m, A, hb, chip, R) {
  if (!A.size) return [1, 1];
  const eff = t => m.t.reduce((x, d) => x * CH[d][t], 1), contact = CONTACT_SHARE();
  const cut = (t, e, c) => {
    let x = 1;
    for (const a of A) {
      if (t && IMM[a] === t) x = 0;
      else if ((HALF[a] || []).includes(t)) x *= 0.5;
      else if (a === 'Dry Skin' && t === 'Fire') x *= 1.25;
      if (FILTER.has(a) && e >= 2) x *= 0.75;
      if (a === 'Fur Coat' && c === 0 || a === 'Ice Scales' && c === 1) x *= 0.5;
      if (a === 'Fluffy') x *= (c === 0 ? 1 - contact / 2 : 1) * (t === 'Fire' ? 2 : 1);
    }
    return x;
  };
  const TLs = fights().map(k => [k, timeline(k, hb, chip).T]);
  const mean = f => TLs.reduce((x, [k, T]) => x + f(k, T), 0) / TLs.length;
  const first = A.has('Intimidate') ? mean((k, T) => k === 'one' ? 1 : Math.min(1, HITS[k] / T)) : 0;
  const memo = new Map(), was = [0, 0], now = [0, 0];
  for (const r of R) {
    const id = r.m.t.join(), p = physShare(r.m);
    if (!memo.has(id)) memo.set(id, [0, 1].map(c => {
      const moves = [...r.m.t.map(t => [t, eff(t), 1.5]), ['', 1, 1]], best = g => Math.max(...moves.map(([t, e, x]) => x * e * g(t, e)));
      return best((t, e) => cut(t, e, c)) / best(() => 1);
    }));
    const x = memo.get(id), drop = r.abs.some(a => DROP_PUNISH.has(a)) ? 1.5 : r.abs.some(a => NO_INTIMIDATE.has(a)) ? 1 : 2 / 3;
    was[0] += r.w * p; was[1] += r.w * (1 - p);
    now[0] += r.w * p * x[0] * (1 + first * (drop - 1)); now[1] += r.w * (1 - p) * x[1];
  }
  const out = [0, 1].map(c => was[c] ? now[c] / was[c] : 1), one = mean((k, T) => Math.min(1, 1 / (HIT_ODDS * T)));
  // Disguise costs 1/8 of your HP when it breaks
  if (A.has('Disguise')) return out.map(x => x * (1 - one) + one * Math.min(x, 0.125 * hb / HIT_HP()));
  if (A.has('Ice Face')) out[0] *= 1 - Math.min(1, 2 * one);
  return out;
}

// The orb held: the one picked, or Auto's (ORB_AB), and none when your type or ability blocks its status
function orbOf(m, A) {
  const can = k => !m.t.some(t => TYPE_SAFE[k].includes(t)) && ![...A].some(a => (AB_SAFE[a] || []).includes(k));
  if (S.orb === 'brn' || S.orb === 'tox') return can(S.orb) ? S.orb : '';
  if (S.orb === 'none') return '';
  const want = k => [...A].some(a => ORB_AB[a] === k);
  if (want('tox') && can('tox')) return 'tox';
  if (A.has('Flare Boost') && can('brn')) return 'brn';
  if (!A.has('Guts') && !A.has('Marvel Scale')) return '';
  if (A.has('Magic Guard') && can('tox')) return 'tox';
  return can('brn') ? 'brn' : can('tox') ? 'tox' : '';
}
// Status damage a turn, as a share of max HP (negative: Poison Heal's 1/8). Bad poison takes
// 1/16, 2/16… and starts over each battle (one wild Pokémon, or a whole team), so it averages over a battle's attacks, up
// to the 5 turns it leaves you standing.
function orbChip(orb, A) {
  if (!orb || A.has('Magic Guard')) return 0;
  if (orb === 'tox' && A.has('Poison Heal')) return -1 / 8;
  return orb === 'brn' ? 1 / 16 : avgFights(k => 1 + Math.min(5, (k === 'wild' ? 1 : enemyCount(k)) * HITS[k])) / 32;
}

// STAB, as PokeRogue adds it up: +0.5 for your own types, +0.5 more with Adaptability (own types only), and
// +0.5 for your Tera type, up to ×2.25. Tera into one of your types: ×2; into a new type: ×1.5.
// Protean / Libero turn you into each move's type before it hits, so every move is STAB (×2 with Adaptability),
// except while Terastallized.
const protean = C => !C.tera && (C.A.has('Protean') || C.A.has('Libero'));
const stabOf = (type, C) => Math.min(2.25, (S.stab.includes(type) || protean(C) ? (C.A.has('Adaptability') ? 2 : 1.5) : 1) + (C.tera === type ? 0.5 : 0));

// Which of your stats a move attacks with: 'at', 'sa', or 'df' for Body Press. Photon Geyser, Tera Blast and the like
// take the higher (special on a tie). STAGE_OF: the stat's letter in stage lists.
const attackStat = (m, C) => m.is.usesDefense ? 'df' : m.is.higherAttack ? (C.at > C.sa ? 'at' : 'sa') : m.cat === 0 ? 'at' : 'sa';
const STAGE_OF = {at: 'a', sa: 's', df: 'd', sd: 'f', sp: 'e'};

// A move as you use it is worked out in the order PokeRogue does: type, power, attack stat, accuracy, crits, then
// what happens after the hit (sideEffects). Each step below is one of those; eff puts them together.

// Its type, and the ×1.2 of abilities that change it
function moveType(mv, C) {
  let type = mv.type, pm = 1;
  if (C.tera && mv.name === 'Tera Blast') type = C.tera;
  if (FORM_MOVE[mv.name] && FORM_MOVE[mv.name].test(C.m.n)) type = C.types[/^(Arceus|Silvally)/.test(C.m.n) ? 0 : C.types.length - 1];
  for (const a of C.A) if (ATE[a] && type === 'Normal') { type = ATE[a]; pm *= 1.2; }
  if (C.A.has('Normalize')) { type = 'Normal'; pm *= 1.2; }
  return {type: C.A.has('Liquid Voice') && mv.is.sound ? 'Water' : type, before: type, pm};
}

// Multipliers on its power that don't depend on the target (before: its type ahead of Liquid Voice)
function powerMult(mv, type, before, C) {
  const A = C.A, body = mv.is.hitsDefense;
  let pm = 1;
  // Terastallized, single-hit moves of your Tera type without priority have at least 60 power
  if (C.tera === before && mv.power > 0 && mv.power < 60 && (mv.pri || 0) <= 0 && mv.hits === 1) pm *= 60 / mv.power;
  if (A.has('Technician') && mv.power <= 60) pm *= 1.5;
  // Facade doubles while you have a status and skips burn's halving, which Guts also skips
  if (C.orb && mv.name === 'Facade') pm *= 2;
  else if (C.orb === 'brn' && mv.cat === 0 && !A.has('Guts')) pm *= 0.5;
  if (C.orb === 'tox' && mv.cat === 0 && A.has('Toxic Boost')) pm *= 1.5;
  if (C.orb === 'brn' && mv.cat === 1 && A.has('Flare Boost')) pm *= 1.5;
  for (const a of A) {
    const fb = FLAGBOOST[a]; if (fb && mv.is[fb[0]]) pm *= fb[1];
    const tb = TYPEBOOST[a]; if (tb && tb[0] === type) pm *= tb[1];
  }
  // Parental Bond's second strike
  pm *= strikesOf(mv, C).reduce((a, b) => a + b);
  // Sword of Ruin / Beads of Ruin: the target's Defense / Sp. Def ×0.75 (Psyshock and Body Press hit Defense)
  if (A.has('Sword of Ruin') && (mv.cat === 0 || body)) pm *= 4 / 3;
  if (A.has('Beads of Ruin') && mv.cat === 1 && !body) pm *= 4 / 3;
  if (mv.is.maybeDoubles) pm *= 1.3;
  // Knock Off: most targets hold an item, and trainer teams nearly always do
  if (mv.is.knockOff) pm *= avgFights(k => k === 'wild' ? 1.4 : 1.5);
  // Psyshock-style moves hit Defense: across a pool that only diversifies your hits a little; against
  // one target its real defenses are used instead (defFactor).
  if (body && S.pool !== 'one') pm *= 1.05;
  return pm;
}

// Its accuracy, in %. Wide Lens adds 5 points per lens to the move's base accuracy (max 3 lenses), uncapped; Hustle
// and Compound Eyes multiply after, and only the final chance is capped at 100 (so lenses past 100 still offset
// Hustle). Moves that never miss (Aerial Ace, Swift…) skip all of it.
function accuracyOf(mv, C) {
  if (C.A.has('No Guard') || mv.is.neverMisses) return 100;
  let acc = mv.acc + 5 * (+S.lens || 0);
  if (C.A.has('Hustle') && mv.cat === 0) acc *= 0.8;
  if (C.A.has('Compound Eyes')) acc *= 1.3;
  if (C.A.has('Victory Star')) acc *= 1.1;
  return Math.min(100, acc);
}

// Its crit chance: by stage 1/24, 1/8, 1/2, then always
function critChance(mv, C) {
  const stage = (mv.is.highCrit ? 1 : 0) + (+S.crit || 0) + (C.A.has('Super Luck') ? 1 : 0);
  return mv.is.alwaysCrits ? 1 : [1 / 24, 1 / 8, 1 / 2, 1][Math.min(3, stage)];
}

// Its priority, and pw: the share of uses that get it (Gale Wings only works at full HP)
function priorityOf(mv, type, C) {
  let pri = mv.pri || 0, pw = pri > 0 ? 1 : 0;
  if (C.A.has('Triage') && mv.drain) { pri += 3; pw = 1; }
  if (C.A.has('Gale Wings') && type === 'Flying' && pri <= 0) { pri += 1; pw = 0.5; }
  // Quick Draw: 30% of the time you move first among moves of your priority (not priority itself)
  if (C.A.has('Quick Draw') && pri === 0 && mv.cat !== 2) pw = 0.3;
  return {pri, pw};
}

// Statuses its hits can cause: [one of these, chance], the move's own and your ability's
function statusesOf(mv, C) {
  const st = (mv.sts || []).filter(() => !(mv.mch > 0 && C.A.has('Sheer Force')))
    .map(([kinds, c]) => [kinds, Math.min(1, c / 100 * (mv.mch > 0 && C.A.has('Serene Grace') ? 2 : 1))]);
  // Toxic Chain, Poison Touch (contact moves), Stench (moves that don't already flinch): Sheer Force doesn't stop these
  for (const a of C.A) {
    const hs = HIT_STATUS_AB[a];
    if (hs && mv.cat !== 2 && (!hs[2] || mv.is.contact) && !(a === 'Stench' && st.some(([k]) => k.includes('flinch')))) st.push([hs[0], hs[1]]);
  }
  // Each strike has its own chance
  const n = strikesOf(mv, C).length;
  return n > 1 ? st.map(([ks, c]) => [ks, 1 - (1 - c) ** n]) : st;
}

// The move as you use it: final type, STAB, and k, a power index (1 = neutral 80-power hit)
function eff(mv, C) {
  // Long Reach: your moves don't make contact
  if (C.A.has('Long Reach') && mv.is.contact) mv = {...mv, is: {...mv.is, contact: false}};
  const {type, before, pm} = moveType(mv, C), acc = accuracyOf(mv, C), pc = critChance(mv, C), se = sideEffects(mv, C);
  // Tera Blast never gets the Tera STAB: that comes with any Tera type, so it isn't what Tera Blast's type adds
  const stab = stabOf(type, mv.name === 'Tera Blast' ? {...C, tera: ''} : C);
  // Foul Play's is the target's: see foeAttack
  const stat = (mv.is.higherAttack || mv.is.foulPlay ? C.top : C[attackStat(mv, C)]) / C.top;
  const crit = 1 + pc * (C.A.has('Sniper') ? 1.25 : 0.5); // ×1.5 damage, ×2.25 with Sniper
  // A miss wastes the turn and gives the target a free hit, so it costs more than the damage it skips:
  // on top of expected hits, the chance the first hit lands counts again at power 0.5 (70% -> 0.59 overall).
  const sl = C.A.has('Skill Link'), hf = hitFactor(mv, acc / 100, sl) * Math.min(1, acc / 100) ** 0.5;
  // ng: gain against a target with No Guard, which makes every move hit it too
  return {...mv, raw: mv.raw || mv, strikes: strikesOf(mv, C), type, mvType: mv.type, stab, pacc: acc, pc, crit, ...priorityOf(mv, type, C), st: statusesOf(mv, C),
    tf: se.time / Math.min(1, acc / 100) ** 1.5, fx: se.notes, ob: se.ob || 1, ub: se.ub || null, uhp: se.ub ? se.uhp : 0, hf, xt: se.xt, xd: se.xd, drop: se.drop, hp: se.hp, ng: hf > 0 ? hitFactor(mv, 1, sl) / hf : 1,
    k: mv.power / 80 * pm * powerMult(mv, type, before, C) * crit * hf * stat * se.x};
}

// Weather Ball and Terrain Pulse double to 100 power in weather or terrain, which is past Technician's 60 and undoes
// an ability's change of type
const fieldPower = (e, C) => 2 / (C.A.has('Technician') ? 1.5 : 1) / (e.type !== e.mvType && e.type !== 'Normal' ? 1.2 : 1);

// The move as used in weather w: Fire/Water ×1.5/×0.5 (failing in heavy rain / harsh sun), Weather Ball's type
// and power, weather accuracy (Thunder, Hurricane, Blizzard, the Storms), Solar Beam / Electro Shot charging,
// and your ability's weather boosts. Then terrain (w's part after '|'), if any: see inTerrain.
function inWeather(e, C, w) {
  const b = wBase(w), tr = terrOf(w);
  if (!b) return tr ? inTerrain(e, C, tr) : e;
  const heavy = w.split('|')[0].endsWith('!');
  let type = e.type, stab = e.stab, k = e.k, tf = e.tf;
  if (e.is.weatherBall) {
    type = WEATHER_BALL[b]; stab = stabOf(type, C); k *= fieldPower(e, C);
  }
  if (type === 'Fire') k *= b === 'sun' ? 1.5 : b === 'rain' ? (heavy ? 0 : 0.5) : 1;
  if (type === 'Water') k *= b === 'rain' ? 1.5 : b === 'sun' ? (heavy ? 0 : e.is.hydroSteam ? 1.5 : 0.5) : 1;
  const acc = e.is.thunder ? (b === 'rain' ? 100 : b === 'sun' ? 50 : 0)
    : (e.is.storm && b === 'rain') || (e.is.blizzard && (b === 'hail' || b === 'snow')) ? 100 : 0;
  if (acc && !C.A.has('No Guard') && e.hf > 0) { k *= hitFactor(e, acc / 100, false) * (acc / 100) ** 0.5 / e.hf; tf *= (Math.min(1, e.pacc / 100) / (acc / 100)) ** 1.5; }
  if (e.is.solar) { k *= b === 'sun' ? 2 : 0.5; if (b === 'sun') tf /= 2; }
  if (e.is.electroShot && b === 'rain') { k *= 2; tf /= 2; }
  const stat = attackStat(e, C);
  if (b === 'sand' && C.A.has('Sand Force') && ['Rock', 'Ground', 'Steel'].includes(type)) k *= 1.3;
  if (b === 'sun') {
    if (C.A.has('Solar Power') && stat === 'sa') k *= 1.5;
    if (C.A.has('Orichalcum Pulse') && stat === 'at') k *= 4 / 3;
    if (C.A.has('Flower Gift') && stat === 'at') k *= 1.5;
    if (C.A.has('Protosynthesis') && C.proto === stat) k *= 1.3;
  }
  const out = {...e, type, stab, k, tf};
  return tr ? inTerrain(out, C, tr) : out;
}

// The move as used in your terrain tr. If you're grounded (not Flying, no Levitate): Electric, Grass and Psychic
// moves ×1.3 in their terrain, Terrain Pulse's type and double power, Expanding Force and Psyblade ×1.5, Grassy
// Glide's priority. Hadron Engine (Sp. Atk ×4/3) and Quark Drive (highest stat ×1.3) need only the terrain.
// Effects that depend on the target being grounded are per target, in extra().
function inTerrain(e, C, tr) {
  let type = e.type, stab = e.stab, k = e.k, pri = e.pri, pw = e.pw;
  const stat = attackStat(e, C);
  if (C.gnd) {
    if (e.name === 'Terrain Pulse') {
      type = TERRAIN_TYPE[tr]; stab = stabOf(type, C); k *= fieldPower(e, C);
    }
    if (TERRAIN_BOOST[tr] === type) k *= 1.3;
    if ((e.name === 'Expanding Force' && tr === 'psychic') || (e.name === 'Psyblade' && tr === 'electric')) k *= 1.5;
    if (e.name === 'Grassy Glide' && tr === 'grassy' && pri <= 0) { pri += 1; pw = 1; }
  }
  if (tr === 'electric') {
    if (C.A.has('Hadron Engine') && stat === 'sa') k *= 4 / 3;
    if (C.A.has('Quark Drive') && C.proto === stat) k *= 1.3;
  }
  return {...e, type, stab, k, pri, pw, terr: tr};
}

// HP a healing move gives back each use, as a share of yours. Strength Sap heals by the target's Attack (level 100
// stats, average IVs) relative to your HP, plus 0.1 for the −1 Attack on a physical attacker; Liquid Ooze turns it
// into damage. Wish lands a turn late; Rest's sleep costs two turns.
function healOf(m, C, w, r) {
  const h = m.heal, b = wBase(w);
  let v = typeof h === 'number' ? h : h === 'sun' ? (b === 'sun' ? 2 / 3 : b ? 0.25 : 0.5) : h === 'sand' ? (b === 'sand' ? 2 / 3 : 0.5)
    : h === 'wish' ? 0.35 : h === 'rest' ? 0.2 : 0, bonus = 0;
  if (h === 'sap') {
    const at = r.m.at, sa = r.m.sa, hp = C.m.hp;
    v = (2 * at + 20) / (2 * hp + 125);
    if (!C.mold && r.abs.includes('Liquid Ooze')) return C.A.has('Magic Guard') ? 0 : -Math.min(1, v);
    if (at >= sa) bonus = 0.1;
  }
  return Math.min(1, (C.A.has('Triage') ? v * 1.15 : v) + bonus);
}

// Type-level multiplier against one target: effectiveness × STAB × both sides' abilities.
function mult(e, r, C) {
  const types = r.m.t, abs = r.abs;
  let te = 1;
  for (const d of types) {
    let x = CH[d][e.type];
    if (e.is.freezeDry && d === 'Water') x = 2;
    if (e.is.hitsFlying && d === 'Flying') x = 1;
    if (e.is.flyingPress) x *= CH[d].Flying;
    if (d === 'Ghost' && (e.type === 'Normal' || e.type === 'Fighting') && (C.A.has('Scrappy') || C.A.has("Mind's Eye"))) x = 1;
    // Delta Stream's strong winds: nothing is super effective on the Flying type
    if (d === 'Flying' && x > 1 && abs.includes('Delta Stream')) x = 1;
    te *= x;
  }
  // The target's heavy rain / harsh sun (Mold Breaker doesn't get past weather): Fire / Water moves fail, the other ×1.5
  if (abs.includes('Primordial Sea')) { if (e.type === 'Fire') return 0; if (e.type === 'Water') te *= 1.5; }
  if (abs.includes('Desolate Land')) { if (e.type === 'Water') return 0; if (e.type === 'Fire') te *= 1.5; }
  let x = te * e.stab;
  if (C.A.has('Tinted Lens') && te > 0 && te < 1) x *= 2;
  if (e.is.superBonus && te >= 2) x *= 4 / 3;
  if (C.A.has('Neuroforce') && te >= 2) x *= 1.25;
  if (!C.mold && !e.is.ignoresAbilities) for (const ab of abs) {
    if (ab === 'Wonder Guard' && te <= 1) return 0;
    if (IMM[ab] === e.type && !(ab === 'Levitate' && e.is.hitsFlying)) return 0;
    if ((ab === 'Bulletproof' && e.is.ball) || (ab === 'Soundproof' && e.is.sound) || (ab === 'Wind Rider' && e.is.wind)) return 0;
    if (HALF[ab] && HALF[ab].includes(e.type)) x *= 0.5;
    if (ab === 'Dry Skin' && e.type === 'Fire') x *= 1.25;
    if (ab === 'Fluffy') { if (e.type === 'Fire') x *= 2; if (e.is.contact) x *= 0.5; }
    if (ab === 'Ice Scales' && e.cat === 1) x *= 0.5;
    if (ab === 'Fur Coat' && e.cat === 0) x *= 0.5;
    if (ab === 'Punk Rock' && e.is.sound) x *= 0.5;
    if (FILTER.has(ab) && te > 1) x *= 0.75;
    if (PRIO_BLOCK.has(ab) && e.pw === 1) return 0;
  }
  return x;
}

// Chance to move first, from base Speeds (yours as speedAgainst gives it): IVs and natures spread a stat by about ±10%, so a gap of
// ~8 base points is roughly 3:1.
const pFirst = (a, b) => 1 / (1 + Math.exp(-(a - b) / 8)), outspeeds = (r, C) => firstOf(C.sps, r.m.sp);
// The same over the kinds of fight, for your Speed in each (sps) at a stat stage
const firstOf = (sps, foe, stage = 0) => sps.reduce((t, sp) => t + pFirst(sp * stageMult(stage), foe), 0) / sps.length;
// How often you move first with attack e, given how often you would by Speed (pf): its priority, then Speed
const firstWith = (e, pf) => e.pri < 0 ? 0 : (e.pw || 0) + (1 - (e.pw || 0)) * pf;
// Target r's abilities that still work against move e: Mold Breaker and a few moves ignore most of them
const workingAbs = (e, r, C) => C.mold || e.is.ignoresAbilities ? r.abs.filter(a => UNIGNORABLE.has(a)) : r.abs;

// Per-target value beyond type effectiveness: speed-dependent effects, draining, statuses, crit blocks.
// Kept apart from mult() so "walled" stays a statement about type matchups.
function extra(e, r, C) {
  const abs = workingAbs(e, r, C);
  let x = S.pool === 'one' ? defFactor(e, r.m, C) : 1;
  if (e.ng > 1 && abs.includes('No Guard')) x *= e.ng;
  if (e.crit && (abs.includes('Battle Armor') || abs.includes('Shell Armor'))) x /= e.crit;
  const pf = firstWith(e, outspeeds(r, C));
  x *= situationalPower(e, r, C, pf);
  // Multiscale / Shadow Shield halve hits at full HP: about 60% of the hits you open with; a multi-hit move
  // takes the halving on its first hit only
  if (abs.includes('Multiscale') || abs.includes('Shadow Shield')) x *= 1 - 0.3 * (e.strikes.length > 1 ? e.strikes[0] : 1 / Math.max(1, e.hits));
  // Analytic: ×1.3 when you move last (priority aside, by Speed against this target)
  if (C.A.has('Analytic') && e.pri <= 0) x *= 1 + 0.3 * (e.pri < 0 ? 1 : 1 - pf);
  // Your terrain, on grounded targets (not Flying, no Levitate): Rising Voltage doubles in Electric Terrain, Misty
  // Terrain halves Dragon moves, Grassy Terrain halves Earthquake, Bulldoze and Magnitude, and Psychic Terrain
  // stops priority moves (on the share of uses that have priority)
  if (e.terr && grounded(r)) {
    if (e.terr === 'electric' && e.name === 'Rising Voltage') x *= 2;
    if (e.terr === 'misty' && e.type === 'Dragon') x *= 0.5;
    if (e.terr === 'grassy' && GRASSY_HALF.has(e.name)) x *= 0.5;
    if (e.terr === 'psychic' && e.pri > 0) x *= 1 - e.pw;
  }
  // Contact punished: Flame Body and the like have a 30% chance of a status, unless you're immune or already have one (an orb's)
  if (e.is.contact) {
    for (const a of abs) {
      const cs = CONTACT_STATUS[a];
      if (cs && !C.orb && ![...C.A].some(b => ORB_AB[b])) {
        const cost = cs.reduce((t, k) => t + (C.types.some(ty => (TYPE_SAFE[k] || []).includes(ty)) || [...C.A].some(b => (AB_SAFE[b] || []).includes(k))
          || (a === 'Effect Spore' && C.types.includes('Grass')) ? 0 : k === 'brn' && e.cat === 0 ? 0.25 : STATUS_COST[k]), 0) / cs.length;
        x *= 1 - (1 - 0.7 ** e.strikes.length) * cost;
      }
    }
  }
  // Stat drops on the target: blocked by Clear Body and the like (Big Pecks: Defense), and Defiant / Competitive
  // answer them with +2 Attack / Sp. Atk
  if (e.xt !== 1 && abs.some(a => DROP_BLOCK.has(a))) x /= e.xt;
  else if (e.xd !== 1 && abs.includes('Big Pecks')) x /= e.xd;
  if (e.drop && abs.some(a => DROP_PUNISH.has(a))) x *= 1 - 0.15 * e.drop;
  return x;
}

// ---- Your HP
// How long you last is played out turn by turn: you start at full HP and make attacks until you faint, are forced out
// (4% a turn) or reach the next party heal (every 10 waves). Each turn the enemy may hit you; draining attacks give HP
// back, up to full; and a healing move is used at the HP where it lets you make the most attacks, as a turn that isn't one.
// What a set loses is counted in hits: HIT_HP is the share of a median Pokémon's HP a neutral 80-power same-type hit
// takes, by the damage formula, from an average fully evolved Pokémon: 0.25 in the wild, 0.33 from a trainer's.
// FAINT: for the timeline only (boostEnd), your chance of fainting in a turn for each full HP bar lost a turn.
const HIT = {wild: 0.25, tough: 0.33, one: 0.33}, HIT_HP = () => avgFights(k => HIT[k]), FAINT = 0.5;
// Party heals come every 10 enemies. How many turns that is goes by the species' pace (its higher attack with a nature that
// raises it, set by ctx()), not by how hard you hit: or a worse nature or ability would seem to keep you in longer
let PACE = null;
const partyTurns = () => 10 * avgFights(k => PACE[k]);
// The attacks you make, worked out once for a grid of HP lost a turn, HP drained a turn and healing move strength
// (shares of your HP), for each number of attacks to the next party heal
const LOSS = [0, 0.02, 0.05, 0.08, 0.12, 0.16, 0.2, 0.25, 0.31, 0.38, 0.48, 0.62, 0.85], GAIN = [0, 0.05, 0.1, 0.15, 0.22, 0.32, 0.5], HEALS = [0, 0.2, 0.35, 0.5, 0.67, 0.85, 1];
const LIFE_N = 40, HP_N = 24;
// Hits come on 65% of attacking turns (the rest you knock it out first), and every healing turn, and vary in size
const HIT_ODDS = 0.65, HIT_SIZES = [[0.5, 0.3], [0.95, 0.4], [1.57, 0.3]];
let lifeAt = '', lifeNow = null;
// Your abilities that work at full HP: Multiscale and the like halve the hit, Sturdy leaves you standing. Set by ctx().
const FULL_HP_AB = {Multiscale: 'half', 'Shadow Shield': 'half', 'Tera Shell': 'half', Sturdy: 'sturdy'}, lifeGrids = {};
let lifeRule = '';
// Potions from the shop between waves: two Hyper Potions between party heals, each giving back half your HP (no turn
// spent), used after a knockout (about 5 turns in 8) at the HP where they help most
const POTIONS = 2, POTION_HP = 0.5, KO_ODDS = 0.625;
function lifeTable(rule) {
  // HP left after a hit of size h
  const after = (hp, h) => hp < 1 || !rule ? hp - h : rule === 'half' ? hp - h / 2 : Math.max(hp - h, 1 / HP_N);
  const at = (V, hp) => { if (hp <= 1e-9) return 0; const x = Math.min(HP_N, hp * HP_N), j = Math.min(HP_N - 1, x | 0); return V[j] + (V[j + 1] - V[j]) * (x - j); };
  return LOSS.map(loss => GAIN.map(gain => HEALS.map(heal => {
    const out = new Float64Array(LIFE_N + 1), hit = loss / HIT_ODDS;
    // prev[u][j]: attacks still to come with u potions left, at HP j
    let prev = Array.from({length: POTIONS + 1}, () => new Float64Array(HP_N + 1));
    for (let n = 1; n <= LIFE_N; n++) {
      // With the chance to use a potion first
      const pot = prev.map((P, u) => u ? P.map((x, j) => j ? KO_ODDS * Math.max(x, at(prev[u - 1], Math.min(1, j / HP_N + POTION_HP))) + (1 - KO_ODDS) * x : 0) : P);
      prev = prev.map((P, u) => {
        const V = new Float64Array(HP_N + 1);
        for (let j = 1; j <= HP_N; j++) {
          const hp = Math.min(1, j / HP_N + gain), up = Math.min(1, j / HP_N + heal);
          let v = (1 - HIT_ODDS) * at(pot[u], hp), h = 0;
          for (const [z, p] of HIT_SIZES) { v += HIT_ODDS * p * at(pot[u], after(hp, hit * z)); if (heal) h += p * at(P, after(up, hit * z)); }
          V[j] = Math.max(1 + 0.96 * v, 0.96 * h);
        }
        return V;
      });
      out[n] = prev[POTIONS][HP_N];
    }
    return out;
  })));
}
const spot = (G, x) => { let j = 0; while (j < G.length - 2 && x > G[j + 1]) j++; return [j, Math.max(0, Math.min(1, (x - G[j]) / (G[j + 1] - G[j])))]; };
// lost: hits lost a turn (see HIT_HP); gain, heal: shares of your HP drained a turn, and healed by one use
function lifeWith(lost, gain, heal) {
  const n = Math.min(LIFE_N - 1e-6, partyTurns());
  if (n + lifeRule !== lifeAt) {
    const lifeGrid = lifeGrids[lifeRule] ??= lifeTable(lifeRule);
    const k = n | 0;
    lifeNow = lifeGrid.map(a => a.map(b => b.map(o => o[k] + (o[k + 1] - o[k]) * (n - k))));
    lifeAt = n + lifeRule;
  }
  const [a, x] = spot(LOSS, Math.max(0, lost * HIT_HP())), [b, y] = spot(GAIN, Math.max(0, gain)), [c, z] = spot(HEALS, Math.max(0, heal));
  const mix = (p, q, t) => p + (q - p) * t, L = lifeNow, line = (i, j) => mix(L[i][j][c], L[i][j][c + 1], z);
  return mix(mix(line(a, b), line(a, b + 1), y), mix(line(a + 1, b), line(a + 1, b + 1), y), x);
}
// Recoil and draining go by the damage done, which adds up to the target's HP however many turns that takes. So this gives
// [HP each use costs, HP each knockout costs, share of your HP each knockout drains].
// HP one use of attack e costs you against target r (negative: saves), y being its power index there
function moveHp(e, r, C, y) {
  if (!(y > 0)) return [0, 0, 0];
  const abs = workingAbs(e, r, C), guard = C.A.has('Magic Guard'), ooze = r.abs.includes('Liquid Ooze');
  // Damage done, as a share of your own HP
  const ratio = hp100(r.m.hp) / hp100(C.m.hp);
  const pf0 = outspeeds(r, C);
  let hp = e.hp || 0, ko = 0, gain = 0;
  if (e.recoil && !e.is.hpCost && !guard && !C.A.has('Rock Head')) ko += e.recoil * ratio / HIT_HP();
  // Sappy Seed's Leech Seed gives you what it takes, on each turn after it lands
  const seed = e.is.leechSeed ? dotsOn(e, r, C) : [];
  const heal = ((e.drain || 0) + (seed.length ? STATUS_CHIP.seed * seed[0][2] * avgFights(k => {
    const F = C.byFight.find(x => x.kind === k);
    return attacksWith(F.turnsBy(e)(F.phi(r) * y * e.tf) * e.tf, seed) - 1;
  }) : 0)) * ratio;
  if (heal && !ooze) gain = Math.min(1, heal);
  else if (heal && !guard) ko += heal / HIT_HP();
  // Statuses that keep the target from hurting you; a flinch stops its hit this turn if you moved first
  for (const [kinds, c] of e.st || []) for (const k of kinds) if (statusLands(k, e, r, C, abs))
    hp -= c / kinds.length * moreHits() / C.hb * (k === 'flinch' ? (e.pri < 0 ? 0 : pf0) : k === 'brn' ? 0.5 * physShare(r.m) : statusStop(k, r, C, pf0));
  // Rough Skin and Iron Barbs: 1/8 of your HP each hit
  if (e.is.contact && !guard && abs.some(a => CONTACT_HP.has(a))) hp += 0.125 / HIT_HP() * Math.min(5, e.hits === 3.1 && C.A.has('Skill Link') ? 5 : Math.max(e.hits, e.strikes.length));
  return [hp, ko, gain];
}

// ---- The target's condition
// Statuses and stat drops only matter if the target is still standing: on average each hit is followed by this many
// more turns against the same target, and as many hits came before it (1.5 hits each in the wild: a third of all hits
// are a second one). A boss with 3 or 4 health bars: about 1.
const moreHits = () => S.pool === 'one' ? 1 : (hitsPer() - 1) / hitsPer();
// Share of the target's HP a status takes each turn (bad poison: 1/16, then 2/16 and so on)
const STATUS_CHIP = {brn: 1 / 16, psn: 1 / 8, tox: 1 / 16, trap: 1 / 8, salt: 1 / 16, seed: 1 / 8};
const chipOf = (k, r) => k === 'salt' && r.m.t.some(t => t === 'Water' || t === 'Steel') ? 1 / 8 : STATUS_CHIP[k] || 0;
// Damage over time from attack e on target r, as a list of [status, its chip, the chance each use gives it]
const dotsFrom = e => e.is.leechSeed || (e.st || []).some(([ks]) => ks.some(k => STATUS_CHIP[k]));
function dotsOn(e, r, C) {
  const abs = workingAbs(e, r, C), hit = Math.min(1, e.pacc / 100), out = [];
  if (abs.includes('Magic Guard')) return out;
  if (e.is.leechSeed && !r.m.t.includes('Grass')) out.push(['seed', STATUS_CHIP.seed, hit]);
  for (const [ks, c] of e.st || []) for (const k of ks) if (STATUS_CHIP[k] && statusLands(k, e, r, C, abs)) out.push([k, chipOf(k, r), c * hit / ks.length]);
  return out;
}
// Attacks to knock out a target that takes h of them on their own, with damage over time (dots) adding to them, found in a
// few steps of Newton's method. A status from an attack starts hurting the turn after it lands; lead: 1 if it was on
// before the first attack. per: turns for each attack, 2 when you Protect in between.
function attacksWith(h, dots, lead = 0, per = 1) {
  if (!dots.length) return h;
  let a = h;
  for (let step = 1, n = 0; n < 8 && Math.abs(step) > 1e-3; n++) {
    const m = Math.max(0, per * a - 1 + lead);
    let over = a / h - 1, slope = 1 / h;
    for (const [k, chip, p] of dots) {
      // The turns it has been on, on average, and how fast that grows
      const q = 1 - p, left = q > 0 ? q ** m : 0, on = m - q * (1 - left) / p, grow = q > 0 ? 1 + q * left * Math.log(q) / p : 1;
      over += k === 'tox' ? chip * on * (on + 1) / 2 : chip * on;
      slope += per * grow * (k === 'tox' ? chip * (on + 0.5) : chip);
    }
    a -= step = over / slope;
  }
  return Math.max(1, a);
}
// Share of its later hits a status from an attack stops. Paralysis: 1 turn in 8, and half its Speed, which can save you
// the hit before the knockout. Sleep stops one turn (1 in 3) or two, freeze about as many, confusion hits itself a
// third of the time. The chance of each further turn is q.
function statusStop(k, r, C, pf0) {
  const q = moreHits() / (1 + moreHits());
  return k === 'par' ? 1 / 8 + (1 - q) * (firstOf(C.sps, r.m.sp / 2) - pf0) : k === 'slp' || k === 'frz' ? (1 - q) * (1 + 2 / 3 * q) : k === 'conf' ? 1 / 3 : 0;
}
// Whether status k takes on a target: its type, its abilities (abs) and your terrain (Misty blocks every status and
// confusion on grounded targets, Electric blocks sleep)
function statusLands(k, e, r, C, abs) {
  if (abs.some(a => (AB_SAFE[a] || []).includes(k))) return false;
  if (grounded(r) && ((e.terr === 'misty' && k !== 'flinch') || (e.terr === 'electric' && k === 'slp'))) return false;
  return !(TYPE_SAFE[k] && r.m.t.some(t => TYPE_SAFE[k].includes(t)) && !(C.A.has('Corrosion') && (k === 'psn' || k === 'tox')));
}
// A status move (Will-O-Wisp, Spore, Leech Seed) against target r: null if it can't work, else its status k, the chance it
// lands (p) and that it goes first (first), and what follows: dots, its damage over time; cut, the share of the target's
// damage it stops; faster, your chance of moving first afterwards. Compared with just attacking in total().
function ailmentOn(m, r, C) {
  const k = m.is.leechSeed ? 'seed' : m.sts[0][0][0], abs = workingAbs(m, r, C), has = a => abs.includes(a), T0 = r.m.t;
  const pf = outspeeds(r, C), quick = C.A.has('Prankster');
  if (has('Good as Gold') || has('Magic Bounce') || (quick && T0.includes('Dark'))) return null;
  if (m.is.powder && (T0.includes('Grass') || has('Overcoat')) || m.is.sound && has('Soundproof')) return null;
  if (m.is.typeImmune && T0.some(t => CH[t][m.type] === 0)) return null;
  if (k === 'seed' ? T0.includes('Grass') : !statusLands(k, {terr: terrOf(C.fld)}, r, C, abs.filter(a => a !== 'Shield Dust'))) return null;
  if (k !== 'seed' && has('Guts') || (k === 'psn' || k === 'tox') && has('Poison Heal')) return null;
  return {k, p: k === 'tox' && C.types.includes('Poison') ? 1 : accuracyOf(m, C) / 100, first: quick ? 1 : pf, late: m.name === 'Yawn' ? 1 : 0,
    dots: has('Magic Guard') ? [] : [[k, chipOf(k, r), 1]], cut: k === 'brn' ? 0.5 * physShare(r.m) : k === 'par' ? 1 / 8 : 0,
    faster: k === 'par' ? firstOf(C.sps, r.m.sp / 2) : 0,
    gain: k === 'seed' && !has('Magic Guard') && !has('Liquid Ooze') ? hp100(r.m.hp) / hp100(C.m.hp) : 0};
}
const grounded = r => !r.m.t.includes('Flying') && !r.abs.includes('Levitate');

// Moves whose power depends on the target or the situation, as PokeRogue has them (its VariablePowerAttrs). Each has
//  - label: what the page shows as its power
//  - power(t, C): its power against target t, or nothing to keep the listed one. Your Speed is counted at the target's level (speedAgainst), and weights are as listed; IVs blur speeds, so speed-based power is averaged over the
//    target ±10% by giving a list
//  - times(e, r, C, pf): or a multiplier on its power (pf: your chance of moving first)
// Lash Out, Stomping Tantrum, Temper Flare, Retaliate and Assurance aren't here: their conditions are rare or can't
// be planned, so they count at their listed power. So do Rollout, Ice Ball, Fury Cutter and Echoed Voice, which only
// grow if you use nothing else, and Crush Grip and the like, listed at their average power.
const spStat = b => 2 * b + 20, speeds = (t, C, g) => [0.9, 1, 1.1].map(k => g(spStat(t.sp) / spStat(C.sp), k));
const byWeight = {label: "varies, by the target's weight", power: t => 20 * (1 + [10, 25, 50, 100, 200].filter(w => t.wt >= w).length)};
const byWeightRatio = {label: 'varies, by how much heavier you are', power: (t, C) => {
  const rel = t.wt / C.m.wt * 100;
  return rel < 20.01 ? 120 : rel < 25.01 ? 100 : rel < 33.35 ? 80 : rel < 50.01 ? 60 : 40;
}};
const byTargetHp = {label: "varies, by the target's HP", power: () => null};
// Doubled on a target with one of these statuses: Comatose counts as asleep; otherwise the target is statused by an
// earlier hit, from this move's status chance or your ability's (Toxic Chain), unless it's immune. A status move in the
// set doubles them all (see prep).
const ifStatused = (label, kinds, comatose) => ({label, times: (e, r, C) => {
  if (comatose && r.abs.includes('Comatose')) return 2;
  const q = Math.min(1, (e.st || []).reduce((t, [ks, c]) => t + c * ks.filter(k => kinds.includes(k) && statusLands(k, e, r, C, r.abs)).length / ks.length, 0));
  return 1 + (1 - (1 - q) ** moreHits());
}, kinds, comatose});
const POWER_RULES = {
  'Gyro Ball': {label: 'varies, more against faster targets', power: (t, C) => speeds(t, C, (ratio, k) => Math.min(150, Math.floor(25 * ratio * k + 1)))},
  'Electro Ball': {label: 'varies, more against slower targets', power: (t, C) => speeds(t, C, (ratio, k) => { const q = ratio * k; return q <= 0.25 ? 150 : q <= 1 / 3 ? 120 : q <= 0.5 ? 80 : q <= 1 ? 60 : 40; })},
  'Low Kick': byWeight, 'Grass Knot': byWeight, 'Heavy Slam': byWeightRatio, 'Heat Crash': byWeightRatio,
  'Crush Grip': byTargetHp, 'Wring Out': byTargetHp, 'Hard Press': byTargetHp,
  Payback: {times: (e, r, C, pf) => 2 - pf},
  Hex: ifStatused('130 on a statused target', NONVOL, true), 'Infernal Parade': ifStatused('130 on a statused target', NONVOL),
  Venoshock: ifStatused('130 on a poisoned target', ['psn', 'tox']), 'Barb Barrage': ifStatused('120 on a poisoned target', ['psn', 'tox']),
  'Smelling Salts': ifStatused('140 on a paralyzed target', ['par']), 'Wake-Up Slap': ifStatused('140 on a sleeping target', ['slp'], true),
  // The target is under half HP on about 30% of hits (half against a boss, which has several health bars), as with
  // Crush Grip's 85%
  Brine: {label: '130 on a target under half HP', times: () => S.pool === 'one' ? 1.5 : 1.3},
  // Counted with about four held item stacks; most of a run's Pokémon hold more later on
  Acrobatics: {label: '110 with no held items, 11 less for each', times: () => 1.2},
  // PokeRogue counts every hit you take until you switch out or faint, across wild battles like your stat stages:
  // about 0.7 a turn (1 against a boss, which always survives to hit back) over the attacks before this one
  // (TL.before on average), plus this turn's if the target moves first
  'Rage Fist': {label: "+50 for each hit you've taken, up to 350", times: (e, r, C, pf) => 1 + Math.min(6, (S.pool === 'one' ? 1 : 0.7) * C.TL.before + (1 - pf))},
  // Faints in your party since the last trainer battle or new biome, about a quarter on average
  'Last Respects': {label: '+50 for each of your party that has fainted', times: () => 1.25},
};
// What a move's rule and its doubling conditions do to its power against one target
function situationalPower(e, r, C, pf) {
  let x = 1;
  if (e.is.doublesFirst) x *= 1 + pf; // Bolt Beak, Fishious Rend
  if (e.is.doublesIfHit) x *= 1.75; // Avalanche, Revenge move last, and the target usually attacked you
  const rule = POWER_RULES[e.name];
  if (!rule) return x;
  if (rule.times) return x * rule.times(e, r, C, pf);
  // Technician is counted on the resulting power: powerMult gave the listed power its ×1.5
  const p = rule.power(r.m, C) ?? e.power, tech = v => C.A.has('Technician') && v <= 60 ? 1.5 : 1;
  const list = Array.isArray(p) ? p : [p];
  return x * list.reduce((t, v) => t + v * tech(v), 0) / list.length / tech(e.power) / e.power;
}

// Against one target, the defense each move hits, relative to the target's average defense.
// Shell Side Arm takes whichever category would do more; Photon Geyser follows your higher attack
// (physical only if Attack is strictly higher, as in PokeRogue).
function defFactor(e, t, C) {
  const avg = (t.df + t.sd) / 2, P = avg / t.df, Sp = avg / t.sd;
  if (e.is.shellSideArm) return Math.max(C.at * P, C.sa * Sp) / C.top;
  if (e.is.higherAttack) return C.at > C.sa ? P : Sp;
  return e.cat === 0 || e.is.usesDefense || e.is.hitsDefense ? P : Sp;
}

function rowsFor() {
  if (S.pool === 'one') {
    const m = byName.get(key(S.target)) || byName.get(key(DEF.target));
    return abilityRows([m]);
  }
  const pool = S.pool === 'fe' ? mons.filter(m => m.fe) : S.pool === 'tough' ? mons.filter(m => m.b) : mons;
  return abilityRows(pool);
}
function abilityRows(pool) {
  const out = [];
  for (const m of pool) {
    const abs = S.defab === 'off' ? [] : [...new Set([m.a[0], m.a[1], S.defab === 'hid' ? m.a[2] : ''].filter(Boolean))];
    const extra = S.defpas && m.p ? [m.p] : [];
    if (!abs.length) out.push({m, abs: extra, w: 1});
    else for (const a of abs) out.push({m, abs: [a, ...extra], w: 1 / abs.length});
  }
  return out;
}

// The moves it can learn from the sources you've ticked. An egg move you don't have may still come another way, and the
// other way round
function movePool(C) {
  return C.m.l.filter(([i, s]) => learns(C.m, i, s)).map(([i, s]) => mkMove(i, s[0] === 'E' || S.src.includes(s[0]) ? s : 'E' + (C.m.e.indexOf(i) + 1)))
    .filter(m => m.name !== 'Curse' || !C.m.t.includes('Ghost'));
}
// ---- The timeline
// A stretch is the time from being sent out until PokeRogue resets your stat stages and the weather: the next trainer
// battle, mystery encounter or biome, or you fainting or being forced out. Boosts, weather, Moxie, Torch Song and Rage
// Fist all grow or run out along it.
// HITS: attacks each enemy takes in each kind of fight (for a single boss, each health bar).
// How many come from battleStats below, for your Pokémon against the targets picked.
let HITS = {wild: 1.5, tough: 2, one: 1};
// The kinds of fight a set is judged on: half wild stretches and half trainer fights, unless you've picked tougher
// targets. Each decides on its own whether setting up is worth it.
const fights = () => S.pool === 'tough' || S.pool === 'one' ? [S.pool] : ['wild', 'tough'];
const avgFights = g => fights().reduce((t, k) => t + g(k), 0) / fights().length;
const hitsPer = () => avgFights(k => HITS[k]);
// Worked out with PokeRogue's damage formula, at five points of a run. Levels: wild Pokémon are at the wave's base
// level, a trainer's average 1.17 times it and a boss 1.2 times; the level cap rises every 10 waves, and yours is the
// share of it (CAP_SHARE) you average over those 10, from one run played out with PokeRogue's experience rules. IVs: yours 28
// (eggs keep the better of two rolls, and the best you've had of a species counts: 28 on average after five eggs),
// wild random, and trainers' rolled from wave / 10 up.
const RUN_WAVES = [25, 55, 95, 145, 185], MY_IV = 28;
const baseLevel = w => 1 + w / 2 + (w / 25) ** 2, levelCap = w => Math.ceil(baseLevel(Math.ceil(w / 10) * 10) * 0.6) * 2 + 2;
const CAP_SHARE = {25: 0.88, 55: 0.96, 95: 0.98, 145: 0.99, 185: 0.99}, myLevel = w => levelCap(w) * CAP_SHARE[w];
const FOE = {wild: {lv: 1, iv: () => 15.5}, tough: {lv: 1.17, iv: w => (Math.floor(w / 10) + 31) / 2}, one: {lv: 1.2, iv: () => 15.5}};
// Your Speed against enemies in a kind of fight, as the base Speed one of them would need to match it: levels and IVs
// count, as in the damage formula. nature: 1.1, 1 or 0.9
const speedAgainst = (kind, base, nature) => RUN_WAVES.reduce((t, w) => t + (((2 * base + MY_IV) * myLevel(w) / 100 + 5) * nature - 5) * 50 / (baseLevel(w) * FOE[kind].lv) - FOE[kind].iv(w) / 2, 0) / RUN_WAVES.length;
// Target r's Attack against your best attacking stat top, over a run: Foul Play uses it instead of yours
function foeAttack(kind, r, top) {
  const foe = FOE[kind], at = r.m.at;
  return RUN_WAVES.reduce((t, w) => t + ((2 * at + foe.iv(w)) * baseLevel(w) * foe.lv / 100 + 5) / ((2 * top + MY_IV) * myLevel(w) / 100 + 5), 0) / RUN_WAVES.length
    * (r.abs.includes('Huge Power') || r.abs.includes('Pure Power') ? 2 : 1);
}
// How hard a best set's hits are (power index), by tenth of the targets: measured over 69 fully evolved Pokémon
const SET_HITS = [1.26, 1.72, 1.86, 2.06, 2.3, 2.46, 2.92, 3.47, 4.06, 5.94];
// A trainer's Pokémon with a second health bar: one or two in each Elite Four, Champion and evil boss team, about 1 in 8
const TWO_BARS = 1 / 8;
// For an attacking stat (top: base, with nature and abilities) and one kind of fight:
//  - phi(r): the share of target r's HP (of one health bar, for a single boss) that a hit of power index 1 takes
//  - hits: attacks a target takes, on average, from a best set at that stat
const battleMemo = new Map();
const TURN_STEP = 32, TURN_LOW = 5, TURN_N = 32 * 10, SPREAD = [-0.14, -0.09, -0.05, -0.015, 0.015, 0.05, 0.09, 0.14];
// Attacks to get through a boss's health bars, a hit taking the share h of one, when each comes as several strikes: what
// stops at the end of a bar is only that strike
function barsDown(h, strikes, bars) {
  const total = strikes.reduce((a, b) => a + b);
  let n = 0, down = 0, left = 1;
  while (down < bars) {
    n++;
    for (const y of strikes) {
      const over = h * y / total - left;
      if (over < -1e-9) { left = -over; continue; }
      down += 1 + (over >= 2 ? Math.floor(Math.log2(over)) : 0); left = 1;
    }
  }
  return n;
}
function battleStats(kind, top, R, W, strikes) {
  const id = [kind, top, strikes.join(), S.pool, S.target, S.defab, S.defpas].join('|');
  if (battleMemo.has(id)) return battleMemo.get(id);
  const bars = kind === 'one' ? enemies('one').length : 1, foe = FOE[kind], memo = new Map();
  const shares = r => {
    if (memo.has(r.m)) return memo.get(r.m);
    const {hp, df, sd} = r.m, o = RUN_WAVES.map(w => {
      const me = myLevel(w), lv = baseLevel(w) * foe.lv, iv = foe.iv(w);
      const A = (2 * top + MY_IV) * me / 100 + 5, Df = (df + sd + iv) * lv / 100 + 5, H = (2 * hp + iv) * lv / 100 + lv + 10;
      return ((2 * me / 5 + 2) * 80 * A / Df / 50 + 2) * 0.925 / (H / bars);
    });
    o.avg = o.reduce((a, b) => a + b) / o.length;
    memo.set(r.m, o);
    return o;
  };
  let hits = 0;
  for (const r of R) for (const p of shares(r)) for (const y of SET_HITS) {
    const n = Math.min(8, Math.ceil(1 / (p * y)));
    hits += r.w * (kind === 'tough' ? n + TWO_BARS * Math.max(0, 2 - n) : n);
  }
  // turns(z): turns to knock out a target when a hit takes the share z of its HP (of one health bar, for a single
  // boss) on average: whole hits, averaged over the run and over damage rolls, IVs and natures
  const mid = shares({m: MED_MON}), turnsFor = parts => {
  const table = new Float64Array(TURN_N + 2);
  for (let j = 0; j < table.length; j++) {
    const z = 2 ** (j / TURN_STEP - TURN_LOW);
    for (const p of mid) for (const v of SPREAD) {
      const h = z * p / mid.avg * (1 + v);
      let n = Math.ceil(1 / h - 1e-9);
      // A hit stops at the end of a boss's health bar, unless what's left over is worth 2 more bars (it then breaks 1
      // more), 4 (2 more) and so on
      if (kind === 'one' && parts.length > 1) n = barsDown(h, parts, bars) / bars;
      else if (kind === 'one' && h >= 3) n = 1 / Math.min(bars, 1 + Math.floor(Math.log2(h - 1)));
      table[j] += (kind === 'tough' ? n + TWO_BARS * Math.max(0, 2 - n) : n) / mid.length / SPREAD.length;
    }
  }
  return z => { const x = Math.max(0, Math.min(TURN_N, (Math.log2(z) + TURN_LOW) * TURN_STEP)), j = x | 0; return table[j] + (table[j + 1] - table[j]) * (x - j); };
  };
  // turnsBy: the same for an attack by its strikes, which only matter to a boss's health bars
  const turns = turnsFor([1]), several = kind === 'one' && strikes.length > 1 ? turnsFor(strikes) : turns;
  const out = {turns, turnsBy: e => e.strikes.length > 1 ? several : turns, phi: r => shares(r).avg, hits: hits / W / RUN_WAVES.length / SET_HITS.length};
  if (battleMemo.size > 200) battleMemo.clear();
  battleMemo.set(id, out);
  return out;
}
// The chance a stretch has a 1st, 2nd, 3rd… enemy. Wild: worked out by the extractor from the encounter rules. Tough
// fights average 5.2 Pokémon: the rivals have 2, 3, 4, 5, 6 and 6, gym leaders 2 to 6 (4.8 on average), the evil team
// admins and bosses and the Elite Four and Champion 6. One target: a boss's health bars, 3 at level 100, 4 with a base
// stat total of 670+.
const bst = m => m.hp + m.at + m.df + m.sa + m.sd + m.sp;
function enemies(kind) {
  if (kind === 'tough') return [1, 1, 1, 1, 1, 0.2];
  if (kind === 'one') { const t = byName.get(key(S.target)) || byName.get(key(DEF.target)); return bst(t) >= 670 ? [1, 1, 1, 1] : [1, 1, 1]; }
  return D.wildWaves || [1, 0.8, 0.62, 0.48, 0.37, 0.27, 0.19, 0.12, 0.06];
}
const enemyCount = kind => enemies(kind).reduce((a, b) => a + b);
const boostWindow = () => avgFights(k => enemyCount(k) * HITS[k]);
// Each turn there's a chance you faint or are forced out: 4% plus 8% divided by your bulk (12% at median bulk; 8% to
// 20%). Status damage from an orb adds to the fainting part as in the HP system; Poison Heal takes off 4%.
const boostEnd = (hb, chip = 0) => 0.04 + Math.max(0, FAINT * (HIT_HP() * (1 - 0.5 / Math.max(1, hitsPer())) / hb + chip));
// T: attacks you get on average. before: how many came before one, on average. share(d): the share made in the first d
// turns.
function timeline(kind, hb, chip) {
  const E = enemies(kind), h = HITS[kind], p = boostEnd(hb, chip), q = [];
  for (let t = 0; t < E.length * h; t++) {
    // the average chance over attack t + 1 that there's still an enemy (attacks don't line up with enemies)
    let e = 0;
    for (let k = 0; k < E.length; k++) e += E[k] * Math.max(0, Math.min(t + 1, (k + 1) * h) - Math.max(t, k * h));
    q.push(e * (1 - p) ** t);
  }
  const T = q.reduce((a, b) => a + b), share = d => q.reduce((a, x, t) => a + x * Math.max(0, Math.min(1, d - t)), 0) / T;
  // odds: the share of your attacks that are the 1st, 2nd, 3rd… of a stretch
  return {T, share, odds: q.map(x => x / T), before: q.reduce((a, x, t) => a + x * t, 0) / T};
}
const boostWhy = () => S.pool === 'tough' ? 'the rest of the trainer\'s team' : S.pool === 'one' ? 'one attack per health bar' : 'a wild stretch, before the next trainer battle, mystery encounter or new biome, or the rest of a trainer\'s team,';
// Share of attacks made Terastallized. PokeRogue allows one Tera every 10 waves, lasting until the next trainer
// battle or biome: against wild targets, about one boost window in each 10 waves, a third of attacks. Against
// one Pokémon you'd save it for that fight. Tough fights: Classic gives the Tera Orb for the wave-95 rival, and
// without it Tera doesn't matter, so only the 14 fights after it count: the rivals at 145 and 195 and three gym
// leaders get one each, the admin and boss at 114 and 115 share one (with the wave-120 gym when gyms fall on
// X0), as do 164 and 165 and the five Elite Four and Champion fights: 7 to 8 Teras over 14 fights, about half.
// A picked Tera type and Tera Blast's suggested types both count this way.
const teraShare = () => avgFights(k => ({wild: 1 / 3, tough: 0.5, one: 1})[k]);
const teraShareLabel = () => ({1: 'every attack', 0.5: 'half of attacks'})[teraShare()] || `${Math.round(teraShare() * 100)}% of attacks`;
// One target, or a trainer's team: hazards stay up for most of it, and items are nearly certain
const catOK = m => m.cat === 2 || S.cat === 'auto' || (S.cat === 'phys' ? m.cat === 0 : m.cat === 1);

// Entry hazards. In PokeRogue they stay up on the enemy side across wild battles until a trainer battle or a new biome,
// so later targets arrive chipped and every move gains. Set on the first enemy of a stretch, they meet all the ones
// after it (see enemies); a single boss is already in. Spikes stack: each hit of Ceaseless Edge adds a layer, up to 3,
// counted as one for each enemy before (with Multi Lens, one a strike).
const SPIKES_CHIP = [0, 1 / 8, 1 / 6, 1 / 4];
function hazardOf(mv, C) {
  if (C.A.has('Sheer Force') && mv.mch > 0) return '';
  return mv.is.stealthRock ? 'S' : mv.is.spikes ? (mv.cat === 2 ? 'U' : 'T') : '';
}
function hazardTable(R, C) {
  // What a chip of chip(k) of its HP, on the (k + 1)th enemy, multiplies your damage by: the average over a stretch
  const gain = chip => 2 ** avgFights(kind => kind === 'one' ? 0 : enemies(kind).reduce((t, p, k) => t - (k && p * Math.log2(1 - chip(k))), 0) / enemyCount(kind));
  const T = gain(k => SPIKES_CHIP[Math.min(3, k * lensStrikes(C).length)]), U = gain(() => SPIKES_CHIP[1]), rock = {};
  const over = (r, g) => r.abs.includes('Magic Guard') ? 1 : g, ground = (r, g) => over(r, r.m.t.includes('Flying') || r.abs.includes('Levitate') ? 1 : g);
  const rockOn = r => { const x = Math.min(0.5, 0.125 * r.m.t.reduce((p, d) => p * CH[d].Rock, 1)); return rock[x] ??= gain(() => x); };
  // S: Stealth Rock, T: Spikes from an attack, U: Spikes itself, used once for one layer
  return {S: Float64Array.from(R, r => over(r, rockOn(r))), T: Float64Array.from(R, r => ground(r, T)), U: Float64Array.from(R, r => ground(r, U))};
}

// Screens set by an attack (Baddy Bad: Reflect, Glitzy Glow: Light Screen), from PokeRogue's rules: 5 turns
// counting the one it's used on, and using it again while it's up doesn't refresh it, so keeping it up takes one
// attack in 5 and covers 5 enemy turns if you move first, 4 if not. It carries across wild battles and resets when
// boosts do. It halves physical (Reflect) or special (Light Screen) damage, ×⅔ in double battles (about 1 in 8);
// crits (1 in 24, ×1.5) and Infiltrator go through it.
const SCREEN_CUT = (() => { const c = 1 / 24, s = 7 / 8 / 2 + 1 / 8 * 2 / 3; return ((1 - c) * s + 1.5 * c) / (1 - c + 1.5 * c); })();
const screenOf = m => m.cat === 2 ? '' : m.is.reflect ? 'd' : m.is.lightScreen ? 'f' : '';
// Share of a target's hits that are physical, from its attacking stats
const physShare = m => 1 / (1 + (m.sa / m.at) ** 3);
// The share of a target's damage a screen saves you, on the share of turns it's up
function screenCut(m, r, C) {
  const k = screenOf(m);
  if (!k || r.abs.includes('Infiltrator')) return 0;
  const p = physShare(r.m), up = (4 + outspeeds(r, C)) / 5 * m.pacc / 100;
  return up * (k === 'd' ? p : 1 - p) * (1 - SCREEN_CUT);
}

// only: the keys of a set, to get just its score ({abs}), many times faster than looking for sets
function compute(only) {
  const C = ctx(), R = rowsFor(), W = R.reduce((s, r) => s + r.w, 0);
  const pool = movePool(C), HZ = hazardTable(R, C);
  const byKey = new Map(pool.map(m => [m.key, m])), pinned = S.pin.map(k => byKey.get(k)).filter(Boolean).map(m => eff(m, C));
  // A weather ability makes weather moves pointless (or, against harsh sun / heavy rain, failing)
  // Not Terastallized: Tera Blast is tried in each Tera type it would add coverage in (keys like m123:Fire), so
  // the ranking shows its best type; adding one picks that Tera type. Left out: your own types, and types you
  // have a decent move of (at least 75% of Tera Blast's power × accuracy, with your stat and its drawbacks),
  // since Terastallizing into either boosts those moves too, and they hit that type without the Tera.
  const tbMove = pool.find(m => m.name === 'Tera Blast'), tbK = tbMove ? eff(tbMove, C).k : 0;
  const decent = new Set(pool.filter(m => m.cat !== 2 && m !== tbMove && catOK(m)).map(m => eff(m, C)).filter(e => e.k >= 0.75 * tbK).map(e => e.type));
  const teraAs = (m, t) => ({...eff(m, {...C, tera: t}), key: m.key + ':' + t, name: `Tera Blast (${t})`, teraT: t, plain: eff(m, C)});
  const teraVariants = m => !C.tera && m.name === 'Tera Blast' ? ORDER.filter(t => !S.stab.includes(t) && !decent.has(t)).map(t => teraAs(m, t)) : [eff(m, C)];
  // Every move that could be in a set, worked out once; sets are lists of indices into all. Moves you've added come
  // first. Tera Blast is also tried as a plain Normal move when that's STAB.
  const others = pool.filter(m => !S.pin.includes(m.key) && catOK(m) && !(C.wx && m.weather)).flatMap(teraVariants);
  if (tbMove && !C.tera && S.stab.includes('Normal') && !S.pin.includes(tbMove.key) && catOK(tbMove)) others.push({...eff(tbMove, C), plainTB: true});
  const given = only && only.map(k => { const [id, t] = k.split(':'), m = byKey.get(id); return t ? teraAs(m, t) : eff(m, C); });
  const all = (given || [...pinned, ...others]).map(e => ({...e, hz: hazardOf(e, C)})), idx = all.map((_, j) => j);
  const moveId = j => all[j].key.split(':')[0];
  const hzMul = (i, set) => { let x = 1; for (const h of set) x *= HZ[h][i]; return x; };
  // Hits are kept apart by the stat they use (Attack, Sp. Atk, Defense for Body Press, or whichever attack
  // stat is higher with boosts: Photon Geyser, Tera Blast, Shell Side Arm), so boosts multiply the right ones
  // Stored Power and Power Trip (4: physical, 5: special) also gain 20 power for each positive stage
  // (6: Foul Play, which your boosts don't help)
  const skOf = m => m.is.foulPlay ? 6 : m.is.stagePower ? (m.cat === 0 ? 4 : 5) : m.is.usesDefense ? 2 : m.is.higherAttack ? 3 : m.cat === 0 ? 0 : 1;
  const N = R.length;
  // Weathers in play: none, the ability's, and any a weather move could set. Hits are worked out in each.
  const WS = [...new Set(['', C.fld, ...all.map(m => m.weather ? m.weather + (C.tr ? '|' + C.tr : '') : '')])];
  // With a Tera type picked, attacks are worked out both Terastallized and not (C0), and mixed by teraShare()
  const teraOn = !!C.tera, C0 = {...C, tera: ''}, offOf = m => teraOn ? eff(m.raw, C0) : m;
  const scrArr = m => Float64Array.from(R, r => screenCut(m, r, C));
  // Per target: Unaware ignores your stages. Damage taken a turn from each target, with a boost's Speed stage and its
  // cut to physical and special damage.
  const unaware = R.map(r => !C.mold && r.abs.includes('Unaware')), phys = R.map(r => physShare(r.m)), takenMemo = new Map();
  // By target: hit, what one of its hits costs you, and first, how often you move first
  const takenBy = fx => {
    const k = fx.st.e.toFixed(3) + '|' + fx.dm.map(x => x.toFixed(4)).join();
    let a = takenMemo.get(k);
    if (!a) takenMemo.set(k, a = {hit: Float64Array.from(R, (r, i) => phys[i] * fx.dm[0] / C.pb + (1 - phys[i]) * fx.dm[1] / C.sb), first: Float64Array.from(R, r => firstOf(C.sps, r.m.sp, fx.st.e))});
    return a;
  };
  // Each attack's hits on every target, by weather, and what else it does there (ub: it raises your Attack or Sp.
  // Atk; scr: the damage its screen saves). hp: the HP a use costs; pick: what that does to its worth when choosing
  // between attacks. null for status moves.
  const ci = all.map(c => {
    if (c.cat === 2) return null;
    const hits = m => { const o = {}; for (const w of WS) { const cw = inWeather(m, C, w), y = Float64Array.from(R, r => mult(cw, r, C) * cw.k * extra(cw, r, C)), mh = R.map((r, i) => moveHp(cw, r, C, y[i])), hp = Float64Array.from(mh, x => x[0] - (cw.uhp || 0)), koHp = Float64Array.from(mh, x => x[1]), gain = Float64Array.from(mh, x => x[2]); o[w] = {y, hp, koHp, gain, tf: cw.tf, e: cw, pick: hp.map((x, i) => { const pf = outspeeds(R[i], C); const ko = Math.min(1, C.phi(R[i]) * y[i] * cw.tf) / cw.tf; return Math.exp(-C.lam * (x + (cw.uhp || 0) + ko * (koHp[i] - (firstWith(cw, pf) - pf) / C.hb)) + C.lamGain * ko * gain[i]); })}; } return o; };
    // Hits out of Tera too: a Tera Blast variant's are Normal; with a Tera type picked, every move's
    return {a: hits(c), plain: c.plain ? hits(c.plain) : teraOn ? hits(offOf(c)) : null, variant: !!c.teraT, b: Float64Array.from(R, r => mult(c, r, C)), sk: skOf(c), ob: c.ob, ub: c.ub,
      scr: screenOf(c) ? scrArr(c) : null, rule: (POWER_RULES[c.name] || {}).kinds ? POWER_RULES[c.name] : null, m: c};
  });
  // HP each healing move gives back, averaged over the targets, by weather
  const healArr = new Map();
  for (const m of all.filter(isHeal)) {
    const o = {};
    for (const w of WS) o[w] = R.reduce((t, r) => t + r.w * healOf(m, C, w, r), 0) / W;
    healArr.set(m.key, o);
  }
  // Each status move against every target
  const ailArr = new Map(all.filter(isAil).map(m => [m.key, R.map(r => ailmentOn(m, r, C))]));
  // Protect and the like against each target: dots, the poison or burn a blocked contact move gives it
  // (the chance is per turn, blocking on half of them), and hit, what Spiky Shield does when it blocks one
  const guardArr = new Map(all.filter(isGuard).map(m => [m.key, R.map((r, i) => {
    const q = phys[i] * CONTACT_SHARE(), k = m.sts.length ? m.sts[0][0][0] : '', hurt = !r.abs.includes('Magic Guard');
    return {dots: k && hurt && q > 0 && statusLands(k, {terr: terrOf(C.fld)}, r, C, r.abs) ? [[k, chipOf(k, r), q / 2]] : [], hit: m.is.spiky && hurt ? q / 8 : 0};
  })]));
  // The chance an opening move makes each target flinch, and the HP its use costs apart from that
  const flinches = o => o.fl ??= Float64Array.from(R, r => (o.e.st || []).reduce((t, [ks, c]) => t + (ks.includes('flinch') && statusLands('flinch', o.e, r, C, r.abs) ? c / ks.length : 0), 0));
  const openHp = o => o.ohp ??= o.hp.map((x, i) => x + flinches(o)[i] * moreHits() / C.hb * outspeeds(R[i], C));
  // Each target's damage over time from an attack (its binding, poison and so on), or null if it has none
  const dots = o => o.dots !== undefined ? o.dots : o.dots = dotsFrom(o.e) ? R.map(r => dotsOn(o.e, r, C)) : null;
  // A set: its weather (the ability's, else its weather move's) and the share of attacks made in it. Ability
  // weather lasts 5 turns from switch-in; a move's leaves 4 attacks after the turn it takes.
  // The chance attack c, if it hits, statuses target i with one of these kinds
  const statusOdds = (c, kinds) => (c.odds ??= {})[kinds.join()] ??= Float64Array.from(R, r => Math.min(1, (c.m.st || []).reduce((t, [ks, p]) => t + p * ks.filter(k => kinds.includes(k) && statusLands(k, c.m, r, C, r.abs)).length / ks.length, 0)));
  // Hex and the like on a target that already has the status
  const doubled = c => c.twice ??= (() => {
    const own = statusOdds(c, c.rule.kinds), h = moreHits(), up = a => a && Object.fromEntries(Object.entries(a).map(([w, v]) => [w, {...v, memo: null, y: v.y.map((y, i) =>
      c.rule.comatose && R[i].abs.includes('Comatose') ? y : 2 * y / (2 - (1 - own[i]) ** h))}]));
    return {...c, a: up(c.a), plain: up(c.plain)};
  })();
  // F: C with one kind of fight's timeline
  const Fs = C.byFight.map(x => ({...C, ...x, ph: Float64Array.from(R, x.phi), foul: Float64Array.from(R, r => foeAttack(x.kind, r, C.top)),
    // How often it's your first turn of the wave when a target comes in: every wild one, but only a trainer's first
    fresh: x.kind === 'wild' ? 1 : 1 / enemyCount(x.kind),
    // The same when a setup, weather or hazard move takes the first turn of the stretch
    freshAfter: x.kind === 'wild' ? 1 - 1 / enemyCount(x.kind) : 0}));
  const prep = (J, F, always) => {
    const sup = J.filter(j => !ci[j]).map(j => all[j]), atk = J.filter(j => ci[j]).map(j => ci[j]);
    const boosts = sup.filter(isBoost), heals = sup.filter(isHeal).map(m => healArr.get(m.key));
    const wm = C.wx ? '' : (boosts.find(m => m.weather) || {}).weather || '';
    // uA: share in your abilities' field; uM: in your weather move's. With a terrain ability as well, the move's
    // weather is counted inside the terrain's window. Healing uses up about one of the 4 turns.
    // always: as if it were up on every attack (see adaptiveWeather)
    const uA = C.fld ? F.fldU : 0, uM = !wm ? 0 : always ? 1 : F.TL.share(heals.length ? 3.2 : 4);
    const segs = !wm ? [['', 1 - uA], [C.fld, uA]] : !C.tr ? [['', 1 - uM], [wm, uM]]
      : [['', 1 - Math.max(uA, uM)], [C.fld, Math.max(0, uA - uM)], [wm + '|' + C.tr, uM]];
    let parts = segs.filter(([, p]) => p > 1e-9).map(([w, p]) => ({w, p, fx: setupFx(boosts, F, w)}));
    // Tera Blast in a Tera type counts as Terastallized on the Tera share of attacks only
    if (teraOn || atk.some(c => c.variant)) { const t = teraShare(); parts = parts.flatMap(q => [{...q, p: q.p * t}, {...q, p: q.p * (1 - t), off: true}]).filter(q => q.p > 0); }
    let H = [...new Set(J.map(j => all[j].hz).filter(Boolean))];
    if (H.includes('T')) H = H.filter(h => h !== 'U');
    // A hazard move takes a turn a stretch, unless an attack sets the same one
    const hzm = sup.find(isHazard), lay = hzm && hzm.hz && !atk.some(c => c.m.hz === (hzm.hz === 'U' ? 'T' : hzm.hz)) ? F.hits / F.T : 0;
    const gm = sup.find(isGuard), guard = gm ? guardArr.get(gm.key) : null;
    // A status move, and your attacks once its status is on: Hex and the like double
    const am = sup.find(isAil), ail = am ? ailArr.get(am.key) : null, kind = am && !am.is.leechSeed ? am.sts[0][0][0] : '';
    // (not Wake-Up Slap or Smelling Salts, which cure it)
    const doubles = c => c.rule && c.rule.kinds.includes(kind) && !['Wake-Up Slap', 'Smelling Salts'].includes(c.m.name);
    const after = ail && atk.some(doubles) ? atk.map(c => doubles(c) ? doubled(c) : c) : null;
    // First Impression and Fake Out open a fight; the other attacks do the rest
    const open = atk.filter(c => c.m.is.opener), rest = atk.filter(c => !c.m.is.opener);
    if (open.length) atk.splice(0, atk.length, ...rest);
    const P = {F, atk, open, fresh: boosts.length || lay || (wm && !always) ? F.freshAfter : F.fresh, heals, parts, H, ail, after, lay, guard, boosts: boosts.length, ups: atk.filter(c => c.ub), u: wm ? uM : uA, wm};
    return P.ups.length ? buildUp(P) : P;
  };
  // The targets being scored: all of them, or a sample while searching
  let rows = R.map((_, i) => i), rowsW = W;
  // Your best attack on target i: hit is its power index there, atkOf the attack, used which stat-raising attack it is
  // (-1: another move). Attacks are compared with the HP they cost or save counted in, and a stat-raising one with its
  // bonus ob (the boost helps later hits).
  let used = -1, atkOf = null, hitTurns = 0;
  const stageOn = (c, i, fx) => unaware[i] || c.sk === 6 ? 1 : c.sk === 0 ? fx.ma : c.sk === 1 ? fx.ms : c.sk === 2 ? fx.md : c.sk === 3 ? fx.mh : c.sk === 4 ? fx.ma * (1 + fx.pos) : fx.ms * (1 + fx.pos);
  // Each attack's turns against every target (t, and lt in log₂; h leaves out its damage over time), and how good a pick it is there (z), for one kind of fight, field and
  // stat stage: worked out once and kept, as the search meets the same attacks over and over. Rows fill in when needed.
  const lineOf = (c, q, P) => {
    const F = P.F, o = (q.off && c.plain ? c.plain : c.a)[q.w], mul = stageOn(c, -1, q.fx), id = F.kind + P.H.join('') + mul.toFixed(5);
    const memo = o.memo ??= new Map();
    let L = memo.get(id);
    if (!L) {
      if (memo.size > 60) memo.clear();
      memo.set(id, L = {o, c, t: new Float64Array(N), h: new Float64Array(N), lt: new Float64Array(N), z: new Float64Array(N), y: new Float64Array(N), sets: new Set()});
    }
    if (!L.sets.has(rows)) {
      L.sets.add(rows);
      for (const i of rows) {
        if (L.t[i]) continue;
        const raw = o.y[i] * (unaware[i] ? 1 : mul) / (c.ub ? c.ob : 1), ph = F.ph[i] * (c.sk === 6 ? F.foul[i] : 1) * (P.H.length ? hzMul(i, P.H) : 1);
        // On a tie, the attack costing less HP, then the stronger one
        // h: without its damage over time. A boss already has the status on all but its first health bar
        L.h[i] = raw > 0 ? F.turnsBy(o.e)(ph * raw * o.tf) * o.tf : F.turns(0);
        L.t[i] = raw > 0 && dots(o) ? attacksWith(L.h[i], dots(o)[i], F.kind === 'one' ? 1 : 0) : L.h[i];
        L.lt[i] = Math.log2(L.t[i]);
        L.y[i] = 1e-3 * Math.log2(Math.max(raw, 0.125));
        L.z[i] = raw > 0 ? o.pick[i] / L.t[i] * (1 + 1e-4 * Math.min(20, raw)) : 0;
      }
    }
    return L;
  };
  const linesOf = (q, P, atk = P.atk) => { let b = -1; return atk.map(c => { const L = lineOf(c, q, P); return {L, b: c.ub ? ++b : -1, ob: c.ub ? c.ob ** P.keen : 1}; }); };
  const bestHit = (i, lines, F) => {
    let top = 0;
    used = -1; atkOf = null; hitTurns = F.turns(0);
    for (const x of lines) {
      const z = x.L.z[i] * x.ob;
      if (z > top) { top = z; hitTurns = x.L.t[i]; used = x.b; atkOf = x.L.o; }
    }
    return hitTurns;
  };
  const stageMults = fx => { fx.ma = atkV(fx.st.a); fx.ms = atkV(fx.st.s); fx.md = atkV(fx.st.d); fx.mh = Math.max(C.at * fx.ma, C.sa * fx.ms) / C.top; };
  // Stages from attacks that raise or lower your own stats (Torch Song, Close Combat). Each use adds to them, so like Moxie they
  // build up: with the attack used on a share u of targets, the nth attack of a stretch has had u × (n − 1) of them. They add to the boosting move's and your abilities'
  // stages, up to 6, and help every hit that uses the stat. It's used a little more than
  // where it hits hardest, for the boost (ob).
  // keen: how far to go out of your way for it (1: by what the boost is worth to one later stretch, 0: not at all). With
  // several strikes a use gives 2 or 3 stages, so you soon have enough: the best of a few is taken.
  const buildUp = P => {
    if (!P.ups.some(c => c.m.strikes.length > 1)) return builtUp({...P, keen: 1});
    return [1, 0.5, 0.25, 0].map(keen => builtUp({...P, keen})).map(t => [total(t), t]).sort((a, b) => b[0] - a[0])[0][1];
  };
  const builtUp = P => {
    const u = P.ups.map(() => 0);
    // held: against a single boss, the one each part uses. It's also what hits the boss in the score, or another attack
    // would get the boosts without the turns spent on them. With more enemies, boosts from one carry to the next
    const held = P.parts.map(q => {
      const on = new Int8Array(N).fill(-1);
      stageMults(q.fx);
      const lines = linesOf(q, P);
      for (const i of rows) { bestHit(i, lines, P.F); on[i] = used; if (used >= 0) u[used] += q.p * R[i].w / rowsW; }
      return on;
    });
    const up = k => u.reduce((s, x, b) => s + x * P.ups[b].ub[k], 0);
    return {...P, parts: P.parts.map((q, j) => {
      const st = {...q.fx.st}, dm = [...q.fx.dm];
      let pos = q.fx.pos;
      for (const k in st) {
        const by = up(k), v = by ? P.F.TL.odds.reduce((t, p, n) => t + p * clampStage(st[k] + by * n), 0) : st[k];
        if (k === 'd' || k === 'f') dm[k === 'd' ? 0 : 1] *= stageMult(st[k]) / stageMult(v);
        pos += Math.max(0, v) - Math.max(0, st[k]); st[k] = v;
      }
      return {...q, held: P.F.kind === 'one' ? held[j] : null, fx: {...q.fx, st, pos, dm}};
    })};
  };
  // Whether you'd get through a target that costs this much HP. If not, status moves and Protect only drag out a fight
  // you lose, so losing HP more slowly there isn't counted. A healing move
  // that gives back more (heals) than one of its hits takes can outlast it.
  const beats = (lost, hit, heals) => lost * HIT_HP() < 1 || heals > hit * HIT_HP();
  // Whether doing something else against a target pays: what it gains in turns (log₂), the HP a turn it saves and the HP a
  // turn it drains
  const pays = (turns, saved, drained) => turns + (C.lam * saved + C.lamGain * drained) / Math.LN2 > 0;
  // A set's value over the targets being scored (rows), as a sum of log₂ × weight:
  //  - the average log₂ of its best hit, each enemy also costing its share of the turns spent setting up
  //  - how long it lasts: the HP it loses a turn (damage taken, what its attacks cost or save, screens, setup turns,
  //    an orb) against what a healing move gives back
  // With an out object, the parts are left in it instead: dmg, hp, heal and t, the turns each target takes (setup aside)
  const total = (P, out) => {
    let dmg = 0, hp = 0, heal = 0, gain = 0;
    for (const q of P.parts) {
      let tt = 0;
      const fx = q.fx, tk = takenBy(fx), over = (out ? 0 : fx.n * P.F.hits / P.F.T) + P.lay, w0 = q.w;
      stageMults(fx);
      const lines = linesOf(q, P), n = lines.length, zs = lines.map(x => x.L.z), ys = lines.map(x => x.L.y), ts = lines.map(x => x.L.t), lts = lines.map(x => x.L.lt), obs = lines.map(x => x.ob), os = lines.map(x => x.L.o);
      // Moving first with each: always + bySpeed × your chance by Speed
      const always = os.map(o => o.e.pri < 0 ? 0 : o.e.pw || 0), bySpeed = os.map((o, k) => o.e.pri < 0 ? 0 : 1 - always[k]);
      const scr = lines.filter(x => x.L.c.scr).map(x => x.L), none = P.F.turns(0), {hit: tkHit, first} = tk, off = out ? out.t : null, ail = P.ail, later = ail && P.after ? linesOf(q, P, P.after) : null, opens = P.open.length ? P.open.map(c => lineOf(c, q, P)) : null;
      let d = 0, l = 0, got = 0, most = 0;
      for (const x of P.heals) most = Math.max(most, x[w0]);
      for (const i of rows) {
        let b = -1, top = 0;
        for (let k = 0; k < n; k++) { const z = zs[k][i] * obs[k]; if (z > top) { top = z; b = k; } }
        if (q.held && q.held[i] >= 0) b = lines.findIndex(x => x.b === q.held[i]);
        let hit = b < 0 ? none : ts[b][i], turns = hit + over, drained = b < 0 ? 0 : os[b].gain[i], seeded = 0;
        const w = R[i].w;
        const taken = Math.max(0, turns - (b < 0 ? 0 : always[b] + bySpeed[b] * first[i])) * tkHit[i];
        // Sets that knock out equally fast are told apart by how hard they hit, at a thousandth of the weight
        let v = -(b < 0 || over ? Math.log2(turns) : lts[b][i]) + (b < 0 ? -3e-3 : ys[b][i]), lost = b < 0 ? taken : taken + os[b].hp[i] * hit + os[b].koHp[i];
        // Opening with First Impression or Fake Out, then your best attack, where that beats using the best attack
        // throughout. It takes the share of the target's HP it would in its own turns to knock it out (tf), and ko is
        // the chance that's all of it. It goes first, and a flinch stops the target's hit that turn.
        let opened = false, done = false, hx = hit;
        if (opens && b >= 0) for (const L of opens) {
          const tf = L.t[i], u = P.fresh;
          if (!(L.z[i] > 0) || !u || opened) continue;
          const ko = Math.max(0, 2 - tf), uses = Math.max(1 - ko, hit * (1 - 1 / tf)), all = 1 + uses + over, f = always[b] + bySpeed[b] * first[i], fl = flinches(L.o)[i];
          const took = over + (1 - ko) * Math.max(0, 1 - fl + uses / Math.max(1e-9, 1 - ko) - f);
          const lost1 = took * tkHit[i] + os[b].hp[i] * uses + os[b].koHp[i] * uses / hit + L.o.koHp[i] / tf + openHp(L.o)[i], got1 = drained * uses / hit, cost = Math.log2(turns / all);
          if (pays(cost, lost / turns - lost1 / all, got1 / all - drained / turns)) {
            v += u * cost; lost += u * (lost1 - lost); drained += u * (got1 - drained); hit += u * (1 + uses - hit); turns += u * (all - turns);
            opened = true; done = u === 1;
          }
        }
        // A status move first, then attacks, where that beats just attacking
        const x = ail && b >= 0 ? ail[i] : null;
        if (x && !done) {
          let h = hit;
          if (later) { let z1 = 0; for (const y of later) { const z = y.L.z[i] * y.ob; if (z > z1) { z1 = z; h = y.L.t[i]; } } }
          hx = h;
          const f = always[b] + bySpeed[b] * first[i], f1 = x.k === 'par' ? always[b] + bySpeed[b] * Math.max(first[i], x.faster) : f, t = attacksWith(h, x.dots, 1);
          // Its hits once the status is on, and how many of them that stops
          const hits = Math.max(0, x.first + t - f1), open = Math.max(0, hits - x.late * (1 + x.first));
          const stopped = x.k === 'slp' ? Math.min(open, 1) / 3 + Math.min(open, 2) * 2 / 3 : hits * x.cut;
          const uses = x.p * t + (1 - x.p) * hit, all = 1 + uses + over;
          const took = (over + x.p * (1 - x.first + hits - stopped) + (1 - x.p) * Math.max(0, 1 + hit - f)) * tkHit[i];
          const lost1 = took + os[b].hp[i] * uses + os[b].koHp[i], got1 = Math.min(1, drained * uses / hit + x.p * x.gain * STATUS_CHIP.seed * t);
          const cost = Math.log2(turns / all);
          if (beats(lost1, tkHit[i], most) && pays(cost, lost / turns - lost1 / all, got1 / all - drained / turns)) { seeded = Math.min(got1, x.p * x.gain * STATUS_CHIP.seed * t); v += cost; lost = lost1; drained = got1; turns = all; hit = 1 + uses; done = true; }
        }
        // Protecting every other turn (more in a row mostly fails), where that beats attacking on each: you skip its hit
        // while poison, binding and the like keep hurting it
        if (P.guard && b >= 0 && !opened) {
          const g = P.guard[i], use = hit - (done ? 1 : 0), L = lines[b].L, own = dots(L.o);
          // Attacks needed with a turn of Protect after each: one way if the status move's status is on, another if not
          const slow = (h, list, lead) => attacksWith(1 / (1 / h + g.hit), list, lead, 2);
          const bare = own && own[i].length || g.dots.length || g.hit ? slow(L.h[i], own ? [...own[i], ...g.dots] : g.dots, P.F.kind === 'one' ? 1 : 0) : L.h[i];
          const a = done ? x.p * slow(hx, x.dots, 1) + (1 - x.p) * bare : bare;
          if (a < use) {
            const all = turns - use + 2 * a, saved = (use - a) * (tkHit[i] * (1 - (done ? x.p * x.cut : 0)) + os[b].hp[i]);
            const lost1 = lost - saved, got1 = Math.min(1, (drained - seeded) * a / use + seeded * 2 * a / use), cost = Math.log2(turns / all);
            if (beats(lost1, tkHit[i], most) && pays(cost, lost / turns - lost1 / all, got1 / all - drained / turns)) { v += cost; lost = lost1; drained = got1; hit += 2 * a - use; turns = all; done = true; }
          }
        }
        // Keeping a screen up: one attack in 5 is the screen move instead of your best hit. Only done where it pays.
        if (b >= 0 && !done) for (const L of scr) {
          const cost = Math.log2(0.8 + 0.2 * Math.min(1, hit / L.t[i])), saved = taken * L.c.scr[i];
          if (L.z[i] > 0 && pays(cost, saved / turns, 0)) { v += cost; lost -= saved; }
        }
        if (off) off[i] += q.p * (hit + P.lay);
        d += w * v; l += w * lost; tt += w * turns;
        got += w * drained;
      }
      dmg += q.p * d;
      // HP lost a turn, setup turns included
      hp += q.p * (l / tt + fx.hp); gain += q.p * got / tt;
      heal += q.p * most;
    }
    if (out) return Object.assign(out, {dmg, hp, heal, gain});
    return dmg + rowsW * Math.log2(lifeWith(hp + C.chip / HIT_HP(), gain, heal));
  };
  // Picking your moment to set up. Going through a stretch enemy by enemy, at each one you either just attack, or set up
  // and then attack, whichever takes fewer turns over that enemy and the ones still to come. So when an enemy takes two
  // hits, or one after a boost, setting up is free and the boost carries on. a: the set without the boost, b: with it.
  // Turns are compared in log₂ like the rest of the score, so a few targets you can barely hurt don't outweigh the others.
  const adaptive = (a, P1) => {
    const F = P1.F, E = enemies(F.kind), K = E.length, n = P1.parts[0].fx.n, chip = C.chip / HIT_HP(), stay = 1 - boostEnd(C.hb, C.chip);
    const b = total(P1, {t: new Float64Array(N)}), next = k => k + 1 < K ? E[k + 1] / E[k] : 0;
    const gm = t => { let l = 0; for (const i of rows) l += R[i].w * Math.log2(t[i]); return 2 ** (l / rowsW); };
    const a0 = gm(a.t), b0 = gm(b.t), boosts = Math.log2(a0 / b0);
    // What setting up against each target gains (or costs) there and then
    const now = new Float64Array(N);
    for (const i of rows) now[i] = Math.log2(a.t[i] / (n + b.t[i]));
    // Which targets to set up against at each enemy, working backwards from the last: their share (up), and what that
    // gains there and then (got). safer: what lasting longer with the
    // boost (moving first, Defense) is worth at each enemy
    const plan = safer => {
      let on = 0, off = 0;
      const picks = [];
      for (let k = K - 1; k >= 0; k--) {
        const wait = next(k) * stay ** a0 * off, go = next(k) * stay ** b0 * on + safer;
        let v = 0, up = 0, got = 0;
        for (const i of rows) { const w = R[i].w, x = now[i] + go; if (x > wait) { v += w * x; up += w; got += w * now[i]; } else v += w * wait; }
        off = v / rowsW; on = boosts + go; picks[k] = {up: up / rowsW, got: got / rowsW};
      }
      return picks;
    };
    // What following a plan is worth. left, done: the chance of being at an enemy not yet boosted, and boosted
    const follow = picks => {
      let left = 1, done = 0, met = 0, boosted = 0, setups = 0, won = 0;
      for (let k = 0; k < K; k++) {
        const {up, got} = picks[k];
        won += left * got + done * boosts;
        done += left * up; setups += left * up; left *= 1 - up;
        met += left + done; boosted += done;
        left *= next(k) * stay ** a0; done *= next(k) * stay ** b0;
      }
      const t0 = (met - boosted) * a0, t1 = boosted * b0, all = t0 + t1 + setups * n;
      const hp = (t0 * a.hp + t1 * b.hp + setups * n / C.hb) / all, gain = (t0 * a.gain + t1 * b.gain) / all;
      return a.dmg + rowsW * (won / met + Math.log2(lifeWith(hp + chip, gain, Math.max(a.heal, b.heal))));
    };
    const lasts = Math.log2(lifeWith(b.hp + chip, b.gain, b.heal) / lifeWith(a.hp + chip, a.gain, a.heal)), v = follow(plan(0));
    return lasts > 0.01 ? Math.max(v, follow(plan(lasts))) : v;
  };
  // The same for a weather move, which runs out: 4 turns after the one it takes, and it can be set up again once it has.
  // b: the set with its weather always up. The share of attacks in the weather is returned too.
  // Nothing is worked out if even free weather all the time wouldn't beat floor.
  const adaptiveWeather = (a, P1, floor) => {
    const F = P1.F, E = enemies(F.kind), b = total(P1, {t: new Float64Array(N)});
    let most = a.dmg + rowsW * Math.log2(lifeWith(Math.min(a.hp, b.hp) + C.chip / HIT_HP(), Math.max(a.gain, b.gain), Math.max(a.heal, b.heal)));
    for (const i of rows) if (a.t[i] > b.t[i]) most += R[i].w * Math.log2(a.t[i] / b.t[i]);
    if (most <= floor) return {v: -Infinity, u: 0};
    const LAST = 4, stay = 1 - boostEnd(C.hb, C.chip);
    // With r turns of weather left: the turns target i takes, what that gains, and the turns left after it
    const turns = (i, r) => a.t[i] - (a.t[i] - b.t[i]) * Math.min(1, r / b.t[i]), gain = (i, t) => Math.log2(a.t[i] / t), after = (i, r) => Math.max(0, r - turns(i, r));
    const at = (V, r) => { const j = Math.min(LAST - 1, r | 0); return V[j] + (V[j + 1] - V[j]) * (r - j); };
    const add = (V, r, p) => { const j = Math.min(LAST - 1, r | 0); V[j] += p * (1 - r + j); V[j + 1] += p * (r - j); };
    const zeros = () => new Array(LAST + 1).fill(0), S = zeros(), M = [0, 1, 2, 3, 4].map(zeros);
    let m0 = 0;
    for (const i of rows) {
      const w = R[i].w / rowsW;
      m0 += w * Math.log2(a.t[i]);
      for (let r = 1; r <= LAST; r++) { S[r] += w * gain(i, turns(i, r)); add(M[r], after(i, r), w); }
    }
    m0 = 2 ** m0;
    let V = zeros();
    const plans = [];
    for (let k = E.length - 1; k >= 0; k--) {
      const s = (k + 1 < E.length ? E[k + 1] / E[k] : 0) * stay ** m0, next = V.map(x => x * s), T = zeros();
      let v = 0, up = 0;
      for (const i of rows) {
        const w = R[i].w / rowsW, r = after(i, LAST), x = gain(i, 1 + turns(i, LAST)) + at(next, r);
        if (x > next[0]) { v += w * x; up += w; add(T, r, w); } else v += w * next[0];
      }
      plans[k] = {up, T};
      V = S.map((x, r) => r ? x + M[r].reduce((t, p, q) => t + p * next[q], 0) : v);
    }
    // Forwards: enemies met and times set up
    let D = zeros(), met = 0, setups = 0;
    D[0] = 1;
    for (let k = 0; k < E.length; k++) {
      const s = (k + 1 < E.length ? E[k + 1] / E[k] : 0) * stay ** m0, {up, T} = plans[k], to = zeros();
      met += D.reduce((x, y) => x + y); setups += D[0] * up;
      to[0] += D[0] * (1 - up);
      T.forEach((p, q) => { to[q] += D[0] * p; });
      for (let r = 1; r <= LAST; r++) { M[r].forEach((p, q) => { to[q] += D[r] * p; }); }
      D = to.map(x => x * s);
    }
    const gained = V[0] / met, all = met * m0 / 2 ** gained, u = Math.min(1, setups * LAST / all);
    const hp = (all * (a.hp + (b.hp - a.hp) * u) + setups / C.hb) / (all + setups), drained = all * (a.gain + (b.gain - a.gain) * u) / (all + setups);
    return {v: a.dmg + rowsW * (gained + Math.log2(lifeWith(hp + C.chip / HIT_HP(), drained, a.heal + (b.heal - a.heal) * u))), u};
  };
  // A set without its boosting move, kept for the next boosting move that's tried with the same attacks
  const plains = new Map();
  let plainRows = null;
  const plainOf = (J, F) => {
    if (plainRows !== rows || plains.size > 1500) { plains.clear(); plainRows = rows; }
    const k = F.kind + [...J].sort((x, y) => x - y).join();
    let a = plains.get(k);
    if (!a) plains.set(k, a = total(prep(J, F), {t: new Float64Array(N)}));
    return a;
  };
  // A whole set's score: per target, in log₂, averaged over the kinds of fight. In each, the boosting or weather
  // move is only used where that's better than leaving it.
  // u: the share of attacks in the set's own weather.
  const evalSet = J => {
    let v = 0, u = 0;
    for (const F of Fs) {
      const P = prep(J, F), tries = [];
      // Setting up first thing is only worth trying for stats that keep you alive longer
      if (!P.boosts || ['d', 'f', 'e'].some(k => P.parts[0].fx.st[k] > 0)) tries.push(P);
      let best = -Infinity, bu = 0;
      for (const t of tries) { const x = total(t) / rowsW; if (x > best) { best = x; bu = t.u; } }
      if (P.boosts) {
        const a = plainOf(J.filter(x => !isBoost(all[x])), F), x = a.dmg / rowsW + Math.log2(lifeWith(a.hp + C.chip / HIT_HP(), a.gain, a.heal));
        if (x > best) { best = x; bu = 0; }
        const z = P.wm ? adaptiveWeather(a, prep(J, F, true), best * rowsW) : {v: adaptive(a, P), u: P.u};
        if (z.v / rowsW > best) { best = z.v / rowsW; bu = z.u ?? P.u; }
      }
      v += best / Fs.length; u += (P.wm ? bu : P.u) / Fs.length;
    }
    return {v, u};
  };
  const setVal = J => evalSet(J).v;

  // The best full sets around the moves in fixed: up to 4 moves, with one boosting and one healing move at most. Trying
  // every set would take minutes, so this fills a set greedily once for each boosting or healing move (none, and each boost with Stored Power too), since a boost
  // changes which attacks are best with it (Stored Power), then swaps single moves in the best few until nothing
  // helps. It looks at a sample of the targets first, and at all of them to finish.
  // Whether move y is never worth picking over x: no better on any target, in any weather, or in anything else it does
  const atLeast = (a, b, k) => { for (let i = 0; i < N; i++) if (a[i] * k < b[i] - 1e-12) return false; return true; };
  const worse = (y, x) => {
    const Y = all[y], X = all[x], a = ci[y], b = ci[x], up = m => { const v = {a: 0, s: 0, d: 0, f: 0, e: 0}; for (const [ks, n] of m.sc || []) for (const k of ks) v[k] += n; return v; };
    if (kindOf(Y) !== kindOf(X) || isHazard(Y)) return false;
    if (!a && isGuard(Y)) return Y.name === 'Detect' && X.name === 'Protect' || (!Y.sts.length && !Y.is.spiky && (X.sts.length > 0 || !!X.is.spiky));
    if (!a && isAil(Y)) {
      const h = ailArr.get(Y.key), g = ailArr.get(X.key), kind = m => m.is.leechSeed ? '' : m.sts[0][0][0];
      return kind(X) === kind(Y) && h.every((o, i) => !o || (g[i] && g[i].p >= o.p && g[i].late <= o.late)) && h.some((o, i) => g[i] && (!o || g[i].p > o.p || g[i].late < o.late));
    }
    if (!a && isHeal(Y)) { const h = healArr.get(Y.key), g = healArr.get(X.key); return WS.every(w => g[w] >= h[w]) && WS.some(w => g[w] > h[w]); }
    if (!a) {
      if (Y.weather || X.weather || Y.name === 'Growth' || C.A.has('Contrary') || (X.recoil || 0) > (Y.recoil || 0)) return false;
      const v = up(Y), u = up(X);
      return Object.keys(v).every(k => u[k] >= v[k]) && Object.keys(v).some(k => u[k] > v[k]);
    }
    if (b.variant || a.sk !== b.sk || (Y.is.leechSeed && !X.is.leechSeed) || !!X.is.opener !== !!Y.is.opener || a.rule || Y.hz || a.scr || ((Y.st || []).length && JSON.stringify(Y.st) !== JSON.stringify(X.st))) return false;
    if (['a', 's', 'd', 'f', 'e'].some(k => ((b.ub || {})[k] || 0) < ((a.ub || {})[k] || 0))) return false;
    const oa = a.ub ? a.ob : 1, ob = b.ub ? b.ob : 1;
    for (const off of [false, true]) {
      const p = off && a.plain || a.a, q = off && b.plain || b.a;
      if (p === a.a && q === b.a && off) continue;
      for (const w of WS) {
        const m = p[w], n = q[w];
        if (n.tf > m.tf || n.e.pri < m.e.pri || (n.e.pw || 0) < (m.e.pw || 0) || !atLeast(n.y, m.y, oa / ob) || !atLeast(m.hp, n.hp, 1) || !atLeast(m.koHp, n.koHp, 1) || !atLeast(n.gain, m.gain, 1)) return false;
      }
    }
    // Equally good moves both stay
    return WS.some(w => !atLeast(a.a[w].y, b.a[w].y, ob / oa));
  };
  // Whether a weather move could help anything here: an attack, a healing move, or your own Speed or defenses
  const weatherHelps = (weather, pool) => {
    const now = C.fld, w = C.tr ? weather + '|' + C.tr : weather, f = setupFx([], C, w), g = setupFx([], C, now);
    return f.st.e > g.st.e || f.dm.some((x, k) => x < g.dm[k]) || pool.some(j => isHeal(all[j]) ? healArr.get(all[j].key)[w] > healArr.get(all[j].key)[now]
      : ci[j] && [ci[j].a, ci[j].plain].some(a => a && (a[w].tf < a[now].tf || !atLeast(a[now].y, a[w].y, 1) || !atLeast(a[w].hp, a[now].hp, 1) || !atLeast(a[w].koHp, a[now].koHp, 1) || !atLeast(a[now].gain, a[w].gain, 1))));
  };
  const oneEach = J => { const k = J.map(j => kindOf(all[j])).filter(Boolean); return new Set(k).size === k.length; };
  const findSets = fixed => {
    const size = Math.max(4, fixed.length), solo = new Map(), kept = {};
    const fits = J => new Set(J.map(moveId)).size === J.length && oneEach(J);
    const everyRow = rows, step = N > 1200 ? 5 : N > 300 ? 3 : 1, seen = new Map();
    const sample = everyRow.filter(i => i % step === 0), sampleW = sample.reduce((t, i) => t + R[i].w, 0);
    const value = J => { const k = [...J].sort((a, b) => a - b).join(); let o = seen.get(k); if (!o) seen.set(k, o = {J: [...J], v: setVal(J)}); return o.v; };
    const swapUp = (J, pool) => {
      for (let v = value(J); ;) {
        let best = null;
        for (let p = 0; p < J.length; p++) if (!fixed.includes(J[p])) for (const j of pool) {
          if (J.includes(j)) continue;
          const K = J.map((x, q) => q === p ? j : x);
          if (fits(K) && value(K) > v + 1e-9) { v = value(K); best = K; }
        }
        if (!best) return J;
        J = best;
      }
    };
    rows = sample; rowsW = sampleW;
    // Of each type and category, the three best attacks on their own, plus any with an effect of its own or that needs
    // weather (Solar Beam looks weak until Sunny Day is in the set)
    // lingers: it keeps hurting the target every turn (binding moves, Salt Cure), which goes with Protect
    const lingers = j => ci[j] && (all[j].st || []).some(([ks]) => ks.includes('trap') || ks.includes('salt'));
    let pool = idx.filter(j => !fixed.includes(j));
    for (const j of pool) if (ci[j]) solo.set(j, setVal([j]));
    pool = [...pool].sort((a, b) => (solo.get(b) ?? 0) - (solo.get(a) ?? 0)).filter(j => {
      const m = all[j], k = m.type + m.cat;
      return !ci[j] || (kept[k] = (kept[k] || 0) + 1) <= 3 || (m.ub && Object.values(m.ub).some(v => v > 0)) || m.drain || m.pri > 0 || ci[j].scr || lingers(j) || m.is.opener || OWN_ROW.some(o => m.is[o]) || Object.values(WX_FLAGS).some(o => m.is[o]);
    });
    // Moves that can't be part of a better set: strictly worse than another, or weather that helps nothing
    const full = pool;
    pool = full.filter(y => (all[y].weather ? !C.wx && weatherHelps(all[y].weather, [...full, ...fixed]) : !full.some(x => x !== y && worse(y, x))));
    const starts = [];
    const sup = pool.filter(j => isBoost(all[j]) || isHeal(all[j])), stored = pool.filter(j => all[j].is.stagePower);
    // A boosting move is tried with both your best physical and your best special attack
    const hardest = [0, 1].map(c => pool.find(j => ci[j] && all[j].cat === c && !stored.includes(j))).filter(j => j !== undefined);
    // Protect and hazard moves rarely earn a slot, so they're left to the swaps at the end
    const main = pool.filter(j => !isGuard(all[j]) && !isHazard(all[j]));
    // Protect only pays with something that keeps hurting the target, so they're tried together
    const guards = pool.filter(j => isGuard(all[j])), slow = pool.filter(lingers).slice(0, 2);
    for (const b of [[], ...guards.flatMap(g => slow.map(x => [g, x])), ...sup.map(j => [j]), ...sup.filter(j => isBoost(all[j])).flatMap(j => [...stored, ...hardest].map(x => [j, x]))]) {
      let J = [...fixed, ...b];
      if (!fits(J) || J.length > size) continue;
      while (J.length < size) {
        let best = null, bv = -Infinity;
        for (const j of main) { const K = [...J, j]; if (J.includes(j) || !fits(K)) continue; const v = value(K); if (v > bv) { bv = v; best = K; } }
        if (!best) break;
        J = best;
      }
      starts.push({J, v: J.length ? value(J) : -Infinity});
    }
    if (!starts.some(o => o.J.length)) { rows = everyRow; rowsW = W; return []; }
    starts.sort((a, b) => b.v - a.v);
    // The best 5 different ones: several starts often end up at the same set
    const asSet = o => [...o.J].sort((a, b) => a - b).join();
    for (const o of starts.filter((o, i) => starts.findIndex(p => asSet(p) === asSet(o)) === i).slice(0, 5)) swapUp(o.J, pool);
    const n = Math.max(...starts.map(o => o.J.length)), ranked = () => [...seen.values()].filter(o => o.J.length === n).sort((a, b) => b.v - a.v);
    const short = ranked().slice(0, 20);
    seen.clear(); rows = everyRow; rowsW = W;
    for (const o of short) value(o.J);
    swapUp(ranked()[0].J, pool);
    return ranked().slice(0, 6);
  };

  if (only) return {abs: setVal(idx)};

  // The moves to start from (base): the ones you've added, plus the STAB
  // attacks the best full set uses, or its strongest attack if it uses none
  const pins = pinned.map((_, j) => j), autos = [];
  const shown = m => inWeather(m, C, C.fld).type, isStab = j => ci[j] && (S.stab.includes(shown(all[j])) || protean(C));
  const found = findSets(pins);
  const picks = found.length ? found[0].J.filter(j => !pins.includes(j) && ci[j]) : [], alone = new Map(picks.map(j => [j, setVal([j])]));
  picks.sort((a, b) => alone.get(b) - alone.get(a));
  for (const j of picks.some(isStab) ? picks.filter(isStab) : pins.some(j => ci[j]) ? [] : picks.slice(0, 1)) {
    if (S.keep && !S.keep.includes(all[j].key)) continue;
    // Runners-up: attacks of its type that could take its place in the set for under 5% less, up to three
    const {J, v} = found[0], alts = idx.filter(x => ci[x] && !J.some(y => moveId(y) === moveId(x)) && shown(all[x]) === shown(all[j]))
      .map(x => ({c: all[x], d: setVal(J.map(y => y === j ? x : y)) - v})).filter(a => a.d > -Math.log2(1.05)).sort((a, b) => b.d - a.d).slice(0, 3);
    autos.push({j, m: {...all[j], auto: 1, stab1: isStab(j), shown: shown(all[j]), alts}});
  }
  // Your STAB types the best set does without: its best swap for an attack of that type, and how much less it does
  const skipped = [];
  if (found.length) {
    const {J, v} = found[0];
    for (const t of S.stab) {
      if (J.some(j => ci[j] && shown(all[j]) === t)) continue;
      const of = idx.filter(j => ci[j] && shown(all[j]) === t).map(j => ({j, v: setVal([j])})).sort((a, b) => b.v - a.v).slice(0, 3);
      let best = null;
      for (const {j} of of) for (const x of J) if (!pins.includes(x)) { const d = setVal(J.map(y => y === x ? j : y)) - v; if (!best || d > best.d) best = {t, c: all[j], d}; }
      if (best) skipped.push(best);
    }
  }
  const B = [...autos.map(a => a.j), ...pins], base = [...autos.map(a => a.m), ...pinned], baseIds = new Set(B.map(moveId));
  // Left out of the rest: moves already in, and the plain Tera Blast (it's listed by its best Tera type)
  const cj = idx.filter(j => !baseIds.has(moveId(j)) && !all[j].plainTB);
  const bm = Float64Array.from(R, (_, i) => B.reduce((x, j) => ci[j] ? Math.max(x, ci[j].b[i]) : x, 0));
  const baseV = setVal(B);
  // What a set (J: the moves beyond base, or a full list with whole) adds to base
  const score = (J, whole) => {
    let fix = 0, se = 0, wall = 0;
    const set = whole ? J : [...B, ...J], {v, u} = evalSet(set), atk = J.map(j => ci[j]).filter(Boolean);
    for (let i = 0; i < N; i++) {
      let y = whole ? 0 : bm[i];
      for (const c of atk) if (c.b[i] > y) y = c.b[i];
      if (bm[i] < 1 && y >= 1) fix += R[i].w;
      if (bm[i] < 2 && y >= 2) se += R[i].w;
      if (y < 1) wall += R[i].w;
    }
    return {g: v - baseV, fix, se, wall, u};
  };
  const singles = cj.map(j => ({j, c: all[j], ...score([j])}));
  // one row per type (its best move), plus moves with their own type rules
  const best = new Map(), byGroup = new Map();
  for (const s of singles) {
    const key = s.c.teraT ? 'teraBlast' : s.c.cat === 2 || OWN_ROW.some(k => s.c.is[k]) || s.c.name === 'Terrain Pulse' ? s.c.key : s.c.type;
    if (!best.has(key) || s.g > best.get(key).g) best.set(key, s);
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key).push(s);
  }
  // Runners-up of the same type that add at least 80% as much (on the log score), up to three,
  // for rows that add at least 1%
  const close = new Map([...best].map(([key, b]) => [b.c.key, b.g >= Math.log2(1.01)
    ? byGroup.get(key).filter(s => s !== b && s.g >= 0.8 * b.g).sort((x, y) => y.g - x.g).slice(0, 3) : []]));
  // At most one boosting move (weather moves count) and one healing move per moveset: more would take
  // coverage attacks' slots.
  const boostLeft = !base.some(isBoost), healLeft = !base.some(isHeal), taken = new Set(base.map(kindOf).filter(Boolean));
  const top = [...best.values()].filter(s => !taken.has(kindOf(s.c))).sort((a, b) => b.g - a.g || b.c.k - a.c.k);
  const combos = found.map(({J}) => ({ids: J.filter(j => !B.includes(j)).map(j => all[j]), kept: B.filter(j => J.includes(j)).map(j => all[j]), ...score(J, true)}));
  combos.sort((a, b) => b.g - a.g);
  const cnt = t => R.reduce((s, r, i) => s + (t(bm[i]) ? r.w : 0), 0);
  const tb = best.get('teraBlast');
  // No Tera type adds anything: show it plainly rather than as its first type
  if (tb && tb.g < 1e-9) tb.c = {...tb.c, name: 'Tera Blast'};
  return {C, R, W, base, skipped, singles, top, teraBest: tb && tb.g > 0 ? {t: tb.c.teraT, g: tb.g} : null, combos, ci, bm, pool, boostLeft, healLeft, close,
    abs: baseV + (combos.length ? combos[0].g : 0),
    now: {wall: cnt(x => x < 1), neu: cnt(x => x >= 1 && x < 2), se: cnt(x => x >= 2)}};
}

const unit = () => S.pool === 'one' ? 'target' : 'Pokémon';
function groups(R, keep) {
  const g = new Map();
  R.R.forEach((r, i) => {
    if (!keep(i)) return;
    const k = r.m.t.join('/');
    if (!g.has(k)) g.set(k, {types: r.m.t, names: new Set(), w: 0});
    const G = g.get(k); G.w += r.w;
    G.names.add(r.m.n);
  });
  return [...g.values()].sort((a, b) => b.w - a.w);
}
function grpHtml(list, max) {
  if (!list.length) return '<p class="note">None.</p>';
  return list.slice(0, max).map(G => {
    const nm = [...G.names].filter(Boolean);
    const c = n(G.w) > 0 ? n(G.w) : '<1';
    return `<div class="grp"><div class="tt">${G.types.map(t => tag(t)).join('')}<span style="margin-left:4px">${c}</span></div><p>${esc(nm.slice(0, 8).join(', '))}${nm.length > 8 ? ` and ${nm.length - 8} more` : ''}</p></div>`;
  }).join('') + (list.length > max ? `<p class="note">…and ${list.length - max} more type combos.</p>` : '');
}
// Your abilities' stat stages, as counted (expected over a boost's attacks)
const abStNote = C => {
  const parts = Object.entries(C.abSt).filter(([, v]) => v >= 0.05).map(([k, v]) => `+${+v.toFixed(1)} ${STAT_NAME[k]}`);
  return parts.length ? ` · Abilities: ${parts.join(', ')} on average` : '';
};
const mvTag = m => tag(m.shown || m.type, m.name);

function renderControls(C, R) {
  $('mon').value = S.mon || '';
  $('monnote').textContent = `${C.m.t.join(' / ')} · Atk ${C.m.at} · Sp. Atk ${C.m.sa} · Speed ${C.m.sp}${C.m.p ? ' · Passive: ' + C.m.p : ''}${C.wx ? ` · ${C.wxAb} sets ${WEATHER_NAME[C.wx]} (counted on ${Math.round(C.wxU * 100)}% of attacks)` : ''}${C.tr ? ` · ${C.trAb} sets ${TERRAIN_NAME[C.tr]} (counted on ${Math.round(C.fldU * 100)}% of attacks${C.gnd ? '' : "; you aren't grounded, so only its effects on targets and your abilities count"})` : ''}${abStNote(C)}`;
  const own = mineOf(C.m);
  $('minenote').textContent = !MINE ? '' : own ? `Your save's IVs: ${own.iv.map((v, i) => `${v} ${['HP', 'Atk', 'Def', 'Sp. Atk', 'Sp. Def', 'Speed'][i]}`).join(', ')}.`
    : 'You haven\'t caught this one in your save, so everything counts as unlocked.';
  $('minehow').hidden = !!MINE; $('mineoff').hidden = !MINE; $('minepick').textContent = MINE ? 'Load a newer save' : 'Load your PokeRogue save';
  $('eggbox').hidden = !C.m.e.length;
  const eggs = C.m.e, eggHtml = eggs.map((x, i) => `<label class="cb"><input type="checkbox" data-egg="${i}"${typeof x === 'string' ? ' disabled' : ''}><span>${esc(typeof x === 'string' ? x : MOVES[x][0])}${i === 3 ? ' (rare)' : ''}${typeof x === 'string' ? ' <small>not scored</small>' : ''}</span></label>`).join('');
  if ($('eggs').dataset.of !== eggHtml) { $('eggs').innerHTML = eggHtml; $('eggs').dataset.of = eggHtml; }
  for (const el of document.querySelectorAll('#eggs input')) el.checked = !el.disabled && hasEgg(C.m, +el.dataset.egg);
  for (const el of document.querySelectorAll('#src .chip')) el.setAttribute('aria-pressed', S.src.includes(el.dataset.t));
  const abl = [...new Set(C.m.a.filter(Boolean))];
  $('ab').innerHTML = ['<option value="">No ability</option>', ...abl.map(a => `<option value="${esc(a)}">${esc(a)}${hasAbility(C.m, a) ? '' : ' (not unlocked)'}</option>`)].join('');
  $('ab').value = abl.includes(S.ab) ? S.ab : '';
  $('nature').innerHTML = [`<option value="">${esc(natLabel(C.natDef))}, the default</option>`, ...Object.keys(NATURES).map(n => `<option value="${n}">${esc(natLabel(n))}${hasNature(C.m, n) ? '' : ', not unlocked'}</option>`)].join('');
  $('nature').value = NATURES[S.nature] ? S.nature : '';
  $('pas').checked = S.pas; $('pas').disabled = !C.m.p;
  $('paslbl').textContent = C.m.p ? `Passive unlocked (${C.m.p})` : 'Passive unlocked';
  for (const id of ['pool', 'defab', 'lens', 'multi', 'crit', 'tera', 'orb']) $(id).value = S[id];
  $('orbnote').textContent = orbNote(C);
  $('teranote').hidden = !C.tera;
  $('teranote').textContent = `Counted as Terastallized on ${teraShareLabel()}${teraShare() < 1 ? ', and not the rest of the time' : ''}: PokeRogue gives one Tera every 10 waves, and it ends at the next trainer battle or biome.`;
  // Mark the Tera type that suits Tera Blast best, while none is picked
  for (const o of $('tera').options) o.textContent = !o.value ? 'Not Terastallized' : R.teraBest && R.teraBest.t === o.value ? `${o.value} (best for Tera Blast, ${fmt(R.teraBest.g)})` : o.value;
  $('defpas').checked = S.defpas;
  $('tgtbox').hidden = S.pool !== 'one';
  const t = byName.get(key(S.target)) || byName.get(key(DEF.target));
  $('target').value = t.n;
  $('tgtnote').textContent = `${t.t.join(' / ')} · Def ${t.df} · Sp. Def ${t.sd} · Speed ${t.sp} · ${[...new Set(t.a.filter(Boolean))].join(', ')}${t.p ? ' · Passive: ' + t.p : ''}`;
}

// Close runners-up of a ranking row's type: click to see one, + to add it
const altsHtml = list => !list.length ? '' : `<div class="alts"><span>Close:</span>${list.map(a => `<span class="alt"><button data-k="${esc(a.c.key)}" aria-pressed="${a.c.key === sel}">${esc(a.c.name)} ${fmt(a.g)}</button><button data-add="${esc(a.c.key)}" aria-label="Add ${esc(a.c.name)} to moveset" title="Add to moveset">+</button></span>`).join('')}</div>`;

// Physical, special or mixed: the best full moveset under each, in absolute damage (log score plus your
// attacking stat), computed after the page renders and cached until something other than these two changes.
// Mixed takes Lonely or Mild (raising the attack of the better single-category plan, lowering Defense), so
// it only wins on what its other-category moves add; it must beat that plan by 3% to be recommended.
const planList = out => [['phys', 'Adamant', 'Physical'], ['spec', 'Modest', 'Special'],
  ['auto', out.length > 1 && out[0].abs < out[1].abs ? 'Mild' : 'Lonely', 'Mixed']];
// Each plan's set is then scored again with other natures, keeping the best: ones that raise Speed, Defense or Sp. Def, and
// for mixed sets any that raise either attack. near: the others within half a percent of it.
const PLAN_NATURES = {phys: ['Jolly', 'Impish', 'Careful'], spec: ['Timid', 'Bold', 'Calm'],
  auto: ['Lonely', 'Naughty', 'Mild', 'Rash', 'Hasty', 'Naive', 'Hardy']};
let planKey = '', planRes = null, planJob = 0;
const planKeyNow = () => JSON.stringify({...S, cat: 0, nature: 0, keep: 0});
const planPure = () => planRes[0].abs >= planRes[1].abs ? planRes[0] : planRes[1];
const planRec = () => planRes[2].abs > planPure().abs + Math.log2(1.03) ? planRes[2] : planPure();
// The default nature: the recommended plan's, or that of the plan you picked; none until they've been compared
const planNature = () => planRes && planKey === planKeyNow() ? (S.cat === 'auto' ? planRec() : planRes.find(p => p.cat === S.cat)).nature : '';
function orbNote(C) {
  const A = C.A, blocked = (S.orb === 'brn' || S.orb === 'tox') && !C.orb;
  if (blocked) return `Your type or ability blocks the ${S.orb === 'brn' ? 'burn' : 'poison'}, so it does nothing.`;
  if (A.has('Comatose')) return A.has('Guts') ? 'No orb needed: Comatose counts as a status for Guts, so Attack is ×1.5 already. It blocks real statuses, so Facade stays at 70.'
    : `No orb: Comatose blocks statuses, so Facade stays at 70.${C.m.p === 'Guts' ? ' With its passive (Guts) unlocked, Guts is always on: Comatose counts as a status for it.' : ''}`;
  const pasHint = ORB_AB[C.m.p] && !S.pas && orbOf(C.m, new Set([...A, C.m.p])) ? ` With its passive (${C.m.p}) unlocked, Auto holds an orb.` : '';
  if (!C.orb) return (S.orb === 'none' ? 'Facade counts at 70 power.' : 'None: your ability and passive gain nothing from a status, so Facade counts at 70 power. Pick an orb to count Facade at 140.') + pasHint;
  const st = C.orb === 'brn' ? 'burned' : 'badly poisoned', fx = ['Facade at 140'];
  if (A.has('Guts')) fx.push('Attack ×1.5 (Guts)');
  if (A.has('Toxic Boost') && C.orb === 'tox') fx.push('physical moves ×1.5 (Toxic Boost)');
  if (A.has('Flare Boost') && C.orb === 'brn') fx.push('special moves ×1.5 (Flare Boost)');
  if (A.has('Marvel Scale')) fx.push('Defense ×1.5 (Marvel Scale)');
  if (C.orb === 'brn' && !A.has('Guts')) fx.push('your other physical moves halved');
  fx.push(C.chip < 0 ? 'healing 1/8 of your HP a turn (Poison Heal), so boosts last longer'
    : C.chip > 0 ? `losing ${C.orb === 'brn' ? '1/16' : 'a growing share'} of your HP a turn, so boosts last a little less` : 'no status damage (Magic Guard)');
  return `${S.orb === 'auto' ? 'Auto: ' : ''}${ORB_NAME[C.orb]}, so you're ${st}: ${fx.join(', ')}.`;
}

function plans() {
  const box = $('plan'), C = ctx();
  const k = planKeyNow(), job = ++planJob;
  const show = () => {
    const pure = planPure(), rec = planRec();
    const cur = planRes.findIndex(p => S.cat === p.cat && (S.nature || C.natDef) === p.nature);
    const pct = p => { const d = (2 ** (p.abs - rec.abs) - 1) * 100; return Math.abs(d) < 0.05 ? 'same set' : (d < 0 ? '−' : '+') + Math.abs(d).toFixed(Math.abs(d) < 10 ? 1 : 0) + '% knockouts'; };
    box.innerHTML = `<p><b>${rec.label} set (${rec.nature})</b> is the best plan${rec === pure && planRes[2].abs > pure.abs + Math.log2(1.0005) ? ': mixing adds too little to be worth it' : ''}.${rec.near.length ? ` ${rec.near.join(', ').replace(/, ([^,]+)$/, ' and $1')} score${rec.near.length > 1 ? '' : 's'} about the same.` : ''}</p><div class="plans">${planRes.map((p, i) =>
      `<button class="btn" data-plan="${i}" aria-pressed="${i === cur}">${p.label} · ${p.nature}<small>${p === rec ? 'best' : pct(p)}</small></button>`).join('')}</div>`;
  };
  if (k === planKey && planRes) return show();
  box.innerHTML = '<p class="note">Comparing physical, special and mixed sets…</p>';
  const out = [];
  const step = i => {
    if (job !== planJob) return;
    const keep = [S.cat, S.nature, S.pin];
    try {
      if (i < 3) {
        const [cat, nature, label] = planList(out)[i];
        S.cat = cat; S.nature = nature;
        const r = compute(), c = r.combos[0];
        out.push({cat, label, nature, abs: r.abs, set: [...(c && c.kept || r.base), ...(c ? c.ids : [])].map(m => m.key)});
      } else {
        for (const p of out) {
          S.cat = p.cat;
          // With a save, only natures you have: if any of the usual ones is missing, all of yours are tried
          const m = C.m, usual = [p.nature, ...PLAN_NATURES[p.cat].filter(x => x !== p.nature)], own = Object.keys(NATURES).filter(x => hasNature(m, x));
          const names = usual.every(x => hasNature(m, x)) || !own.length ? usual : own;
          const tried = names.map(x => { S.nature = x; return [x, compute(p.set).abs]; }).sort((a, b) => b[1] - a[1]);
          [p.nature, p.abs] = tried[0];
          p.near = tried.slice(1).filter(x => x[1] > p.abs + Math.log2(0.995)).map(x => x[0]);
        }
      }
    } finally { [S.cat, S.nature, S.pin] = keep; }
    if (i < 3) { setTimeout(() => step(i + 1), 0); return; }
    planKey = k; planRes = out;
    // The default nature may have been a wrong guess: show the sets with the right one
    if (!NATURES[S.nature] && planNature() !== C.nature) render(); else show();
  };
  setTimeout(() => step(0), 0);
}

// Why a status move is worth what it is, by kind
const KIND_NOTE = {
    ail: "Takes a turn at the start of a fight, so it's only used against targets where the damage it does or saves is worth more than attacking right away. Helping you catch the target isn't counted.",
    guard: 'Used every other turn, and only against targets where that beats attacking each turn: you skip a hit while poison, Leech Seed, binding and the like keep hurting it.',
    hazard: 'Takes a turn once, then targets that come in after it arrive hurt, until the next trainer battle or new biome. An attack that sets the same thing does it without the lost turn.',
    heal: (s, C) => `Healing keeps you in longer, so you knock out more, but each use takes a turn. It's worth the most when the heal outpaces the damage you take (your bulk: ×${+C.hb.toFixed(2)} the median)${s.c.heal === 'sap' ? ". Strength Sap heals by each target's Attack, so it's worth most against physical attackers" : ''}${s.c.heal === 'sun' || s.c.heal === 'sand' ? ', with the weather your set gives it' : ''}. The less your set lets you lose (draining attacks, Defense boosts, screens), the less it adds. A moveset takes one healing move, beside one boosting move.`,
    boost: (s, C) => s.c.weather ? `Counted on ${Math.round(s.u * 100)}% of your attacks (it lasts 4 attacks after the turn it takes, and you get about ${+C.T.toFixed(1)} on average before it's reset; used, and used again, only when that takes fewer turns): your moves' weather boosts, plus weather abilities and heals. It takes the boosting-move slot. A weather ability does this for free on switch-in.` : boostNote(s, C)};
function boostNote(s, C) {
  const fx = setupFx([s.c], {...C, abSt: {a: 0, s: 0, d: 0, f: 0, e: 0}}, C.fld), boosts = [['a', 'physical'], ['s', 'special'], ['d', 'Body Press']].filter(([k]) => fx.st[k]).map(([k, w]) => `×${+atkV(fx.st[k]).toFixed(2)} on ${w} hits`);
  return `Counted as lasting about ${+C.T.toFixed(1)} more attacks (${boostWhy()} come to about ${+boostWindow().toFixed(1)}, cut short by a ${Math.round(boostEnd(C.hb, C.chip) * 100)}% chance each attack that you faint or are forced out first), after the turn it takes. Used only when that takes fewer turns over the enemies still to come${boosts.length ? ': ' + esc(boosts.join(', ')) : ''}${fx.st.e ? ', plus moving first more often' : ''}${fx.st.d || fx.st.f ? `, plus taking less damage` : ''}. A boost helps every hit, so it beats a coverage move when there's little coverage left to gain. Targets with Unaware ignore it.`;
}
// The panel for one move in the ranking: what it adds, why, and others like it
function detail(s, R, C, more) {
  const kind = kindOf(s.c), like = x => x.c.key !== s.c.key && kindOf(x.c) === kind && (kind || x.c.type === s.c.type);
  const alts = R.singles.filter(like).sort((a, b) => b.g - a.g).slice(0, 6), note = KIND_NOTE[kind], d = R.ci[s.j];
  const others = {'': `Other ${esc(s.c.type)} moves`, heal: 'Other healing moves', boost: 'Other boosting moves'}[kind] || 'Others like it';
  return `<h2>${mvTag(s.c)} adds</h2><p class="note" style="margin:4px 0 0">${esc(moveInfo(s.c))}</p>
      ${!kind && s.c.hz ? `<p class="note">Includes the ${s.c.hz === 'S' ? 'Stealth Rock' : 'Spikes'} chip on targets that come in after it, which helps all your moves${S.pool === 'one' ? ". A single target is already in, so here it adds nothing" : ''}.</p>` : ''}
      <div class="big"><div><b class="g">${fmt(s.g)}</b>${more}</div>${kind ? '' : `<div><b>${n(s.fix)}</b>walls broken</div><div><b>${n(s.se)}</b>new super-effective</div>`}</div>
      ${kind ? `<p class="note">${typeof note === 'string' ? note : note(s, C)}</p>`
    : `<h3>Walls it breaks</h3>${grpHtml(groups(R, i => R.bm[i] < 1 && d.b[i] >= 1), 6)}<h3>Neutral targets it now hits super effectively</h3>${grpHtml(groups(R, i => R.bm[i] >= 1 && R.bm[i] < 2 && d.b[i] >= 2), 6)}`}
      ${alts.length ? `<h3>${others}</h3><p class="note" style="margin:0">${alts.map(a => `${esc(a.c.name)} ${fmt(a.g)} <span>(${esc(moveInfo(a.c))})</span>`).join('<br>')}</p>` : ''}`;
}

function render() {
  save();
  const R = compute(), C = R.C, W = R.W, u = unit();
  const bare = R.base.every(m => m.cat === 2), more = bare ? 'knockouts, next to the best move' : 'more knockouts';
  fmtRef = bare && R.top[0] ? R.top[0].g : null;
  renderControls(C, R);
  // moveset
  $('moveset').innerHTML = R.base.map(m => `<span class="mv" style="--c:${COL[m.shown || m.type]};background:${COL[m.shown || m.type]}">${esc(m.name)}${m.auto ? `<small>${m.stab1 ? 'STAB' : 'main attack'}${srcLabel(m) ? ' · ' + esc(srcLabel(m)) : ''}</small>` : ''}<button data-k="${esc(m.key)}" data-auto="${m.auto ? 1 : ''}" aria-label="Remove ${esc(m.name)}">×</button></span>`).join('')
    + (S.keep ? '<button class="btn" id="restore">Restore starting attacks</button>' : '')
    + (R.base.length > 4 ? '<span class="note">More than 4 moves.</span>' : '')
    + (!R.base.length ? '<span class="note">No moves yet.</span>' : '');
  // Close runners-up to each of these: click one to use it instead
  $('stabalts').innerHTML = R.base.filter(m => m.auto && m.alts.length).map(m => `<div class="alts"><span>Close to ${esc(m.name)}:</span>${m.alts.map(a => `<span class="alt"><button data-swap="${esc(a.c.key)}" title="Use ${esc(a.c.name)} instead">${esc(a.c.name)} ${(2 ** a.d - 1) * 100 > -0.5 ? 'same' : '−' + Math.round((1 - 2 ** a.d) * 100) + '%'}</button></span>`).join('')}</div>`).join('');
  $('stabalts').innerHTML += R.skipped.map(x => `<div class="alts"><span>No ${esc(x.t)} STAB. With it:</span><span class="alt"><button data-swap="${esc(x.c.key)}" title="Use ${esc(x.c.name)} anyway">${esc(x.c.name)} ${x.d > -Math.log2(1.0005) ? 'same' : `−${((1 - 2 ** x.d) * 100).toFixed(1)}%`}</button></span></div>`).join('');
  const baseKeys = new Set(R.base.map(m => m.key));
  $('addlist').innerHTML = R.pool.filter(m => !baseKeys.has(m.key)).map(m => `<option value="${esc(m.name)}">`).join('');
  const parts = [['Walled (best hit under ×1)', 'var(--red)', R.now.wall], ['Neutral', '#9a929e', R.now.neu], ['Super effective', 'var(--good)', R.now.se]];
  $('nowline').textContent = R.base.length ? `With ${R.base.map(m => m.name).join(', ')} against ${n(W)} ${u}:` : 'No moves yet: add one below to start.';
  $('nowbar').innerHTML = parts.map(p => `<span style="width:${p[2] / W * 100}%;background:${p[1]}"></span>`).join('');
  $('nowleg').innerHTML = parts.map(p => `<span><i class="sw" style="background:${p[1]}"></i>${p[0]} <b>${n(p[2])}</b></span>`).join('');
  const max = Math.max(...R.top.map(s => s.g), 1e-9);
  if (!sel || !R.top.some(s => s.c.key === sel || R.close.get(s.c.key).some(a => a.c.key === sel))) sel = R.top[0] && R.top[0].c.key;
  $('rank').innerHTML = R.top.length ? R.top.map(s => { const m = s.c; return `<div class="row${m.key === sel ? ' on' : ''}"><button data-k="${esc(m.key)}" aria-pressed="${m.key === sel}"><span class="nm"><i class="dot" style="background:${COL[m.type]}"></i>${esc(m.name)}</span><span class="track"><i style="width:${Math.max(0, s.g / max * 100)}%;background:${COL[m.type]}"></i></span><span class="pct">${fmt(s.g)}</span><small>${esc(moveInfo(m))} · ${m.weather ? `sets ${WEATHER_NAME[m.weather]}` : isHeal(m) ? 'heals you' : isAil(m) ? 'weakens the target' : isGuard(m) ? 'blocks hits' : isHazard(m) ? 'hurts later targets' : m.cat === 2 ? 'boosts your hits' : `breaks ${n(s.fix)} walls`}</small></button><button class="add" data-add="${esc(m.key)}" aria-label="Add ${esc(m.name)} to moveset" title="Add to moveset">+</button>${altsHtml(R.close.get(m.key))}</div>`; }).join('')
      + (R.boostLeft && R.healLeft ? '' : `<p class="note">Your moveset already has a ${[!R.boostLeft && 'boosting', !R.healLeft && 'healing'].filter(Boolean).join(' and a ')} move, so no other is listed.</p>`)
    : `<p class="note">No other moves from the enabled sources.</p>`;
  // detail
  const s = R.singles.find(x => x.c.key === sel);
  $('det').innerHTML = s ? detail(s, R, C, more) : '<p class="note">Nothing to add.</p>';
  plans();
  $('sets').innerHTML = R.combos.map((c, i) => `<div class="set"><div class="n">${fmt(c.g, bare ? R.combos[0].g : null)} <small>${bare && !i ? '' : 'knockouts · '}${n(c.fix)} walls broken</small></div><div class="tags">${(c.kept || R.base).map(mvTag).join('')}${c.ids.map(mvTag).join('')}</div><div class="note">${n(c.wall)} ${u} still walled · ${esc(c.ids.map(m => srcLabel(m)).filter(Boolean).join(', '))}</div></div>`).join('');
  const wl = groups(R, i => R.bm[i] < 1);
  $('wallsub').textContent = R.base.length ? `${u[0].toUpperCase() + u.slice(1)} your current moves can't hit for at least neutral damage, largest groups first. A Pokémon walled under only some of its abilities counts partly.` : '';
  $('walls').innerHTML = R.base.length ? grpHtml(wl, 12) : '';
}

function setMon(name) {
  const m = byName.get(key(name));
  if (!m || m.n === S.mon) return false;
  S.mon = m.n; S.stab = [...m.t]; S.pin = []; S.keep = null; S.ab = m.a.find(Boolean) || ''; S.nature = ''; S.cat = 'auto'; S.tera = '';
  useMine(m);
  return true;
}

function init() {
  $('ver').textContent = D.source.commit ? `at commit ${D.source.commit} (${D.source.date})` : '';
  $('tera').innerHTML = '<option value="">Not Terastallized</option>' + ORDER.map(t => `<option value="${t}">${t}</option>`).join('');
  $('src').innerHTML = SOURCES.map(([k, l]) => `<button class="chip" data-t="${k}" style="--c:var(--red)" aria-pressed="false">${l}</button>`).join('');
  $('monlist').innerHTML = mons.map(m => `<option value="${esc(m.n)}">`).join('');
  const tog = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
  $('eggs').addEventListener('change', e => {
    const m = byName.get(key(S.mon || '')), i = +e.target.dataset.egg;
    if (!m || !(i >= 0)) return;
    S.eggs = {...S.eggs, [m.er]: tog(S.eggs[m.er] || [], i)};
    if (!S.eggs[m.er].length) delete S.eggs[m.er];
    render();
  });
  // Loading a save ticks the egg moves you have. Everything can still be changed by hand
  const mineNow = (save, eggs) => {
    MINE = save; S.eggs = eggs; S.nature = ''; S.cat = 'auto'; planKey = '';
    try { if (save) localStorage.setItem('stabcov2-save', JSON.stringify(save)); else localStorage.removeItem('stabcov2-save'); } catch (e) {}
    const m = byName.get(key(S.mon || ''));
    if (m) useMine(m);
    $('mineerr').textContent = '';
    render();
  };
  $('minepick').addEventListener('click', () => $('minefile').click());
  $('minefile').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const s = await readSave(await f.text());
      mineNow(s, Object.fromEntries(Object.entries(s.by).map(([er, o]) => [er, [0, 1, 2, 3].filter(i => !(o.em >> i & 1))]).filter(x => x[1].length)));
    } catch (x) { $('mineerr').textContent = /^That/.test(x.message) ? x.message : 'Couldn\'t read that file. It should be the .prsv file from Export Data.'; }
    e.target.value = '';
  });
  $('mineoff').addEventListener('click', () => { S.pas = false; mineNow(null, {}); });
  $('src').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; S.src = tog(S.src, c.dataset.t); render(); });
  $('rank').addEventListener('click', e => {
    const a = e.target.closest('[data-add]');
    if (a) { addMove(a.dataset.add); return; }
    const r = e.target.closest('[data-k]'); if (r) { sel = r.dataset.k; render(); }
  });
  // A Tera Blast variant (m123:Fire) pins Tera Blast and picks its Tera type
  const addMove = k => { const [mk, t] = k.split(':'); if (t) S.tera = t; S.pin = [...S.pin.filter(x => x !== mk), mk]; render(); };
  $('stabalts').addEventListener('click', e => { const b = e.target.closest('[data-swap]'); if (b) { S.pin = [...S.pin, b.dataset.swap]; render(); } });
  $('moveset').addEventListener('click', e => {
    if (e.target.id === 'restore') { S.keep = null; render(); return; }
    const b = e.target.closest('[data-k]'); if (!b) return;
    if (b.dataset.auto) S.keep = [...$('moveset').querySelectorAll('[data-auto="1"]')].map(x => x.dataset.k).filter(k => k !== b.dataset.k); else S.pin = S.pin.filter(k => k !== b.dataset.k);
    render();
  });
  $('add').addEventListener('change', e => {
    const pool = movePool(ctx()), m = pool.find(x => key(x.name) === key(e.target.value));
    if (m) { S.pin = [...S.pin.filter(k => k !== m.key), m.key]; e.target.value = ''; render(); }
  });
  $('mon').addEventListener('change', e => { if (setMon(e.target.value)) render(); });
  $('target').addEventListener('change', e => { const t = byName.get(key(e.target.value)); if (t && t.n !== S.target) { S.target = t.n; render(); } });
  $('ab').addEventListener('change', e => { S.ab = e.target.value; render(); });
  $('nature').addEventListener('change', e => { S.nature = e.target.value; if (!S.nature) S.cat = 'auto'; render(); });
  $('plan').addEventListener('click', e => { const b = e.target.closest('[data-plan]'); if (!b) return; const p = planRes[+b.dataset.plan]; S.cat = p.cat; S.nature = p.nature; render(); });
  $('pas').addEventListener('change', e => { S.pas = e.target.checked; render(); });
  $('defpas').addEventListener('change', e => { S.defpas = e.target.checked; render(); });
  for (const id of ['pool', 'defab', 'lens', 'multi', 'crit', 'tera', 'orb']) $(id).addEventListener('change', e => { S[id] = e.target.value; render(); });
  render();
}

let D;
(async () => {
  try {
    // Revalidate every load (a 304 when unchanged), so a data update shows up without waiting out the cache
    const res = await fetch('data/pokerogue.json', {cache: 'no-cache'});
    const reader = res.body.getReader(), chunks = [];
    let got = 0;
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      chunks.push(value); got += value.length;
      $('nowline').textContent = `Loading Pokémon data… ${Math.round(got / 1024)} KB`;
    }
    D = JSON.parse(await new Blob(chunks).text());
  } catch (e) {
    $('nowline').textContent = 'Could not load the Pokémon data. Try reloading the page.';
    return;
  }
  T = D.types; CH = D.chart; MOVES = D.moves; TMT = D.tmTier;
  mons = D.mons.map(m => ({...m, t: m.t.map(i => T[i]), a: m.a.map(norm), p: norm(m.p)}));
  byName = new Map(mons.map(m => [key(m.n), m]));
  const med = k => { const v = mons.filter(m => m.fe).map(m => m[k]).sort((a, b) => a - b); return v[v.length >> 1] || 80; };
  MED_MON = {hp: med('hp'), df: med('df'), sd: med('sd')};
  const hbs = mons.filter(m => m.fe).map(m => bulk100(m.hp, m.df, m.sd)).sort((a, b) => a - b);
  MED_HB = hbs[hbs.length >> 1] || 1e5;
  if (!byName.has(key(S.mon || ''))) setMon(DEF.mon);
  const m0 = byName.get(key(S.mon || ''));
  if (m0) S.stab = [...m0.t];
  try { init(); } catch (e) {
    $('nowline').textContent = 'Something went wrong starting the planner. Try reloading the page.';
    throw e;
  }
})();
}
