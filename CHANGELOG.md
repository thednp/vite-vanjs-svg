# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).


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

[Unreleased]: https://github.com/thednp/vite-vanjs-svg/compare/0.0.14...HEAD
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
