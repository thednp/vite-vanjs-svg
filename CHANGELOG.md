# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.1] - 2026-12-10

### Added

- New `htmlToVanModule()` converter: returns `{ code, tags, components, attributes, rootProps, tagBindings }` and emits the root element with a `props` identifier, so root defaults and caller props can be merged into a single object.
- New `htmlToDOM()`, `safeIdentifier()` and `tagBindings()` exports from `src/htmlToVanCode.mjs`.
- New `VanJSModule` type in `src/types.d.ts`.
- The converter helpers (`htmlToVanCode`, `htmlToVanModule`, `htmlToDOM`, `DOMToVan`, `parseSvg`, `quoteText`, `safeIdentifier`, `tagBindings`) are now re-exported from the package entry point, as declared in the shipped types.
- `DOMToVan()` accepts an optional third `rootProps` argument to render the root element with a props identifier instead of an inline object literal.
- New `src/svgParser.mjs`: a `parseSvg()` adapter over `@thednp/domparser` (^0.3.2) with entity decoding enabled, CDATA recovery and processing-instruction flattening. The 0.3.x parser line is roughly 4x faster than domparser 0.2.x and makes the whole transform ~2x faster.
- XML entities are now decoded in attribute values and text nodes, `&` becomes `&` and `&#160;` becomes a non-breaking space.

### Changed

- Performance: the `van.tags` bindings are now hoisted to module scope, so the tags proxy and its bound tag functions are created once per module instead of on every render.
- Performance: root defaults and caller props are merged into a single object (`const props = { ... }` + `for (const k of Object.keys(rest))`), replacing `Object.fromEntries(Object.entries(rest).filter(...))` plus a second object spread. Renders are ~25% faster for small icons and ~20% faster for medium ones.
- Performance: the child code is generated with a plain loop instead of `map().filter().join()`, which removes three intermediate arrays per element.
- The code generation is now iterative instead of recursive and indentation is capped, so a deeply nested document can neither overflow the stack nor blow up the generated output quadratically.
- The plugin no longer resolves ids against `viteConfig.publicDir` unless the file cannot be read from disk, which fixes builds for SVGs imported from outside the current working directory.
- Packaging: `@thednp/domparser` is a runtime dependency; `vite` and `vanjs-core` are peer dependencies.
- **Breaking:** caller props are no longer filtered by truthiness, only `null` and `undefined` are dropped. `false` and `0` are now passed through to the element, so `width={0}` overrides the `width` from the markup.
- A `__proto__` caller prop is ignored, assigning it would change the prototype of the props object and vanjs-core would drop the whole props object.
- A non-string input that is falsy (e.g. `0` or `false`) now throws a `TypeError` instead of returning an empty result.
- Processing instructions are no longer reported as components, they are not rendered.

### Fixed

- Republished as 0.2.1: the 0.2.0 registry entry was missing its tarball, which made 0.2.0 uninstallable.
- Fixed invalid JavaScript generated for root elements without attributes (`{ , ...props }`).
- Fixed invalid JavaScript generated when an attribute value or a text node contains a double quote, a backslash, a newline, a backtick or a `${` interpolation (values are now JSON escaped).
- Fixed invalid JavaScript generated for tag names that are not valid identifiers (`font-face`) or that are reserved words (`new`), by mapping them to safe identifiers.
- Fixed `</scriptx>` closing a `<script>` element.
- Fixed a tag named `props`, `children` or `van` shadowing a binding of the generated module.
- Fixed tag names that mapped to the same identifier (`font-face`, `font$face`, `font:face`) generating a duplicate binding; distinct names now always produce distinct identifiers.
- Fixed entity decoding resolving references that match `Object.prototype` members (`&constructor;`, `&toString;`, `&__proto__;`) to inherited values instead of keeping them literal.
- Fixed custom elements (uppercase or dashed tag names) missing from the generated tag bindings.
- Fixed comments and CDATA sections generating `undefined({ ... })` in the output.
- Fixed the component root when an XML declaration, a doctype or leading text precedes the root element.
- Fixed `>` inside an attribute value breaking the parser.
- Fixed a nested processing instruction (e.g. `<?php ?>`) generating a reference to an unbound identifier.
- Fixed the type declarations of the package, `tsc --noEmit` is clean again and the public types no longer depend on `@rollup/pluginutils`.

## [0.1.0] - 2026-09-16

### Added

- Support calling generated components with no arguments (`VanJSIcon()`), default param `= {}`.
- New `no-args` test case covering `htmlToVanCode` tags and root `...props` spread.
- New `CHANGELOG.md`, `AGENTS.md`, and `llms.txt`; all three are now shipped in `package.json` `files`.

### Changed

- Packaging: added `"type": "module"` and `"sideEffects": false`.
- Updated dependencies: `@rollup/pluginutils` ^5.4.0, `@thednp/domparser` ^0.2.0, `vanjs-core` ^1.6.1.
- Updated dev dependencies: `@types/node` ^25.9.7, `vitest`/`@vitest/*` ^5.0.1, `typescript` ^7.0.2, `vite` ^8.3.0.
- Tests assert the new `export default ({ children, ...rest } = {})` signature.
- Demo: use VanJS `onChange` handler, removed unused `ChangeEvent` type.

