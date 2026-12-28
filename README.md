# AP STEM Visualizers

Interactive visual lessons for AP Calculus BC and AP Physics C: E&M. They let students change a system, predict what will happen, and see why it behaves that way.

| Project | Covers | Where |
| --- | --- | --- |
| **AP Calc BC visualizer** | Integration, u-substitution, parametric equations, vector-valued functions | The app at the root of this repo |
| **FEVU and Capacitors** | Electric force, field, potential energy, potential, capacitors, RC circuits | [`fevu-and-capacitors/`](fevu-and-capacitors) ([live version](https://fevu-and-capacitors.vercel.app)) |

## FEVU and Capacitors

A single page with no build step: open `fevu-and-capacitors/index.html` in a browser. See [its README](fevu-and-capacitors/README.md) for what's inside.

## AP Calc BC visualizer

Interactive models for AP Calculus BC: integration, parametric equations and vector-valued functions. Thirteen topics, including a full u-substitution module (spot the u, step-by-step worked examples, and the strip picture of why it works), each with what you need to understand, an interactive model, a predict-then-check question, the formula linked to the picture, a common misconception and AP exam notes.

### Run it

```bash
npm install
npm run dev        # open the URL it prints
npm test           # math and registry unit tests (Vitest)
npm run build      # type-check and build to dist/
npm run test:e2e   # Playwright smoke test (needs `npx playwright install chromium` once)
```

### Put it on Vercel

From this folder, run `npx vercel --prod` and follow the prompts (log in, accept the detected Vite settings). Vercel builds it with `npm run build` and serves `dist/`.

### How it's organized

- `src/modules/registry.ts`: the three tracks (with their "you should be able to" checklists) and the thirteen modules (id, title, question, prerequisites, BC flag). `leadsTo` is filled in automatically from prerequisites.
- `src/modules/index.ts`: maps each module id to its component. The 3D volumes module (I8) loads on demand from `App.tsx`.
- `src/modules/<id>/`: one folder per module. `src/modules/usub/` is the u-substitution module (I4). `src/modules/curves.ts` holds the shared parametric curves.
- `src/math/`: every number the app shows comes from here (adaptive Simpson integration, Riemann sums, derivatives, parametric and volume helpers, safe function parsing with mathjs).
- `src/components/`: the shared pieces. `ModuleLayout` is the page every module uses (question, model, key ideas, try-this prompts, predict, linked formula, misconception, AP exam notes, links). `FormulaLink` color-matches formula terms to the picture. `PredictPrompt`, `Slider`, `PlayPause`, `FunctionPicker` and `Graph` (a Mafs wrapper) are the rest.
- `src/theme.ts`: the color language. Each color means one thing everywhere (f, rate, area, negative area, position, velocity, acceleration).

### Add a module

1. Add an entry to `raw` in `src/modules/registry.ts`, and a checklist line for its track.
2. Create `src/modules/<id>/<Name>.tsx` that renders `<ModuleLayout id="..." ... />` with every part.
3. Add it to `builtModules` in `src/modules/index.ts`.
4. Put any new math in `src/math/` with a test.

### Notes

- Routes are plain hash names (`#i1-riemann-sums`, `#i4-u-substitution`) so the app works as a static page anywhere, including inside a Claude artifact.
- Type is STIX Two Text (loaded from Google Fonts) with KaTeX for formulas.
- `src/settings.tsx` holds the settings (theme, text size, graph grid, animation), saved in the browser. `src/theme.ts` has the dark and light palettes; switching theme redraws the open page.

## Contributing

Issues and pull requests are welcome, especially math or physics corrections, unclear explanations and new modules. Run `npm test` before opening a pull request for the calculus app.

## License

Both projects use the [MIT license](LICENSE).
