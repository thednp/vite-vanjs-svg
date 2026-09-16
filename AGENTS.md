# AGENTS.md

Guidance for AI coding agents working on `vite-vanjs-svg`.

## Project Overview

Vite plugin that transforms `*.svg?van` imports into VanJS components using `@thednp/domparser`. ESM-only (`"type": "module"`), `sideEffects: false`.

- Runtime: `src/index.mjs` — Vite plugin (`name: "vanjs-svg"`, `enforce: "pre"`, `load` hook). Reads the SVG file (including `viteConfig.publicDir` resolution), calls `htmlToVanCode`, wraps output in `export default ({ children, ...rest } = {}) => {...}`, then transforms JSX via `transformWithOxc` (Vite 8+) or `transformWithEsbuild` (Vite 7 and lower).
- Converter: `src/htmlToVanCode.mjs` — `htmlToVanCode`, `DOMToVan`, `quoteText` (internal `htmlToDOM` uses `Parser().parseFromString`).
- Types: `src/types.d.ts` (public API: `VitePluginSvgVanOptions`, `VanJSCode`, `DOMToVan`, `htmlToVanCode`), `src/global.d.ts` (`*.svg?van` module declaration with full `SvgSVGAttributes`).
- Tests: `tests/index.test.ts` (Vitest, mocked `vite` transforms), fixtures in `tests/fixtures/` (`vanjs.svg`, `mock.ts` with `mockPlugin7Context` / `mockPlugin8Context`).
- Demo: `demo/` (`app.ts`, `vite.config.ts`, `index.html`).

## Commands

Package manager is `pnpm@10.33.0`. Install with `pnpm install`.

| Task | Command |
| ---- | ------- |
| Demo dev server | `pnpm dev` (`vite serve demo --config demo/vite.config.ts`) |
| Tests (watch) | `pnpm test` (`vitest --config vitest.config.ts`) |
| Tests (single run) | `pnpm vitest run --config vitest.config.ts` |
| Typecheck | `pnpm check:ts` (`tsc -noEmit`) |
| Lint | `pnpm lint` → `deno lint src/index.mjs` |
| Lint fix | `pnpm fix:ts` (`deno lint src/index.mjs --fix`) |
| Format | `pnpm format` (`deno fmt src/*.mjs src/*.ts demo/*.ts`) |

Coverage (istanbul, `vitest.config.ts`) includes only `src/index.mjs` and `src/htmlToVanCode.mjs`. Aim to keep 100% coverage on those files.

## Conventions

- Source is `.mjs` + JSDoc, not TypeScript. Public types live in `src/types.d.ts`; implementation files reference them via `@typedef {typeof import("./types").X} X` and `@type` annotations. Keep JSDoc in sync with `types.d.ts` — `pnpm check:ts` validates with `checkJs: true`.
- Style: `deno fmt` (2-space indent). Run `pnpm format` and `pnpm lint` before finishing. `src/index.mjs` is the only linted file — keep it lint-clean.
- Generated VanJS code uses `van.tags("http://www.w3.org/2000/svg")`, destructured tags, root `...props` spread, and `Object.fromEntries(...filter(([_, val]) => val))` for falsy-prop stripping. Preserve the `= {}` default so `Icon()` works with no args.
- `style` attribute supports string values only. SVG markup attributes become default prop values; caller props override them.
- Default `include` is `["**/*.svg?van"]`. If you change filter defaults, update README, `llms.txt`, and `src/global.d.ts` docs together.
- Vite compat: `buildStart` sniffs `this.meta.viteVersion` (`>= 8` → OXC `transformWithOxc` + `lang`/`oxcOptions`; else esbuild `transformWithEsbuild` + `loader`/`esbuildOptions` deprecated). Test both paths using the mock contexts; never import `vite` statically in `src/` (dynamic `await import("vite")` inside `load`).
- `configResolved` stores config only for `publicDir` resolution — covered by `istanbul ignore` comments; keep those annotations when touching that code.

## Testing

- Mock `vite` transforms in tests (`vi.mock('vite', ...)`); assert on generated `code` containing `import van from`, `export default ({ children, ...rest } = {})`, and `viewBox`, plus `map` presence.
- Converter edge cases to cover: empty/undefined input → `{ code: "", tags: [], components: [], attributes: {} }`; non-string input throws `TypeError("input must be a string")`.
- Fixtures: use `tests/fixtures/vanjs.svg` for realistic SVG; don't commit large new binaries.

## Docs to Update Together

- `README.md` — user-facing usage/options.
- `CHANGELOG.md` — Keep a Changelog + SemVer; add entries under `[Unreleased]`.
- `llms.txt` — short LLM-consumable summary; update when options or usage change.
- `package.json` `files` ships `src`, `package.json`, `README.md`, `CHANGELOG.md`, `AGENTS.md`, `llms.txt`, `LICENSE`. Keep this list current.

## Do / Don't

- DO keep changes minimal and dependency-free; this plugin's value is speed and small output.
- DO update `demo/app.ts` if component signature changes.
- DON'T add `peerDependencies`, CJS outputs, or static `vite` imports.
- DON'T rename the `?van` query or plugin `name` without a major version + full doc sweep.