## [0.0.14] - 2026-03-29

### Added

- `oxcOptions` plugin option (Vite 8+, `transformWithOxc`).
- Re-added `esbuildOptions` (deprecated) for Vite 7 and lower compatibility (`transformWithEsbuild`).

### Changed

- README documents `oxcOptions` / `esbuildOptions`, `include`, `exclude`.

## [0.0.13] - 2026-03-29

### Fixed

- Vite version compatibility detection via `buildStart` + `this.meta.viteVersion` (OXC on Vite 8+, esbuild below).

## [0.0.12] - 2026-03-28

### Changed

- Version bump, README cleanup, demo update, better `SvgSVGAttributes` types.

## [0.0.11] - 2026-03-28

### Changed

- Cleanup: tests, plugin code, types.

### Fixed

- Vite 7 and lower compatibility, updated tests with `mockPlugin7Context` / `mockPlugin8Context`.

## [0.0.10] - 2026-03-27

### Changed

- Removed `peerDependencies`.
- Vite 7 and below compatibility work.

## [0.0.9] - 2026-03-26

### Changed

- Updated `transformWithOxc` options handling, cleanup.

## [0.0.8] - 2026-03-26

### Added

- Switched code transform to `transformWithOxc` (Vite 8 / Rolldown).

### Changed

- Updated dependencies, removed badges, added publish workflow.

## [0.0.7] - 2025-05-28

### Fixed

- `style` attribute handling (string-only value).

### Changed

- Updated dependencies and GitHub workflows, README tweaks, version bump.

## [0.0.6] - 2025-04-29

### Changed

- Updated SVG types, CodeQL / CI workflows, version bump.

## [0.0.5] - 2025-03-14

### Fixed

- JSX compatibility.

### Changed

- Updated dependencies and CI, version bump.

## [0.0.4] - 2025-02-25

### Changed

- Updated dependencies, types, demo, README, version bump.

## [0.0.3] - 2025-02-24

### Added

- Full `SVGSVGElement` types (from SolidJS), quick demo, 100% test coverage.

### Changed

- Simplified plugin for smaller VanJS component output and faster performance; simplified `htmlToVanCode` output; README updates.

## [0.0.2] - 2025-02-19 / 2025-02-22

### Added

- Moved SVG parser into this plugin (`@thednp/domparser`), parser options, SSR-safe imports.
- `publicDir` file resolution, TypeScript declarations (`*.svg?van` module).

### Fixed

- Type fixes, CodeQL fixes.

### Changed

- Renamed plugin to `vite-vanjs-svg`, updated dependencies.

## [0.0.1] - 2025-01-25 / 2025-02-02

### Added

- Initial release: Vite plugin (`enforce: pre`, `load` hook, `?van` query filter) transforming SVGs into VanJS components via `van.tags("http://www.w3.org/2000/svg")`.
- `htmlToVanCode` / `DOMToVan` converter, reactive props support, `...props` spread on root element.
- Tests (Vitest), demo app, README, MIT license.

[Unreleased]: https://github.com/thednp/vite-vanjs-svg/compare/0.2.1...HEAD
[0.2.1]: https://github.com/thednp/vite-vanjs-svg/compare/0.1.0...0.2.1
[0.1.0]: https://github.com/thednp/vite-vanjs-svg/compare/0.0.14...0.1.0
[0.0.14]: https://github.com/thednp/vite-vanjs-svg/compare/0.0.13...0.0.14
[0.0.13]: https://github.com/thednp/vite-vanjs-svg/compare/0.0.12...0.0.13
[0.0.12]: https://github.com/thednp/vite-vanjs-svg/compare/0.0.11...0.0.12
[0.0.11]: https://github.com/thednp/vite-vanjs-svg/compare/0.0.10...0.0.11
[0.0.10]: https://github.com/thednp/vite-vanjs-svg/compare/0.0.9...0.0.10
[0.0.9]: https://github.com/thednp/vite-vanjs-svg/compare/0.0.8...0.0.9
[0.0.8]: https://github.com/thednp/vite-vanjs-svg/releases/tag/0.0.8
[0.0.7]: https://github.com/thednp/vite-vanjs-svg/releases/tag/0.0.7
[0.0.6]: https://github.com/thednp/vite-vanjs-svg/releases/tag/0.0.6
[0.0.5]: https://github.com/thednp/vite-vanjs-svg/releases/tag/0.0.5
[0.0.4]: https://github.com/thednp/vite-vanjs-svg/releases/tag/0.0.4
[0.0.3]: https://github.com/thednp/vite-vanjs-svg/releases/tag/0.0.3
[0.0.2]: https://github.com/thednp/vite-vanjs-svg/releases/tag/0.0.2
[0.0.1]: https://github.com/thednp/vite-vanjs-svg/releases/tag/0.0.1
