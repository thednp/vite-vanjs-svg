# vite-vanjs-svg

[![Coverage Status](https://coveralls.io/repos/github/thednp/vite-vanjs-svg/badge.svg)](https://coveralls.io/github/thednp/vite-vanjs-svg)
[![ci](https://github.com/thednp/vite-vanjs-svg/actions/workflows/ci.yml/badge.svg)](https://github.com/thednp/vite-vanjs-svg/actions/workflows/ci.yml)
[![NPM Version](https://img.shields.io/npm/v/vite-vanjs-svg.svg)](https://www.npmjs.com/package/vite-vanjs-svg)

A Vite plugin that transforms SVG files into VanJS components using the fast `@thednp/domparser` parser. One of the fastest UI frameworks deserves the fastest plugin, check out the [React](https://github.com/thednp/vite-react-svg) version to learn why is so fast.

## Features

- 🚀 Fast transformation using the optimized `@thednp/domparser` parser (4x+ faster than the previous domparser generations)
- 🎯 TypeScript support
- 🔧 Configurable transformation options
- 🔥 Hot Module Replacement (HMR) support
- ⚡ Vitest powered tests

## Installation

```bash
npm install -D vite-vanjs-svg
```

```bash
pnpm add -D vite-vanjs-svg
```

```bash
yarn add -D vite-vanjs-svg
```

```bash
deno add npm:vite-vanjs-svg
```

```bash
bun add vite-vanjs-svg
```

## Usage

### Configuration

```ts
// vite.config.ts
import { defineConfig } from "vite";
import vanSVG from "vite-vanjs-svg";

export default defineConfig({
  plugins: [
    // other plugins
    vanSVG({
      // optional
    }),
  ],
});
```

### Options

While the default options work just fine, for your convenience the plugin allows you to set them all:

```ts
interface VitePluginSvgVanOptions {
  oxcOptions?: OxcOptions;
  include?: FilterPattern;
  exclude?: FilterPattern;
}
```

- `oxcOptions`: additional oxc transformation options;
- `include`: filter option to **include** one or more glob patterns or RegExps for file IDs; the default value is `["**/*.svg?van"]`;
- `exclude`: filter option to **exclude** one or more glob patterns or RegExps for file IDs.

**Note** - If you modify or add more include filters and you're using Typescript, you should also define new global modules.

### Typescript

To add typescript support, edit your `src/vite-env.d.ts` (or any global types you have set in your app) as follows:

```ts
/// <reference types="vite/client" />
/// <reference types="vite-vanjs-svg" />
```

### In Your Code

```ts
import Icon from "./icon.svg?van";

const app = () => {
  return div(
    Icon({
      width: 24,
      height: 24,
      class: "my-icon",
      style: "fill: currentColor",
    }),
  );
};
```

**Notes**:

- All properties present in the markup of your SVG files will be used as default values;
- The `style` attribute only supports string value;
- The plugin will also resolve SVG files from the `/public` folder or any valid `viteConfig.publicDir` option;
- VanJS event props are lowercase, use `onchange` and not `onChange`.

### Generated Component

The plugin emits a plain VanJS component, optimized for runtime performance:

```js
import van from "vanjs-core";

// the tag bindings are hoisted to module scope, the tags proxy is built once
const { svg, path } = van.tags("http://www.w3.org/2000/svg");

export default ({ children, ...rest } = {}) => {
  // root defaults and caller props are merged into a single object
  const props = { viewBox: "0 0 24 24" };
  for (const k of Object.keys(rest)) if (rest[k] != null && k !== "__proto__") props[k] = rest[k];
  return svg(props, path({ d: "M12 2L2 22h20L12 2z" }));
};
```

Caller props override the defaults from the markup. Only `null` and `undefined`
caller props are dropped, so `false` and `0` are passed through to the element
and override the corresponding markup attribute.

### SVG Parsing

Parsing is backed by [`@thednp/domparser`](https://github.com/thednp/domparser)
through a small adapter (`src/svgParser.mjs`) that enables entity decoding and
normalizes the tree into the shape this plugin publishes:

- XML entities are decoded, `&` becomes `&` and `&#160;` becomes a
  non-breaking space, in both attribute values and text nodes;
- comments, doctypes and processing instructions (e.g. `<?xml ... ?>`) are
  ignored, the first element of the document is always the component root;
- CDATA sections are kept as literal text, `>` inside an attribute value is
  handled correctly;
- `script` and `style` content is treated as raw text.

**Known limitation** - The upstream parser lists the SVG shape elements
(`path`, `circle`, `use`, …) as self-closing, so the children of a shape
element (e.g. a `<title>` inside a `<path>`) are rendered as siblings instead
of children. Elements written self-closed (`<path … />`), which is the norm
for icons, are unaffected.

**Note on security** - The plugin does not sanitize the markup: a `<script>`
element or a `javascript:` URL in an SVG file is compiled into the component
as is and will behave like native markup once rendered. Only transform SVG
files you trust, never untrusted uploads.

## Acknowledgments

- [vanjs-converter](https://github.com/vanjs-org/converter) - For the first prototype version of the plugin;
- [vite-plugin-svgr](https://github.com/pd4d10/vite-plugin-svgr) - For inspiration on the plugin architecture;
- [vite-solid-svg](https://github.com/thednp/vite-solid-svg) - For the SolidJS version and types for this version;
- [vite-react-svg](https://github.com/thednp/vite-react-svg) - For the React version.

## License

**vite-vanjs-svg** is released under [MIT License](LICENSE).
