# AGENTS.md

Guidance for AI coding agents working on `vite-vanjs-svg`.

## Project Overview

Vite plugin that transforms `*.svg?van` imports into VanJS components. ESM-only (`"type": "module"`), `sideEffects: false`.

- Runtime: `src/index.mjs` — Vite plugin (`name: "vanjs-svg"`, `enforce: "pre"`, `load` hook). Reads the SVG file (with a `viteConfig.publicDir` fallback), calls `htmlToVanModule`, wraps output in `export default ({ children, ...rest } = {}) => {...}`, then transforms it via `transformWithOxc` (`lang: "js"`).
- Converter: `src/htmlToVanCode.mjs` — `htmlToVanCode`, `htmlToVanModule`, `DOMToVan`, `htmlToDOM`, `quoteText`, `safeIdentifier`, `tagBindings` (internal parsing uses `parseSvg()`).
- Parser: `src/svgParser.mjs` — `parseSvg()`, a thin adapter over `@thednp/domparser` (the one runtime dependency): `Parser({ decodeEntities: true })` plus iterative tree normalization (CDATA comment nodes recovered as `#cdata` text, processing instructions flattened to leaves, `?`-names filtered out of `tags`/`components`). The original single-pass scanner prototype is preserved under `experiments/` (gitignored).
- Types: `src/types.d.ts` (public API: `VitePluginSvgVanOptions`, `VanJSCode`, `VanJSModule`, `DOMToVan`, `htmlToVanCode`, `htmlToVanModule`), `src/global.d.ts` (`*.svg?van` module declaration with full `SvgSVGAttributes`).
- Tests: `tests/index.test.ts` (Vitest, calls `plugin.load` directly), `tests/svgParser.test.ts` (parser parity and edge cases), fixtures in `tests/fixtures/` (`vanjs.svg`).
- Demo: `demo/` (`app.ts`, `vite.config.ts`, `index.html`).
- Upstream patch: `experiments/backup-08-12-2026/upstream/domparser/` (gitignored, local only) holds the contribution that brings the same scanner back to `@thednp/domparser` (`src/parts/scanner.ts`, `src/parts/parser.ts`, `bench.mjs`, plus `BENCH.md` and a `bench/` harness). It is not shipped.

## Commands

Install with `pnpm install` (workspace catalog in `pnpm-workspace.yaml`).

| Task                | Command                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| Demo dev server     | `pnpm dev` (`vp dev demo --config demo/vite.config.ts`)                                                |
| Demo build          | `vp build` (run from `demo/`)                                                                          |
| Tests (watch)       | `pnpm test` (`vp test`)                                                                                |
| Tests (single run)  | `vp test --run`                                                                                        |
| Check (fmt+lint+ts) | `vp check` (add `--fix` to auto-fix)                                                                   |
| Typecheck (strict)  | `pnpm exec tsc --noEmit` (also run this before publishing; `vp check` alone does not cover every file) |

Coverage (istanbul, `vite.config.ts`) includes only `src/index.mjs`, `src/htmlToVanCode.mjs` and `src/svgParser.mjs`. Aim to keep 100% coverage on those files.

## Conventions

