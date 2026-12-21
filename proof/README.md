# Machine-checked proof of the advisory speed rule

`src/Lib.antt` defines `advisory e f R` and proves facts about it in
[AnTT](https://github.com/anthropics/rattle/tree/main/antt), a proof assistant. All values are natural
numbers: `e` and `f` in percent, `R` in metres, speed in km/h. A speed `v` fits a bend when
`100 * v * v <= 127 * (e + f) * R`. The definition tries each multiple of 5 from `5 * (e + f + R)`
down and returns the first that fits, or 0.

## What is proved

For every `e`, `f` and `R`:

| Theorem | Statement |
|---|---|
| `safe` | The advisory speed fits, so rounding never goes above the design-standard speed. |
| `multiple_of_5` | The advisory speed is a multiple of 5. |
| `largest` | Every multiple of 5 that fits is at most the advisory speed. |
| `tight` | The advisory speed plus 5 does not fit. |
| `monotone` | If `R <= S`, the advisory speed for `R` is at most the one for `S`. |

No axioms are used. CI checks the proof with `antt`, then checks it again with AnTT's slow kernel,
`antt-core`, which prints the full statements in the log.
[This run](https://github.com/andringodson/Valaivu/actions/runs/50842312574) accepted all five
(logs expire after 90 days; run the workflow again for a new one).

## What is not proved

This is a proof about a model of the rule, not about the deployed code.

- The Python code in `pipeline/` is not proved. `test_advisory.py` tests it against the proved
  definition for whole radii from 0 to 2000 m, with the constants in `config/model.json`.
- `test_advisory.py` holds a hand-written copy of the definition. Nothing proves that the copy is exact.
- The physics is not proved. The formula comes from IRC:73-1980, clause 9.4.
- The radius measured from the map, and the road banking and friction assumed for a bend, are inputs.
  If they are wrong, the advisory speed is wrong.
- AnTT is a research preview. The result rests on its kernels, on its built-in arithmetic
  (the `nat` extension) and on the statements meaning what they appear to say.

## Run it again

The Python comparison needs only Python 3:

    python proof/test_advisory.py

The proof runs in GitHub Actions: open the `proof` workflow and choose "Run workflow". It builds AnTT at
a pinned commit and caches the binaries. To run it by hand on x86-64 Linux, follow the steps in
`.github/workflows/proof.yml`, with a clone of `anthropics/rattle` in `rattle/` at the repository root.

## Credits

AnTT is by Anthropic, in [anthropics/rattle](https://github.com/anthropics/rattle), under Apache-2.0.
The proof also uses its `std` and `native` libraries, parts of which are ported from other projects
listed in its `antt/NOTICE.md`. None of that code is copied here.
