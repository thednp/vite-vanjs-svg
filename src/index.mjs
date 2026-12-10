import fs from "node:fs";
import path from "node:path";
import { createFilter, transformWithOxc } from "vite";
import { htmlToVanModule } from "./htmlToVanCode.mjs";

// The converter helpers declared in `src/types.d.ts` are part of the public
// API of the package root, re-export them so the types match the runtime.
export {
  DOMToVan,
  htmlToDOM,
  htmlToVanCode,
  htmlToVanModule,
  quoteText,
  safeIdentifier,
  tagBindings,
} from "./htmlToVanCode.mjs";
export { parseSvg } from "./svgParser.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";

/** @typedef {import("vite").ResolvedConfig} ResolvedConfig */
/** @typedef {typeof import("./types").VitePluginVanSVG} VitePluginVanSVG */

/**
 * Compiles SVGs to VanJS component code.
 *
 * The generated module is optimized for runtime performance:
 * - the `van.tags` bindings are hoisted to module scope, so the tags proxy
 *   and its bound tag functions are created once instead of on every render;
 * - the root element defaults and the caller props are merged into a single
 *   object, so a render allocates one props object instead of two.
 *
 * @param {string} svgCode
 * @returns {string} the compiled code
 */
function transformSvgToVanJS(svgCode) {
  // Convert the SVG string directly to VanJS code
  const vanCode = htmlToVanModule(svgCode);

  // Wrap the converted code in a component.
  const componentCode = `
import van from 'vanjs-core';

const { ${vanCode.tagBindings} } = van.tags("${SVG_NS}");

export default ({ children, ...rest } = {}) => {
  const props = ${vanCode.rootProps};
  for (const k of Object.keys(rest)) if (rest[k] != null && k !== "__proto__") props[k] = rest[k];
  return ${vanCode.code}
}
`.trim();

  return componentCode;
}

/**
 * Reads an SVG file.
 *
 * Vite resolves root absolute ids (e.g. `/logo.svg?van`) against the
 * public directory, but every other id is a plain file system path, even
 * when it points outside of the current working directory. The public
 * directory is therefore only used as a fallback for ids that cannot be
 * read from disk.
 *
 * @param {string} file
 * @param {string | undefined} publicDir
 * @returns {Promise<string>}
 */
async function readSvg(file, publicDir) {
  try {
    return await fs.promises.readFile(file, "utf8");
  } catch (error) {
    if (!publicDir || !file.startsWith("/")) throw error;
    return await fs.promises.readFile(path.resolve(publicDir, file.slice(1)), "utf8");
  }
}

/** @type {VitePluginVanSVG} */
export default function vitePluginSvgVan(options = {}) {
  const { oxcOptions, include = ["**/*.svg?van"], exclude } = options;
  const filter = createFilter(include, exclude);
  const postfixRE = /[?#].*$/s;
  /** @type {Partial<ResolvedConfig>} */
  let config;

  return {
    name: "vanjs-svg",
    enforce: "pre",

    // istanbul ignore next - impossible to test outside of vite runtime
    configResolved(cfg) {
      config = cfg;
    },
    async load(id) {
      if (filter(id)) {
        const file = id.replace(postfixRE, "");

        // Read the SVG file
        const svgCode = await readSvg(file, config?.publicDir);

        // Transform SVG to VanJS component
        const componentCode = transformSvgToVanJS(svgCode);

        // Transform the component code using oxc
        const { code, map } = await transformWithOxc(componentCode, id, {
          lang: "js",
          sourcemap: true,
          ...oxcOptions,
        });

        return { code, map };
      }
      return null;
    },
  };
}