- Source is `.mjs` + JSDoc, not TypeScript. Public types live in `src/types.d.ts`; implementation files reference them via `@typedef {typeof import("./types").X} X` and `@type` annotations. Keep JSDoc in sync with `types.d.ts` — `pnpm exec tsc --noEmit` validates with `checkJs: true`.
- Style: `vp check --fix` (oxfmt, 2-space indent) before finishing.
- Generated VanJS code hoists the `van.tags("http://www.w3.org/2000/svg")` bindings to module scope (the proxy is built once, not per render) and merges the root defaults with the caller props into a single `props` object (`const props = { ... }` + `for (const k of Object.keys(rest)) if (rest[k] != null && k !== "__proto__") props[k] = rest[k]`). Preserve the `= {}` default so `Icon()` works with no args, and preserve the nullish-prop stripping semantics (a `null`/`undefined` caller prop must not override a markup default, but `false` and `0` must). The `__proto__` guard is required: vanjs-core checks `Object.getPrototypeOf(props) === Object.prototype` and drops the whole props object when the prototype changed.
- `src/htmlToVanCode.mjs` exposes two converters: `htmlToVanCode()` (legacy shape, root keeps the `...props` spread) and `htmlToVanModule()` (adds `rootProps` + `tagBindings`, root is emitted with the `props` identifier). The plugin uses `htmlToVanModule()`.
- `src/svgParser.mjs` adapts `@thednp/domparser`'s `Parser` with `decodeEntities: true` and normalizes the tree iteratively (CDATA recovery, PI flattening, `children` arrays everywhere). Known upstream limitations, do not try to paper over them in the adapter: the parser treats SVG shape elements as self-closing (children of `<path>`/`<use>` become siblings) and an unterminated tag becomes text. Attribute whitespace around `=` is not supported upstream.
- Attribute values and text nodes are serialized with `JSON.stringify`; never interpolate raw values into a template literal, a `"` / `\` / newline / backtick / `${` in the markup would produce invalid JavaScript.
- Tag names are mapped through `safeIdentifier()` and bound through `tagBindings()`, so dashed (`font-face`) or reserved (`new`) tag names stay valid JavaScript. The encoding is injective (invalid characters become `$` + six hex digits), so distinct names never collide. The bindings of the generated module (`van`, `children`, `props`) are reserved as well. `DOMToVan` is iterative: keep it that way, and keep the indentation capped so deep trees stay linear.
- `style` attribute supports string values only. SVG markup attributes become default prop values; caller props override them.
- Default `include` is `["**/*.svg?van"]`. If you change filter defaults, update README, `llms.txt`, and `src/global.d.ts` docs together.
- Vite compat: the plugin statically imports `createFilter` and `transformWithOxc` from `vite` and always transforms with `lang: "js"`; there is no Vite 7 / esbuild path anymore.
- `configResolved` stores the resolved config only for the `publicDir` fallback; the plugin reads the file from disk first and only falls back to `publicDir` when the file cannot be read.

## Testing

- Tests call `plugin.load(id)` directly (no mocked vite contexts anymore); assert on generated `code` containing `import van from`, `export default ({ children, ...rest } = {})`, and `viewBox`, plus `map` presence.
- Converter edge cases to cover: empty/undefined input → `{ code: "", tags: [], components: [], attributes: {} }`; non-string input throws `TypeError("input must be a string")`; root without attributes; quotes/backslashes/newlines/backticks/`${` in attributes and text; dashed and reserved tag names.
- Parser edge cases to cover: XML declaration, doctype and leading text before the root element; comments and CDATA; `>` inside an attribute value; entities (`&`, `&#160;`, `&#x1F;`); raw text elements (`script`, `style`); unterminated constructs must not throw.
- Fixtures: use `tests/fixtures/vanjs.svg` for realistic SVG; don't commit large new binaries.

## Docs to Update Together

- `README.md` — user-facing usage/options.
- `CHANGELOG.md` — Keep a Changelog + SemVer; add entries under `[Unreleased]`.
- `llms.txt` — short LLM-consumable summary; update when options or usage change.
- `package.json` `files` ships `src`, `package.json`, `README.md`, `CHANGELOG.md`, `AGENTS.md`, `CLAUDE.md`, `llms.txt`, `LICENSE`. Keep this list current. The only runtime dependency is `@thednp/domparser`; `vite` and `vanjs-core` are `peerDependencies` (the plugin's own `vite` import resolves through the peer in the consumer's Vite installation). Never put a workspace `catalog:` or `link:` spec in `dependencies` — it would ship verbatim to npm consumers (this is what broke domparser 0.3.1).
- The converter helpers declared in `src/types.d.ts` must stay re-exported from `src/index.mjs`; the types are the public API of the package root.

## Do / Don't

- DO keep changes minimal; this plugin's value is speed and small output. `@thednp/domparser` is the one sanctioned runtime dependency.
- DO update `demo/app.ts` if component signature changes.
- DON'T add further runtime dependencies or CJS outputs. (`vite` is imported statically on purpose — Vite 8+ only, see the Vite compat note above.)
- DON'T rename the `?van` query or plugin `name` without a major version + full doc sweep.

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
