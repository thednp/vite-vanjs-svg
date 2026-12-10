import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { VitePluginSvgVanOptions } from "../src/types";

// import plugin
import svgVan from "../src/index.mjs";
import {
  DOMToVan,
  htmlToVanCode,
  htmlToVanModule,
  quoteText,
  safeIdentifier,
  tagBindings,
} from "../src/htmlToVanCode.mjs";
import { transformWithOxc } from "vite";

type Load = (id: string, ops?: { ssr: boolean }) => Promise<{ code: string; map: null } | null>;

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Parses the generated module to make sure it is valid JavaScript.
 * @param code the generated module code
 */
const assertValidModule = async (code: string) => {
  await transformWithOxc(code, "/x/icon.svg?van", { lang: "js", sourcemap: false });
};

/**
 * Renders the generated component with a stubbed `vanjs-core` and returns
 * the props of the root element.
 * @param code the generated module code
 * @param props the props to render the component with
 */
const renderComponent = async (code: string, props: Record<string, unknown>) => {
  const calls: { name: string; props: Record<string, unknown> }[] = [];
  const stub = [
    "const makeTag = (name) => (...args) => {",
    "  const [props] = args;",
    "  globalThis.__calls.push({ name, props });",
    "  return { name, props, children: args.slice(1) };",
    "};",
    "export default { tags: () => new Proxy({}, { get: (_, name) => makeTag(name) }) };",
  ].join("\n");

  const stubUrl = `data:text/javascript,${encodeURIComponent(stub)}`;
  const patched = code.replace(/["']vanjs-core["']/, JSON.stringify(stubUrl));
  const globals = globalThis as unknown as { __calls: typeof calls };
  globals.__calls = calls;

  const module = (await import(`data:text/javascript,${encodeURIComponent(patched)}`)) as {
    default: (props?: Record<string, unknown>) => unknown;
  };
  module.default(props);

  const root = calls.find((call) => call.name === "svg");
  if (!root) throw new Error("the root element was not rendered");
  return root.props;
};

describe("vite-plugin-vanjs-svg", () => {
  it("should be a function", () => {
    expect(typeof svgVan).toBe("function");
  });

  it("should re-export the converter helpers from the package entry", async () => {
    // `src/types.d.ts` declares these as public API of the package root,
    // the runtime entry must provide them
    const entry = await import("../src/index.mjs");
    for (const name of [
      "DOMToVan",
      "htmlToDOM",
      "htmlToVanCode",
      "htmlToVanModule",
      "quoteText",
      "safeIdentifier",
      "tagBindings",
      "parseSvg",
    ] as const) {
      expect(typeof entry[name]).toBe("function");
    }
    expect(entry.htmlToVanCode).toBe(htmlToVanCode);
  });

  it("should return a vite plugin object", () => {
    const plugin = svgVan();
    expect(plugin).toHaveProperty("name", "vanjs-svg");
    expect(plugin).toHaveProperty("enforce", "pre");
    expect(typeof plugin.load).toBe("function");
  });

  it("should transform svg files with ?van query in vite", async () => {
    const plugin = svgVan();
    const svgPath = resolve(__dirname, "./fixtures/vanjs.svg");

    const result = await (plugin?.load as Load)?.(svgPath + "?van", {
      ssr: false,
    });

    expect(result).toBeDefined();
    expect(typeof result?.code).toBe("string");

    // Check if the transformed code includes VanJS imports
    expect(result?.code).toContain("import van from");

    // Check if the transformed code creates a component with default empty object
    expect(result?.code).toContain("export default ({ children, ...rest } = {})");

    // Check if SVG content is included
    expect(result?.code).toContain("viewBox");

    // Check if SVG content is included
    expect(result?.map).toBeDefined();
  });

  it("should not transform non-svg files", async () => {
    const plugin = svgVan();
    const result = await (plugin.load as Load)?.("test.js?van");
    expect(result).toBeNull();
  });

  it("should not transform svg files without ?van query", async () => {
    const plugin = svgVan();
    const result = await (plugin.load as Load)?.("test.svg");
    expect(result).toBeNull();
  });

  it("should resolve root absolute ids against the public directory", async () => {
    const plugin = svgVan();
    // @ts-expect-error - `configResolved` is a vite hook
    plugin.configResolved?.({
      publicDir: resolve(__dirname, "./fixtures"),
    });

    const result = await (plugin.load as Load)?.("/vanjs.svg?van");

    expect(result?.code).toContain("viewBox");
  });

  it("should throw when the svg file cannot be found", async () => {
    const plugin = svgVan();
    await expect((plugin.load as Load)?.("/missing.svg?van")).rejects.toThrow(/ENOENT/);
  });

  it("should throw when the svg file cannot be found and no public directory is set", async () => {
    const plugin = svgVan();
    // @ts-expect-error - `configResolved` is a vite hook
    plugin.configResolved?.({ publicDir: undefined });

    await expect((plugin.load as Load)?.("missing.svg?van")).rejects.toThrow(/ENOENT/);
  });

  it("should support calling the component with no arguments (VanJSIcon())", () => {
    const html = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>`;
    const code = htmlToVanCode(html);
    // The generated code should include the default empty object for no-args calls
    expect(code.code).toContain("circle(");
    expect(code.tags).toContain("svg");
    expect(code.tags).toContain("circle");
    // Verify the root element spreads ...props to allow overriding
    expect(code.code).toContain("...props");
  });

  it("should work with attributes", () => {
    // a set of tests to add full coverage
    // while the plugin is designed strictly for SVG
    // we still need to handle React attribute namespace
    const html = `
  <fieldset>
    "This is a text node"
    <button class="btn" aria-disabled="true" data-disabled="true" disabled>click me</button>
    <label for="text-input">Sample label</label>
    <input type="text" id="text-input" name="text-input" value="Sample value" />
  </fieldset>
    `.trim();

    const code = htmlToVanCode(html);
    expect(code.attributes).toEqual({});
  });

  it("should handle invalid markup", () => {
    expect(htmlToVanCode()).toEqual({
      code: "",
      attributes: {},
      tags: [],
      components: [],
    });

    for (const input of [{}, 0, false, [], true]) {
      try {
        // @ts-expect-error - we need to test these cases
        htmlToVanCode(input);
        expect.unreachable(`htmlToVanCode(${JSON.stringify(input)}) should throw`);
      } catch (er: unknown) {
        expect(er).toBeInstanceOf(TypeError);
        expect((er as TypeError).message).toEqual("input must be a string");
      }
    }
  });

  it("should accept plugin options", () => {
    const options: Partial<VitePluginSvgVanOptions> = {
      include: "**/*.svg",
    };
    const plugin = svgVan(options);
    expect(plugin).toBeDefined();
  });

  describe("generated module", () => {
    it("should hoist the tag bindings to module scope", async () => {
      const plugin = svgVan();
      const svgPath = resolve(__dirname, "./fixtures/vanjs.svg");
      const result = await (plugin?.load as Load)?.(svgPath + "?van");

      const code = result?.code ?? "";
      const binding = code.indexOf("van.tags(");
      const component = code.indexOf("export default");

      expect(binding).toBeGreaterThan(-1);
      expect(component).toBeGreaterThan(-1);
      // the tags proxy must be built before the component is declared
      expect(binding).toBeLessThan(component);
    });

    it("should merge root defaults and caller props into a single object", async () => {
      const plugin = svgVan();
      const svgPath = resolve(__dirname, "./fixtures/vanjs.svg");
      const result = await (plugin?.load as Load)?.(svgPath + "?van");

      const code = result?.code ?? "";
      expect(code).not.toContain("Object.fromEntries");
      expect(code).not.toContain("...props");
      expect(code).toContain("const props =");
    });

    it("should only drop nullish caller props", async () => {
      const plugin = svgVan();
      const svgPath = resolve(__dirname, "./fixtures/vanjs.svg");
      const result = await (plugin?.load as Load)?.(svgPath + "?van");

      const code = result?.code ?? "";
      // `false` and `0` are valid prop values, only `null`/`undefined` are dropped
      expect(code).toContain("rest[k] != null");
      expect(code).not.toContain("if (rest[k])");
    });

    it("should not let a `__proto__` prop change the props prototype", async () => {
      const plugin = svgVan();
      const svgPath = resolve(__dirname, "./fixtures/vanjs.svg");
      const result = await (plugin?.load as Load)?.(svgPath + "?van");

      const code = result?.code ?? "";
      // a changed prototype makes vanjs-core drop the whole props object
      expect(code).toContain('k !== "__proto__"');
    });

    it("should skip comments", () => {
      const code = htmlToVanModule(`<svg><!-- a comment --><path d="M0 0"/></svg>`);
      expect(code.code).not.toContain("undefined");
      expect(code.code).toContain("path(");
    });

    it("should use the first element as root when an xml declaration precedes it", () => {
      const code = htmlToVanModule(
        `<?xml version="1.0" encoding="utf-8"?>\n<svg width="24"><path d="M0 0"/></svg>`,
      );
      expect(code.code).toContain("svg(");
      expect(code.code).not.toContain("xml(");
      expect(code.components).toEqual([]);
    });

    it("should use the first element as root when text precedes it", () => {
      const code = htmlToVanModule(`hello <svg width="24"><path d="M0 0"/></svg>`);
      expect(code.code).toContain("svg(");
      expect(code.attributes).toEqual({ width: "24" });
    });

    it("should skip nested processing instructions", () => {
      const code = htmlToVanModule(`<svg><?php echo 1 ?><path d="M0 0"/></svg>`);
      // the instruction is not a component, it must not be referenced
      expect(code.code).not.toContain("php");
      expect(code.components).toEqual([]);
      expect(code.tagBindings).toBe("svg, path");
    });

    it("should not let a tag shadow a component local", () => {
      const code = htmlToVanModule(`<svg><props x="1"/><children y="2"/></svg>`);
      // `props` and `children` are locals of the generated component
      expect(code.tagBindings).toBe('svg, "props": $props, "children": $children');
      expect(code.code).toContain('$props({ "x": "1" })');
      expect(code.code).toContain('$children({ "y": "2" })');
    });

    it("should not let a tag shadow the van import", () => {
      const code = htmlToVanModule(`<svg><van/></svg>`);
      // `van` is the import of the generated module, a bare binding would
      // shadow it and produce a duplicate declaration
      expect(code.tagBindings).toBe('svg, "van": $van');
      expect(code.code).toContain("$van({  })");
    });

    it("should give colliding tag names distinct bindings", async () => {
      const code = htmlToVanModule(`<svg><font-face/><font$face/><font:face/></svg>`);
      const bindings = code.tagBindings.split(", ");
      expect(new Set(bindings).size).toBe(bindings.length);
      // the generated module must be syntactically valid (no duplicate binding)
      await assertValidModule(
        `const { ${code.tagBindings} } = van.tags("x"); const props = {}; return ${code.code};`,
      );
    });

    it("should handle deeply nested markup without a stack overflow", () => {
      const depth = 5000;
      const html = "<svg>" + "<g>".repeat(depth) + "</g>".repeat(depth) + "</svg>";
      const code = htmlToVanCode(html);
      expect(code.code).toContain("svg(");
      // indentation is capped, so the output stays linear in the depth
      // (uncapped indentation would produce tens of megabytes here)
      expect(code.code.length).toBeLessThan(depth * 80);
    });

    it("should follow the upstream shape semantics (title becomes a sibling)", () => {
      // known upstream limitation: `@thednp/domparser` treats `<path>` as
      // self closing, so the title is rendered as a sibling, not a child
      const code = htmlToVanModule(`<svg><path d="M0 0"><title>a title</title></path></svg>`);
      expect(code.code).toContain('path({ "d": "M0 0" })');
      expect(code.code).toContain('title({  },"a title")');
    });

    it("should merge the caller props at runtime", async () => {
      const plugin = svgVan();
      const svgPath = resolve(__dirname, "./fixtures/vanjs.svg");
      const result = await (plugin?.load as Load)?.(svgPath + "?van");

      const code = result?.code ?? "";
      const props = await renderComponent(code, {
        width: 0,
        "aria-hidden": false,
        "data-null": null,
        "data-undefined": undefined,
      });

      // `false` and `0` are passed through
      expect(props.width).toBe(0);
      expect(props["aria-hidden"]).toBe(false);
      // `null` and `undefined` are dropped
      expect("data-null" in props).toBe(false);
      expect("data-undefined" in props).toBe(false);
      // the defaults are kept
      expect(props.viewBox).toBe("0 0 768 767.999994");
    });

    it("should keep the props prototype when a `__proto__` prop is passed", async () => {
      const plugin = svgVan();
      const svgPath = resolve(__dirname, "./fixtures/vanjs.svg");
      const result = await (plugin?.load as Load)?.(svgPath + "?van");

      const code = result?.code ?? "";
      const props = await renderComponent(code, JSON.parse('{"__proto__": {"x": 1}}'));

      // a changed prototype makes vanjs-core drop the whole props object
      expect(Object.getPrototypeOf(props)).toBe(Object.prototype);
      expect(props.viewBox).toBe("0 0 768 767.999994");
    });

    it("should produce valid code for an svg without root attributes", async () => {
      const code = htmlToVanModule(`<svg><path d="M0 0"/></svg>`);
      expect(code.code).toContain("path(");
      await assertValidModule(`const props = ${code.rootProps}; return ${code.code};`);
    });

    it("should escape quotes in attribute values", async () => {
      const code = htmlToVanModule(`<svg aria-label="Say "hi""></svg>`);
      await assertValidModule(`const props = ${code.rootProps}; return ${code.code};`);
    });

    it("should escape backticks and interpolations in text nodes", async () => {
      const code = htmlToVanModule("<svg><text>a`b ${c}</text></svg>");
      await assertValidModule(`const props = ${code.rootProps}; return ${code.code};`);
    });

    it("should escape backslashes and newlines in attribute values", async () => {
      const code = htmlToVanModule(`<svg d="M0 0\nL1 1\\"></svg>`);
      await assertValidModule(`const props = ${code.rootProps}; return ${code.code};`);
    });

    it("should keep the caller props overriding the root defaults", () => {
      const code = htmlToVanModule(`<svg viewBox="0 0 24 24"><path d="M0 0"/></svg>`);
      expect(code.rootProps).toContain("viewBox");
      expect(code.code).toContain("path(");
    });

    it("should return an empty module for empty input", () => {
      expect(htmlToVanModule()).toEqual({
        code: "",
        attributes: {},
        tags: [],
        components: [],
        rootProps: "{}",
        tagBindings: "",
      });
    });
  });

  describe("helpers", () => {
    it("should quote keys that are not valid identifiers", () => {
      expect(quoteText("viewBox")).toBe("viewBox");
      expect(quoteText("aria-label")).toBe('"aria-label"');
      expect(quoteText('a"b')).toBe('"a\\"b"');
    });

    it("should convert tag names to valid identifiers", () => {
      expect(safeIdentifier("svg")).toBe("svg");
      expect(safeIdentifier("clipPath")).toBe("clipPath");
      expect(safeIdentifier("font-face")).toBe("$font$00002dface");
      expect(safeIdentifier("a💥b")).toBe("$a$01f4a5b");
      expect(safeIdentifier("class")).toBe("$class");
    });

    it("should build tag bindings", () => {
      expect(tagBindings(["svg", "path"])).toBe("svg, path");
      expect(tagBindings(["font-face"])).toBe('"font-face": $font$00002dface');
    });

    it("should convert a node to van code", () => {
      const code = DOMToVan(
        {
          tagName: "path",
          nodeName: "PATH",
          attributes: { d: "M0 0" },
          children: [],
        },
        1,
      );
      expect(code).toBe('  path({ "d": "M0 0" })');
    });

    it("should convert a root node to van code with the props spread", () => {
      const code = DOMToVan({
        tagName: "svg",
        nodeName: "SVG",
        attributes: { viewBox: "0 0 24 24" },
        children: [],
      });
      expect(code).toBe('svg({ viewBox: "0 0 24 24", ...props })');
    });

    it("should convert a root node without attributes to van code", () => {
      const code = DOMToVan({
        tagName: "svg",
        nodeName: "SVG",
        attributes: undefined as unknown as Record<string, string>,
        children: [],
      });
      expect(code).toBe("svg({ ...props })");
    });

    it("should convert a text node to van code", () => {
      expect(
        DOMToVan({
          tagName: "",
          nodeName: "#text",
          nodeValue: "hello",
          children: [],
        }),
      ).toBe('"hello"');
      expect(
        DOMToVan({
          tagName: "",
          nodeName: "#text",
          nodeValue: "",
          children: [],
        }),
      ).toBe("");
    });

    it("should convert a cdata node to van code", () => {
      expect(
        DOMToVan({
          tagName: "",
          nodeName: "#cdata",
          nodeValue: "a < b",
          children: [],
        }),
      ).toBe('"a < b"');
    });

    it("should skip nodes without a tag name", () => {
      expect(
        DOMToVan({
          tagName: "",
          nodeName: "#comment",
          nodeValue: "<!-- a comment -->",
          children: [],
        }),
      ).toBe("");
    });

    it("should convert a node with an undefined attribute value", () => {
      const code = DOMToVan(
        {
          tagName: "path",
          nodeName: "PATH",
          attributes: { d: undefined as unknown as string },
          children: [],
        },
        1,
      );
      expect(code).toBe('  path({ "d": "" })');
    });

    it("should convert a node without children to van code", () => {
      const code = DOMToVan(
        {
          tagName: "path",
          nodeName: "PATH",
          attributes: {},
          children: undefined as unknown as [],
        },
        1,
      );
      expect(code).toBe("  path({  })");
    });

    it("should convert a node to van code with a root props identifier", () => {
      const code = DOMToVan(
        {
          tagName: "svg",
          nodeName: "SVG",
          attributes: { viewBox: "0 0 24 24" },
          children: [],
        },
        0,
        "props",
      );
      expect(code).toBe("svg(props)");
    });
  });
});
