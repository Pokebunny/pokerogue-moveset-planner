# How the planner scores moves

The planner looks for your Pokémon's best full movesets, starts from the STAB
moves the best one uses, then scores every other move it can learn on how much
it adds. This page covers each part
of that score. Most of it comes from PokeRogue's code; what doesn't is listed
under [judgment calls](#judgment-calls).

## The score

The score answers one question: **how many Pokémon can this set knock out before
yours goes down?** That's the turns you last, divided by the turns each one takes.

1. Each move gets a **damage estimate** against each target (below).
2. PokeRogue's damage formula turns that into **turns to knock out**, in whole
   hits. Damage past a knockout is worth nothing. Misses and charge turns cost
   turns, so extra power can't hide them.
3. Against each target, your set uses the attack that takes the **fewest
   turns**. On a tie, it's the one that costs you less HP, then the stronger.
   Sets that tie are told apart by how hard they hit.
4. The score is the average of −log₂ of those turns over all targets, plus log₂
   of the turns you last (see your HP).
5. A move's value is how much it raises the score, shown as extra knockouts.

The log scale means halving the turns on any target counts the same. Immune
targets count as taking many turns.

A target with several possible abilities is split evenly between them.
"Walled" means your best hit is under ×1 after STAB and abilities, whatever
its power.

Three things are then counted for the whole set: how your HP holds up, what
builds up over a stretch of battles, and what state the target is in. The next
section covers all three.

## The three systems

### The timeline: what builds up

In PokeRogue your stat changes and the weather last until you switch, faint, or
reach a trainer battle, mystery encounter or new biome. That stretch is the
timeline everything that grows or runs out is counted on. Unless you pick tough
fights or one Pokémon, sets are scored half on wild stretches and half on
trainer fights.

| Fight | Enemies in a stretch | Attacks each, for a strong attacker |
|---|---|---|
| Wild | 3.7 on average, from PokeRogue's encounter rules: 79% of stretches have a second, 62% a third, 22% a sixth | about 1.2 |
| Tough fights | 5.2, the rest of the team | about 1.6 |
| One Pokémon | 3 or 4 health bars | 1 or more a bar |

**Attacks each** comes from PokeRogue's damage formula, worked out for your
Pokémon's attacking stat against every target:

- At waves 25, 55, 95, 145 and 185, averaged. Wild Pokémon are at the wave's
  base level, a trainer's average 1.17 times it. The level cap rises
  every 10 waves, and you average 88%, 96%, 98%, 99%, 99% of it
  over the 10 around each. That's from playing out one run with the game's
  experience rules: a Pokémon getting a third of the team's experience, with
  the Exp. Charms every run gives and nothing else. Later on you're back at the
  cap two or three waves after it rises.
- Your IVs count as 28, unless you [load your save](#your-own-save). Eggs keep the better of two rolls and the game keeps
  your best IV of each species, which averages 28 after five eggs. Wild
  Pokémon's IVs are random, and trainers' rise with the wave.
- With hits as strong as a best set's, measured over 69 Pokémon.
- About 1 in 8 Pokémon in tough fights has a second health bar.
- A single boss's hit stops at the end of a health bar, unless what's left over
  is worth 2 more bars (it breaks 1 more), 4 (2 more) and so on.

So a weaker attacker, or a bulkier target, makes setting up worth more.

Each turn there's a chance you faint or are forced out, which ends it: 4%
plus about 9% (11% in tough fights) divided by your bulk. Bulk is level-100 HP ×
Defense for physical hits and HP × Sp. Def for special ones, against the median;
here it's an even mix of the two. An orb's status damage adds to it, and Poison Heal takes 4% off.

- **You pick your moment to set up.** At each enemy in the stretch, the planner
  compares attacking now with setting up now, over that enemy and the ones still
  to come, and takes whichever needs fewer turns. If an enemy takes two hits, or
  one after a boost, setting up is free and the boost carries on. If it's never
  worth it, the move adds nothing.
  What the boost does to how long you last (moving first, Defense) counts in
  that choice too, when that comes out ahead.
- **Setting up is also a turn of taking hits.**
- **Weather moves** work the same way, but the weather runs out 4 turns after
  the one it takes. The planner counts the turns left at each enemy, and can set
  it up again once it's gone.
- **Moxie, Speed Boost, Torch Song and Rage Fist** count at their average over
  the attacks in a stretch.

### Your HP

Everything that costs or saves HP is counted in one unit: what a median Pokémon
loses each turn. By the damage formula, a neutral 80-power same-type hit takes
25% of its HP from a wild Pokémon and 33% from a trainer's. What your set loses
each turn decides how many attacks you get between party heals (every 10 waves).
How many turns that is goes by the species' base stats, so a nature or ability
that makes you hit harder isn't marked down for reaching the heal in fewer turns.

That is played out turn by turn, from full HP. Each turn you may take a hit
(small, normal or big), draining gives HP back, up to full, and there's a 4%
chance you're forced out. It ends when you faint or reach the party heal. A
healing move is used at the HP where it gets you the most attacks. You also get
two Hyper Potions from the shop, each giving back half your HP between enemies
without costing a turn.

| What | HP it costs or saves |
|---|---|
| Damage taken | One hit for each turn the target takes to knock out, less the last one if you move first. Physical hits are divided by your HP and Defense, special hits by your HP and Sp. Def, by the target's mix of the two |
| Defense and Sp. Def changes, screens, weather bulk | Cut that damage |
| Priority | Moves first, so it saves the hit on the turn it knocks out. Negative priority always takes it |
| Recoil | Its share of the damage dealt, which adds up to the target's HP however many hits that takes; not with Rock Head or Magic Guard |
| Moves that cost HP, Belly Drum | The HP they cost (Belly Drum's is spread over the stretch) |
| Crash on a miss | Half your HP × the chance to miss |
| Rough Skin, Iron Barbs | 1/8 of your HP each hit |
| Glaive Rush | Double damage on about half the hits you take |
| Draining | What it heals, from the damage dealt, up to full HP. Costs like recoil against Liquid Ooze |
| Status orbs, Solar Power | Their damage each turn |

### The target's condition

Statuses and stat drops only matter while the target is still standing, so they
count on the hits that follow on the same target, from the attacks each enemy
takes (above).

- **Damage over time** (poison, burn, binding, Salt Cure, Leech Seed) is worked
  out one way, whether it comes from an attack, a status move or a blocked
  Protect: for each target, how many attacks a knockout takes with the status
  hurting it every turn from when it lands. So it does nothing for a one-hit
  knockout and the most against walls. Bad poison grows each turn.
- **Statuses** also stop some of the target's hits:
  burn half its physical damage, paralysis 1 turn in 8 (PokeRogue's rate) and
  half its Speed, sleep one turn or two, freeze about the same, confusion a
  third. A flinch stops its hit if you moved first. Binding moves (Whirlpool,
  Infestation) take 1/8 of its HP a turn, and Salt Cure 1/16, or 1/8 from Water
  and Steel types.
- **Status moves** (Will-O-Wisp, Toxic, Thunder Wave, Spore, Yawn, Leech Seed)
  take a turn first. For each target, using one and then attacking is compared
  with just attacking: the turns each takes, and the HP you lose in them. It's
  only used where it comes out ahead, once a target. A miss wastes the turn.
  It isn't used against a target you'd lose to anyway (it takes all your HP, and
  a healing move can't keep up), since dragging that out gains nothing.
  Type and ability immunities count, including Grass types and powder, and Dark
  types if you have Prankster. Making the target easier to catch isn't scored.
- **Protect** and the like are used every other turn (more in a row mostly
  fails), under the same rules: you skip a hit while poison, Leech Seed,
  binding moves and Salt Cure keep hurting the target. A contact move blocked
  by Baneful Bunker or Burning Bulwark poisons or burns it, and Spiky Shield
  takes 1/8 of its HP.
- **Stealth Rock and Spikes** as moves count the same as from an attack (Stone
  Axe), except that they take a turn each stretch, and Spikes is one layer.
- **Drops to the target's stats** (Lumina Crash) help those later hits.
- **Hex, Venoshock and the like** double on the later hits if your ability or
  the move itself gave the target the status. A status move first doubles all of them
  (but not Wake-Up Slap or Smelling Salts, which cure it).

### Judgment calls

These aren't in PokeRogue's code and can't be worked out from it:

| Number | Value | Why |
|---|---|---|
| Mix of fights | Half wild, half trainers | Wild waves are most of a run, trainers are what ends it |
| Potions | 2 Hyper Potions between party heals | The shop sells them, but money is shared with the rest of the team |
| Being forced out | 4% a turn | Forced switches and the like |
| Fainting, for how long boosts last | Half the share of HP lost each turn | You switch out or heal before many knockouts |
| Your IVs and level | 28, and 88% of the level cap early to 99% late | A regular player's, from the game's experience rules |

## Targets

| Setting | What is scored |
|---|---|
| Fully evolved Pokémon (default) | Every fully evolved Pokémon |
| All Pokémon | Every Pokémon and form |
| Tough fights | Every Pokémon the rivals, evil team admins and bosses, gym leaders, and Elite Four and Champion can field, evolved |
| One Pokémon | A single target, using its real Defense and Sp. Def |

## The damage estimate

    power × accuracy × hits × your attacking stat × STAB × type effectiveness

- **Attacking stat** is relative to your better one, after your nature and
  abilities like Huge Power.
- **STAB** is ×1.5, or ×2 with Adaptability. Your STAB types are your
  Pokémon's own; a Tera type adds to them (below). Protean and Libero make
  every move STAB (×2 with Adaptability too), except while Terastallized.
- **Abilities on both sides** count: Levitate, Flash Fire, Thick Fat, Filter,
  Fluffy, Wonder Guard, Bulletproof and so on on the target; Technician,
  Pixilate and the other -ate abilities (Dragonize too), Normalize, Tough Claws,
  Sheer Force, Tinted Lens, Scrappy, Mold Breaker, Fire Mane, Dark and Fairy
  Aura (×1.33 to their type), Sword and Beads of Ruin (×1.33 to physical or
  special hits, as the target's Defense or Sp. Def drops), Neuroforce (×1.25
  on super-effective hits), Parental Bond (×1.25: a second hit at a quarter
  power, on single-hit moves that don't charge), Analytic (×1.3 by your chance
  of moving last against each target), Blaze, Torrent, Overgrow and Swarm
  (×1.075 to their type: ×1.5 on the 15% or so of attacks made at a third of
  your HP or less) and so on on yours. Your passive can be added.
- **The target's weather**: against Primal Kyogre's heavy rain your Fire moves
  fail and Water ones get ×1.5, against Primal Groudon's harsh sun the
  reverse, and Mega Rayquaza's strong winds leave nothing super effective on
  its Flying type. Mold Breaker doesn't get past weather.
- **Multiscale and Shadow Shield** halve hits at full HP, counted on about 60%
  of the hits you open with (×0.7). A multi-hit move takes the halving on its
  first hit only (×0.9 for 2–5 hits).

**Your abilities that cut the damage you take** count as bulk:

- Type immunities and resistances (Levitate, Water Absorb, Thick Fat, Filter):
  each target uses its best move against you, one of its own types or a neutral
  one, with and without the ability. What an absorbed hit heals or boosts isn't
  counted.
- Fur Coat, Ice Scales and Fluffy cut physical, special or contact hits.
- Intimidate lowers only the first enemy's Attack in a stretch, and Disguise and
  Ice Face block one hit in it: PokeRogue brings them back at the next trainer
  battle or new biome, not each wild battle.
- Multiscale, Shadow Shield and Tera Shell halve hits at full HP, and Sturdy
  survives one, as your HP is played out. Typical hits don't knock you out from
  full HP, so Sturdy rarely adds anything.
- Stamina and Weak Armor change your stats as you're hit, played out attack by
  attack: the more Speed Weak Armor gives you, the less often you're hit.
- Wonder Guard isn't counted.

### Accuracy

A miss wastes the turn and hands the target a free hit, so accuracy counts
more than its share: a move takes **1 / accuracy^1.5** times as many turns.

| Move | Accuracy | Turns |
|---|---|---|
| Fire Blast | 85% | ×1.28 |
| Focus Blast | 70% | ×1.71 |

- Moves that roll accuracy on every hit (Triple Axel) count their expected hits.
- Each Wide Lens adds 5 points to the move's accuracy, before anything
  multiplies it. Only the final chance is capped at 100, so with Hustle a
  100% move and 3 lenses hits 115 × 0.8 = 92% of the time.
- Compound Eyes multiplies accuracy by 1.3, Victory Star by 1.1, Hustle
  (physical moves) by 0.8.
- No Guard on either side makes every move hit, and moves that never miss
  (Aerial Ace, Swift, Aura Sphere…) skip all of these.

### Critical hits

Counted at their expected value. A crit does ×1.5 (×2.25 with Sniper).

| Crit stage | 0 | 1 | 2 | 3+ |
|---|---|---|---|---|
| Chance | 1/24 | 1/8 | 1/2 | always |

High-crit moves (Psycho Cut) start a stage up, and Super Luck and the
crit-boost setting add stages. Moves like Wicked Blow always crit. Battle Armor
and Shell Armor block them.

### Turn costs and conditions

These divide how much a move does a turn. All but Eruption's cost turns, not
power.

| Move | Factor | Why |
|---|---|---|
| Charging, recharging, Burn Up, Double Shock | ×0.5 | A turn lost, or the type used up |
| Gigaton Hammer, Blood Moon | ×0.75 | Can't be used twice in a row |
| Future Sight, Doom Desire | ×0.6 | Land two turns later |
| Eruption, Water Spout, Dragon Energy | ×0.85 | Full power only at full HP |
| Sucker Punch, Thunderclap | ×0.9 | Fail if the target isn't attacking |
| Poltergeist | ×0.95 | Fails if the target holds no item |

One-hit-KO moves are left out: bosses and higher-level targets are immune.

### Moves with their own rules

| Move | Counted as |
|---|---|
| Knock Off | ×1.4 (×1.5 against trainers), as most targets hold an item |
| Fickle Beam | Its 30% chance of double power |
| Collision Course, Electro Drift | ×1.33 on super-effective hits |
| Psyshock, Psystrike, Secret Sword | ×1.05 across a pool; against one target, its real Defense |
| Photon Geyser, Tera Blast, Shell Side Arm | Whichever attack stat is higher after boosts (a tie goes special) |
| Foul Play | The target's Attack against yours, by level and IVs at five points of a run; your own boosts don't help |
| First Impression, Fake Out | Used once to open a fight, then your best attack, where that beats attacking throughout. Works on every wild Pokémon, but only the first of a trainer's, and not where a setup, weather or hazard move takes the first turn. Fake Out's flinch also stops a hit |
| Avalanche, Revenge | Doubled three times in four (the target usually hits first) |
| Bolt Beak, Fishious Rend | Doubled by your chance of moving first |
| Moves hitting both foes | ×1.05 (×0.95 if they also hit your partner) |
| Judgment, Multi-Attack | The type of Arceus's or Silvally's form (Normal for anyone else) |
| Ivy Cudgel, Raging Bull | The mask's or breed's type on Ogerpon and Paldean Tauros |
| Steel Beam, Mind Blown | Cost half your max HP (free with Magic Guard; see your HP) |
| Stored Power, Power Trip | 20 power, plus 20 for each positive stage your set's boosting move and abilities give (Calm Mind: 60, Quiver Dance: 80), on the boosted attacks |
| Payback | Doubled by the target's chance of moving first |
| Gyro Ball | 25 × the target's Speed ÷ yours, up to 150, against each target |
| Electro Ball | 40 to 150 by how much faster you are than each target |
| Low Kick, Grass Knot | 20 to 120 by each target's weight |
| Heavy Slam, Heat Crash | 40 to 120 by how many times heavier you are than each target |
| Crush Grip, Wring Out, Hard Press | 85% of their full-HP power (102, 102, 85), as later hits find the target lower |

Speeds for Gyro Ball and Electro Ball count your nature and the same levels and
IVs as moving first does, averaged over the target ±10%.

### Moves that double under a condition

| Move | Condition in PokeRogue | Counted as |
|---|---|---|
| Hex, Infernal Parade | Target has a status (Hex: or Comatose) | Doubled by the chance an earlier hit statused the target (below) |
| Venoshock, Barb Barrage | Target is poisoned | The same, for poison |
| Smelling Salts, Wake-Up Slap | Target is paralyzed / asleep (Wake-Up Slap: or Comatose) | The same |
| Brine | Target under half HP | ×1.3 (×1.5 against one Pokémon, a boss with several health bars) |
| Acrobatics | 110 power, less 11 for each held item stack you have | ×1.2 (about four stacks; later in a run, more) |
| Rage Fist | +50 power for each hit you've taken since you were sent out, up to 350 | Hits build up like your stat stages, across wild battles: about 0.7 a turn (1 against a boss) over the attacks before, plus this turn's if the target moves first. About 120 power on a mid-speed Pokémon against wild targets |
| Last Respects | +50 power for each of your party that fainted since the last trainer battle or new biome | ×1.25 |

The status can come from any attack in your set or your ability (Toxic Chain,
Poison Touch), on the hits you make on the same target before it (see the
target's condition). Immune targets (by type, ability or your Misty Terrain)
don't count.

Left at their listed power, as their conditions are rare or can't be planned:
Lash Out, Stomping Tantrum, Temper Flare, Retaliate and Assurance. Rollout, Ice
Ball, Fury Cutter and Echoed Voice are counted at their first use, since they
only grow if you use nothing else. Bitter Malice has no power boost in
PokeRogue.

## Tera

Pick a Tera type under More options. PokeRogue gives one Tera every 10 waves,
and it ends at the next trainer battle or new biome, so attacks are scored
both Terastallized and not, mixed by the share of attacks a Tera covers:

| Fight | Counted as Terastallized on |
|---|---|
| Wild | a third of attacks (about one boost window in each 10 waves) |
| Tough fights | half (below) |
| One Pokémon | every attack (you'd save it for that fight) |

Tough fights are the rivals (waves 8, 25, 55, 95, 145, 195), the evil team
admins and bosses (66, 114, 115, 164, 165), six gym leaders, and the Elite Four
and Champion (182 to 190). In Classic the Tera Orb is the reward for the
wave-95 rival, and before you have it Tera doesn't matter, so only the 14
fights after it count. The rivals and three gym leaders get a Tera each, the
admin and boss at 114 and 115 share one (with the wave-120 gym, when gyms fall
on X0 waves), as do 164 and 165, and the five Elite Four and Champion fights
share one. That makes 7 or 8 Teras over 14 fights, about half.

While Terastallized:

| Tera type | STAB on it |
|---|---|
| One of your types | ×2 (×2.25 with Adaptability, the cap) |
| A new type | ×1.5 (Adaptability doesn't apply to it); your own types keep theirs |

- Tera Blast becomes your Tera type, physical or special by your higher attack.
  Out of Tera it stays Normal. It's counted without the Tera STAB, picked type
  or not: that STAB comes with whichever Tera type you give a Pokémon, so it
  isn't what Tera Blast's type adds.
- Your Tera-type moves under 60 power are raised to 60 (single-hit moves
  without priority).
- **With no Tera type picked**, Tera Blast is tried in each type where it adds
  coverage you don't otherwise have, and listed as its best one ("Tera Blast
  (Ice)"). The Tera type dropdown marks that type, and adding it picks the
  type, which scores Tera Blast the same. Left out are your own types and any type you have
  a decent move of (at least 75% of Tera Blast's power × accuracy, with your
  attacking stat and the move's drawbacks, STAB aside). Terastallizing into
  those boosts your moves of that type too, and those moves hit it without the
  Tera, so Tera Rock with Rock Slide beats Tera Blast (Rock).
- Only offense is counted: the type change to your defenses isn't. Stellar
  isn't offered.

## Speed and priority

Your chance of moving first is judged against each target from your Speed stat
and its own, at the same levels and IVs as [the damage](#the-damage-estimate):
you outlevel wild Pokémon, and trainers' less so. Luck in IVs and natures blurs
it, so a gap of about 8 base points is 3:1.

- What moving first is worth is part of [your HP](#your-hp): the frailer you are,
  the more it saves.
- Triage and Gale Wings (at full HP) give priority; Queenly Majesty, Dazzling
  and Armor Tail block it.
- Quick Draw lets you move first 30% of the time with moves of no priority,
  priced like priority used 30% of the time.

## Side effects

| Effect | Value |
|---|---|
| Lock-in then confusion | ×0.6 (×0.8 with Own Tempo) |
| Contact with Flame Body, Static, Poison Point, Effect Spore | A 30% chance of a status: burn costs physical moves 25%, others 6%; paralysis 12%, poison 6%, sleep 15%. Not if you're immune, already statused by an orb, or gain from it (Guts and the like) |
| Sappy Seed's Leech Seed | 1/8 of the target's HP on each turn after it lands, all of which heals you (not on Grass types or Magic Guard) |
| Stealth Rock, Spikes (Stone Axe, Ceaseless Edge) | The chip helps every move against later targets: set on the first, it meets every one after it in the stretch (the rest of a trainer's team, or the wild Pokémon before the next reset; nothing against a single target, which is already in). Each Ceaseless Edge hit adds a layer of Spikes, up to 3 (1/8, 1/6, 1/4 of HP), counted as one for each enemy before. Stealth Rock has one layer |
| Reflect, Light Screen (Baddy Bad, Glitzy Glow) | See below |

**Screens** set by an attack follow PokeRogue's rules. A screen lasts 5 turns
counting the one it's used on, and using the move again doesn't refresh it, so
keeping it up takes one attack in 5 and covers every enemy turn if you move
first, 4 in 5 if not. It halves physical (Reflect) or special (Light Screen)
damage, or cuts it by a third in double battles (about 1 in 8). Crits and
Infiltrator go through it. The damage it saves is part of your HP, by the
share of each target's hits it applies to (from its Attack and Sp. Atk). If the screen move
isn't your best hit on a target, that one attack in 5 costs its difference.
Reflect, Light Screen and Aurora Veil themselves aren't suggested: a turn
without damage costs more than this. Moves that break screens (Brick Break)
aren't counted.

Long Reach makes your moves non-contact, which avoids the contact costs (and
Fluffy's halving, and Tough Claws' boost).

**Secondary effects** are weighted by their chance (see the target's condition),
and skipped on targets immune by type or ability.

Toxic Chain adds a 30% chance of bad poison to every hit, Poison Touch 30%
poison to contact moves, and Stench 10% flinch to moves that don't flinch
already. Serene Grace doubles a move's own chances, and Sheer Force removes
them, which in PokeRogue includes effects listed at 100% (Torch Song's boost,
the hazards). Neither touches these abilities' chances.

Recoil, lock-in, crashes, stat changes, hazards, draining, statuses, priority
and double-battle targeting can be switched off under More options. Crits,
turn costs and conditions always count.

## Stat changes

Valued the same way for attacks and for boosting moves.

| Stat | Value |
|---|---|
| The stat you attack with | Its real multiplier (+1 ×1.5, +2 ×2, −2 ×0.5) |
| Defense, Sp. Def | Its real multiplier on the damage you take |
| Speed | What it does to your chance of moving first |

Contrary flips your own changes and Simple doubles them. Clear Body, White
Smoke, Full Metal Body and Mirror Armor on the target block your drops to it
(Big Pecks only Defense drops), and Defiant and Competitive answer them with
+2 Attack or Sp. Atk: ×(1 − 0.15 × the chance of a drop).

### Boosts from abilities

Some abilities raise your stats for free. Since stat changes carry across
wild battles, these build up, and are counted at their average over
the attacks in a stretch (see the timeline):

| Ability | Stages |
|---|---|
| Moxie, Chilling Neigh, As One (Ice Rider) | +1 Attack per KO |
| Grim Neigh, Soul-Heart, As One (Shadow Rider) | +1 Sp. Atk per KO (Soul-Heart: any Pokémon fainting) |
| Beast Boost | +1 to your highest stat per KO |
| Speed Boost | +1 Speed each turn after the one you're sent in |
| Intrepid Sword, Dauntless Shield | +1 Attack / Defense whenever you're sent out, which is when stages reset |
| Download | +1 Attack against targets with lower Defense than Sp. Def, else +1 Sp. Atk: split by the pool's share |

The k-th attack in a window has had k − 1 turns, and KOs come once per attacks
each enemy takes (above), so more often for harder hitters, and never against a
single boss (it has several health bars). The
counted stages are shown beside your Pokémon. A boosting move adds to them,
and gains less from the start it gets.

### Stat changes from attacks

An attack's changes to your own stats build up (below). A change to the target counts on the hits you
still make on it.

**Attacks that raise or lower your own stats** (Torch Song, Close Combat) build
up like Moxie, since the stages stay from one enemy to the next. They change
every hit that uses the stat, the damage you take and who moves first:

- They count at their average over the stretch: stages per use × the share of
  targets the attack is used on × the attacks that came before.
- The attack is used where it's your best hit, or a little more often for the
  sake of the boost if that comes out ahead. Against a single boss it's then the
  attack that's scored too, as there's no next enemy to carry the boost to.
- A boosting move adds to the same stages, so Calm Mind beside Torch Song gains
  less than beside a plain attack.

## Boosting moves

A boosting move multiplies every hit that uses the boosted stat, after the turn
it takes (see the timeline).

- A boost to a stat none of your moves use adds nothing (Growth's Sp. Atk on a
  physical attacker).
- Targets with Unaware ignore your boosts.
- **A moveset gets one boosting move**, and weather moves count as one.

## Healing moves

A healing move gives back HP but takes a turn. The planner uses it at the
HP where it helps most (see your HP), so it's worth the most when the heal
outpaces the damage you take, and nothing when your set already loses little.
**A moveset gets one healing move**, beside its boosting move.

- A healing turn is a turn you don't attack.
- Healing past full HP is wasted.
- Potions leave less for it to do.
- Draining attacks, Defense boosts and screens leave less for it to do.

| Move | Heal |
|---|---|
| Recover, Roost, Slack Off, Soft-Boiled… | 50% |
| Morning Sun, Synthesis, Moonlight | 50%; 67% in sun, 25% in other weather |
| Shore Up | 50%; 67% in sand |
| Life Dew, Jungle Healing, Lunar Blessing | 25% |
| Wish | Counted as 35% (lands a turn late) |
| Rest | Counted as 20% (two turns asleep) |
| Strength Sap | The target's Attack against your HP (level 100, average IVs), a little more against physical attackers for their −1 Attack; Liquid Ooze turns it into damage |

Triage gives heals ×1.15.

## Weather

Weather counts only when **you set it yourself**.

- **An ability or unlocked passive** (Drought, Drizzle, Sand Stream, Snow
  Warning, Orichalcum Pulse, Primordial Sea, Desolate Land) sets it with no
  turn spent, every time PokeRogue sends your Pokémon out: at the start, and
  again at each trainer battle and new biome, when weather resets. It lasts 5
  turns, so it covers all of a boost's attacks against wild targets and about
  80% against a tough fight's team.
- **Mega Sol** makes your own moves act as in sun all the time, whatever the
  weather, so it counts on every attack.
- **A weather move** (Sunny Day, Rain Dance, Sandstorm, Hail, Snowscape) takes
  the boosting-move slot, costs a turn, and covers the 4 attacks after it. With
  a weather ability it isn't suggested.

Attacks in weather and out of it are scored separately and mixed by the share
of attacks each covers.

| In weather | Effect |
|---|---|
| Sun / rain | Fire and Water ×1.5 or ×0.5; in harsh sun or heavy rain the weakened type fails |
| Hydro Steam | Boosted in sun |
| Weather Ball | 100 power and the weather's type (can be your best STAB of that type) |
| Thunder, Hurricane | Always hit in rain, 50% in sun |
| Bleakwind, Wildbolt, Sandsear Storm | Always hit in rain |
| Blizzard | Always hits in snow or hail |
| Solar Beam, Solar Blade | No charge in sun; half power in other weather |
| Electro Shot | No charge in rain |
| Chlorophyll, Swift Swim, Sand Rush, Slush Rush | +2 Speed |
| Solar Power | ×1.5 on special hits, for 1/8 of your HP a turn |
| Sand Force | ×1.3 on Rock, Ground and Steel moves |
| Orichalcum Pulse, Flower Gift | ×1.33 / ×1.5 on physical hits |
| Protosynthesis | ×1.3 on your highest stat (or +1 Speed) |
| Growth | +2/+2 in sun |
| Morning Sun, Synthesis, Moonlight, Shore Up | See healing above |
| Rock types in sand, Ice types in snow | ×1.5 Sp. Def / Defense |

## Multi Lens

In PokeRogue a Multi Lens doesn't add damage: each one (up to 2) turns a quarter
of a hit into an extra strike. What you gain or lose is everything that comes
with each strike:

- **Changes to your own stats**: with two, Power-Up Punch and Torch Song raise
  your attack by 3 a use, and Close Combat and Draco Meteor drop your stats three
  times. Later strikes of the same use already feel it.
- **Changes to the target's stats and status chances** roll on every strike, so
  a 30% burn becomes 66% with three.
- **Ceaseless Edge** adds a layer of Spikes with each strike.
- **Rough Skin, Flame Body and the like** answer every contact strike.
- **A boss's health bars** each stop one strike, not the whole attack.

It does nothing for moves that already hit several times, moves that charge,
Uproar, Rollout and Ice Ball. Draining, recoil and accuracy work as for one hit.
Parental Bond's second strike counts the same way, with its damage on top.

## Terrain

Like weather, terrain counts only when **an ability or unlocked passive sets
it**: Electric Surge and Hadron Engine (Electric Terrain), Psychic Surge, Misty
Surge and Grassy Surge. PokeRogue sets it on every switch-in and again at each
new biome, for 5 turns, so it's counted on the same share of attacks as
ability weather. If you also have a weather move, its weather is counted as
falling inside the terrain's turns.

Most effects need the Pokémon to be **grounded**: not Flying type and without
Levitate. "You" effects need you grounded, and "target" effects need the
target grounded, worked out per target.

| In terrain | Effect |
|---|---|
| Electric, Grassy, Psychic | Moves of that type ×1.3 (you grounded) |
| Terrain Pulse | 100 power and the terrain's type: Electric, Grass, Psychic or Fairy (you grounded; can be your best STAB of that type) |
| Rising Voltage | ×2 on grounded targets in Electric Terrain |
| Expanding Force | ×1.5 in Psychic Terrain (you grounded) |
| Psyblade | ×1.5 in Electric Terrain (you grounded) |
| Grassy Glide | +1 priority in Grassy Terrain (you grounded) |
| Psychic Terrain | Your priority moves fail on grounded targets |
| Misty Terrain | Dragon moves halved on grounded targets, which also can't be statused or confused |
| Electric Terrain | Grounded targets can't be put to sleep |
| Grassy Terrain | Earthquake, Bulldoze and Magnitude halved on grounded targets |
| Hadron Engine | ×1.33 on special hits in Electric Terrain |
| Quark Drive | ×1.3 on your highest stat (or +1 Speed) in Electric Terrain |
| Surge Surfer | +2 Speed in Electric Terrain |
| Grass Pelt | ×1.5 Defense in Grassy Terrain |

Not counted: terrain moves (Electric Terrain and the like), Seed Sower, biome
terrain, Grassy Terrain's healing (it heals both sides), Misty Terrain stopping
your own orb's status while you're grounded, and what terrain does to the moves
used against you.

## Status orbs and Facade

Facade is 70 power, and 140 while you're burned, poisoned or paralyzed; it
also skips burn's halving. That only happens reliably with a Flame Orb (burn)
or Toxic Orb (bad poison), so under More options a status orb can be held:

| Setting | Holds |
|---|---|
| Auto (default) | An orb only when your ability, or your passive if unlocked, gains from the status: Toxic Orb for Toxic Boost or Poison Heal (so Guts with a Poison Heal passive gets both); otherwise Flame Orb for Flare Boost, Guts or Marvel Scale, or the Toxic Orb for those last two if you can't be burned or have Magic Guard (no status damage either way, and no burn halving) |
| None, Flame Orb, Toxic Orb | That; an orb whose status your type or ability blocks does nothing |

While holding one:

| Effect | |
|---|---|
| Facade | 140 power |
| Guts | Attack ×1.5, and no burn halving |
| Toxic Boost (poisoned) | Physical moves ×1.5 |
| Flare Boost (burned) | Special moves ×1.5 |
| Marvel Scale | Defense ×1.5 (bulk) |
| Burn, without Guts | Physical moves other than Facade halved |
| Status damage | Burn: 1/16 of your HP a turn. Bad poison: 1/16, 2/16… a turn, starting over each battle, averaged over its attacks (one wild Pokémon, or a whole team), up to the 5 turns it leaves you standing. It shortens boosts (above). None with Magic Guard; Poison Heal heals 1/8 a turn instead |

Guts with Comatose is always on, orb or not (Facade isn't: it needs a real
status). Quick Feet isn't included: in PokeRogue it only works while paralyzed. Being
statused also blocks other statuses; that isn't counted.

## Your own save

Load the file from the game's Manage Data > Export Data, and each Pokémon uses
what its family has in it. It's read in your browser, which keeps only the parts
below, and nothing is uploaded.

| From the save | What it does |
|---|---|
| IVs | Used in place of 28; 2 IVs are worth 1 point of base stat |
| Egg moves | Ticks the ones you have |
| Abilities, passive | Starts on the first ability you have, and the passive if it's unlocked; the others are marked |
| Natures | The default is the best one you have |

You can still change any of it by hand. Pokémon you haven't caught count as
having everything.

## Natures and physical, special or mixed

Your nature raises one stat by 10% and lowers another, which moves your
attacking stats, Speed and bulk. The default is the nature of the best plan
below. Until the plans have been compared, which takes a moment, it's a guess by
whichever attacking stat is higher.

Above the movesets, the planner finds the best full moveset three ways and
compares them on total damage, which is where your attacking stats and nature
count:

| Plan | Moves | Nature |
|---|---|---|
| Physical | Physical only | Adamant, Jolly, Impish or Careful |
| Special | Special only | Modest, Timid, Bold or Calm |
| Mixed | Either | Lonely, Naughty, Mild, Rash, Hasty, Naive or Hardy |

The set is found with the first nature (for mixed, Lonely or Mild, whichever
raises the attack the better single-category plan uses), then scored again with
the others, and the best is kept. Natures within half a percent of it are listed
as about the same.

Mixed is recommended only if it beats the better single-category plan by 3%.

## How sets are found

A moveset has up to four moves, with one boosting move, one healing move and
one status move (Toxic, Spore), one Protect and
one hazard move at most. Curse is a boosting move, except for Ghost types. STAB moves get no guaranteed place. Trying every set would take minutes,
so the planner:

1. Keeps the three best attacks of each type and category, plus status moves
   and attacks with an effect of their own or that need weather.
   Moves strictly worse than another it can learn (Defense Curl next to Cotton
   Guard) are left out, and so is weather that helps nothing it has.
2. Fills a set one move at a time, once with each boosting or healing
   move and once with neither. Boosting moves are also tried starting from your
   best physical and best special attack.
3. Swaps single moves in the best few until nothing helps.

This runs on a sample of the targets, then the best sets are compared on all of
them. Moves you've added yourself always stay in.

The STAB attacks in the best set become your starting moveset. Removing one just
takes it out of your moveset: nothing replaces it, and the best sets can still
use it. Attacks of the
same type that could replace one for under 5% less are listed under it. If the
set skips one of your STAB types, the page says how much less the best attack
of that type would do in its place.

In the ranking, other moves of the same type that add at least 80% as much as
its best are listed under it as close, for rows that add at least 1%.

## Not modelled

Moves whose value goes to a teammate or that need one (Parting Shot, Baton Pass,
and the switch on U-turn and Volt Switch), Toxic Spikes, Sticky Web, Endure,
Curse on Ghost types, Substitute, Taunt, Trick Room, Tailwind, and status moves that only lower the
target's stats.

Tera's effect on your defenses, Stellar Tera, terrain you don't set with an
ability (above), held items other than
Wide Lens, Multi Lens, crit items and status orbs, weather you don't set yourself (biome weather), what
weather does to the damage you take, stat changes' effect on Gyro Ball and Electro Ball, Stakeout, Supreme
Overlord, a target's Sturdy and Tera Shell, and the other moves whose power depends on the situation (Return,
Magnitude and Punishment are marked "varies"; the rest are above).
