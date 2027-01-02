# PokeRogue Moveset Planner

Live at https://pokebunny.github.io/pokerogue-moveset-planner/

A moveset planner for [PokeRogue](https://pokerogue.net). Most coverage
calculators treat every move type the same. This one finds your Pokémon's best
full movesets from the moves it can actually learn (level-up, TM, egg and rare
egg moves), then ranks the rest by how much damage they add to the STAB moves
the best set uses. That way, hitting the Pokémon that resist your STAB counts the most,
and stat-boosting and healing moves compete on equal terms: a boost or a heal
multiplies every hit, so it wins when there's little coverage left to gain. A
moveset gets one boosting, one healing and one status move at most, so the rest of its
slots go to attacks. Weather counts when your Pokémon sets it itself: a weather
ability does it for free, a weather move costs a turn like any boost.

## How it scores

Each move gets a damage estimate against each target: power × accuracy × hits ×
the attacking stat it uses × STAB × type effectiveness. Both sides' abilities
are taken into account (Levitate, Flash Fire, Thick Fat, Filter, Adaptability,
Pixilate, Technician, Tinted Lens and so on), and your passive can be added.
PokeRogue's damage formula turns that into the turns each target takes to knock
out, and the score is how many your set can knock out before you go down.
Setting up, healing, draining, recoil and priority all count in turns or HP.
[SCORING.md](SCORING.md) has the details and lists what isn't modelled.

Targets can be every fully evolved Pokémon, every Pokémon and form, the tough
fights (rivals, evil teams, gym leaders, Elite Four and Champion), or a single
Pokémon (scored against its real Defense and Sp. Def).

## Data

`data/pokerogue.json` is generated from PokeRogue's source code by
`scripts/extract.py`. The script reads the TypeScript as text and never runs it.
A GitHub Action (`.github/workflows/update-data.yml`) regenerates the file
every Monday and commits it if anything changed. You can also run it by hand
from the Actions tab.

To regenerate it locally:

```sh
git clone --depth 1 https://github.com/pagefaultgames/pokerogue ../pokerogue
git clone --depth 1 --filter=blob:none --sparse https://github.com/pagefaultgames/pokerogue-locales ../locales
git -C ../locales sparse-checkout set en
python3 scripts/extract.py ../pokerogue ../locales data/pokerogue.json
```

## Checking a scoring change

`scripts/check.js` checks what must hold whatever the scoring is tuned to: the data
is complete, boss health bars follow the game's rule, a save from the game loads, every option works, a
better move or boost never scores worse, and the page loads without errors. It
takes about a minute, and needs Node 18.2+ and Chrome or Edge but no packages. GitHub runs it on every push to
`main`, and the weekly data update only goes live if it passes.

```
node scripts/check.js
```

`scripts/scores.js` scores every Pokémon with the page's own code (Node 18+, no
packages, about a minute). Save the scores before a change, then compare to see
which sets and move scores it moved:

```sh
node scripts/scores.js save before.json
node scripts/scores.js compare before.json
```

## Running it

It's a static site: `index.html`, `app.js` and the data file. Serve the folder
with something like `python3 -m http.server` and open http://localhost:8000.
Opening `index.html` directly from disk won't load the data.

GitHub Pages serves it straight from the `main` branch, so every push to
`main` is live within a minute or two.

## License

AGPL-3.0, the same as PokeRogue, whose data this is built from. This is a fan
tool and isn't affiliated with PokeRogue or Pagefault Games. Pokémon is © Nintendo,
Game Freak and The Pokémon Company.
