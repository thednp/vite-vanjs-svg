import { describe, expect, it } from "vite-plus/test";
import { parseSvg } from "../src/svgParser.mjs";
import { htmlToDOM } from "../src/htmlToVanCode.mjs";

describe("svg parser", () => {
  it("should parse an element with attributes", () => {
    const { root, tags } = parseSvg(`<svg width="24" viewBox="0 0 24 24"/>`);
    expect(tags).toEqual(["svg"]);
    expect(root.children[0]).toEqual({
      tagName: "svg",
      nodeName: "SVG",
      attributes: { width: "24", viewBox: "0 0 24 24" },
      children: [],
    });
  });

  it("should support single quoted and unquoted values", () => {
    const { root } = parseSvg(`<svg a='1' b=2 c/>`);
    expect(root.children[0]?.attributes).toEqual({ a: "1", b: "2", c: "" });
  });

  it("should keep the last value of a duplicated attribute", () => {
    const { root } = parseSvg(`<svg width="1" width="2"/>`);
    expect(root.children[0]?.attributes).toEqual({ width: "2" });
  });

  it("should support a `>` inside an attribute value", () => {
    const { root } = parseSvg(`<svg data-x="a>b"/>`);
    expect(root.children[0]?.attributes).toEqual({ "data-x": "a>b" });
    expect(root.children[0]?.children).toEqual([]);
  });

  it("should support whitespace before the self closing slash", () => {
    const { root } = parseSvg(`<svg><path d="M0 0" /></svg>`);
    expect(root.children[0]?.children[0]?.tagName).toBe("path");
    expect(root.children[0]?.children[0]?.children).toEqual([]);
  });

  it("should not support whitespace around the attribute value", () => {
    // upstream `@thednp/domparser` semantics: whitespace around `=` makes
    // the name and the value separate attributes
    const { root } = parseSvg(`<svg width = "1" height= 2 />`);
    expect(root.children[0]?.attributes).toEqual({
      width: "",
      '"1"': "",
      height: "",
      "2": "",
    });
  });

  it("should support a self closing slash separated from the tag", () => {
    const { root } = parseSvg(`<svg><path d="M0 0" / ></svg>`);
    expect(root.children[0]?.children[0]?.tagName).toBe("path");
    expect(root.children[0]?.children[0]?.children).toEqual([]);
  });

  it("should nest elements", () => {
    const { root, tags } = parseSvg(`<svg><g><path d="M0 0"/></g></svg>`);
    expect(tags).toEqual(["svg", "g", "path"]);
    expect(root.children[0]?.children[0]?.children[0]?.tagName).toBe("path");
  });

  it("should collect components", () => {
    const { components, tags } = parseSvg(
      `<svg><LinearGradient id="a"/><my-element id="b"/><path d="M0 0"/></svg>`,
    );
    expect(components).toEqual(["LinearGradient", "my-element"]);
    expect(tags).toEqual(["svg", "path"]);
  });

  it("should keep comments in the tree", () => {
    const { root } = parseSvg(`<svg><!-- a comment --><path d="M0 0"/></svg>`);
    expect(root.children[0]?.children).toHaveLength(2);
    expect(root.children[0]?.children[0]?.nodeName).toBe("#comment");
    expect(root.children[0]?.children[1]?.tagName).toBe("path");
  });

  it("should keep CDATA content as literal text", () => {
    const { root } = parseSvg(`<svg><text><![CDATA[a < b & c]]></text></svg>`);
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe("a < b & c");
  });

  it("should skip doctypes", () => {
    const { root } = parseSvg(
      `<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd"><svg/>`,
    );
    expect(root.children).toHaveLength(1);
    expect(root.children[0]?.tagName).toBe("svg");
  });

  it("should parse processing instructions", () => {
    const { root } = parseSvg(`<?xml version="1.0" encoding="utf-8"?><svg/>`);
    expect(root.children[0]?.tagName).toBe("?xml");
    expect(root.children[1]?.tagName).toBe("svg");
  });

  it("should treat script and style content as raw text", () => {
    const { root } = parseSvg(
      `<svg><script>if (a < b && c > d) { x(); }</script><style>.a{fill:red}</style></svg>`,
    );
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe(
      "if (a < b && c > d) { x(); }",
    );
    expect(root.children[0]?.children[1]?.children[0]?.nodeValue).toBe(".a{fill:red}");
  });

  it("should decode named entities", () => {
    const { root } = parseSvg(
      `<svg data-a="a&b" data-b="<x>" data-c="<q>" data-d="&apos;s&apos;"><text>a & b</text></svg>`,
    );
    expect(root.children[0]?.attributes).toEqual({
      "data-a": "a&b",
      "data-b": "<x>",
      "data-c": "<q>",
      "data-d": "'s'",
    });
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe("a & b");
  });

  it("should decode numeric entities", () => {
    const { root } = parseSvg(
      `<svg data-a="&#65;" data-b="&#x42;" data-c="&#160;"><text>&#8212;</text></svg>`,
    );
    expect(root.children[0]?.attributes).toEqual({
      "data-a": "A",
      "data-b": "B",
      "data-c": " ",
    });
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe("—");
  });

  it("should keep unknown entities as is", () => {
    const { root } = parseSvg(`<svg data-a="&unknown;" data-b="&#zz;"/>`);
    expect(root.children[0]?.attributes).toEqual({
      "data-a": "&unknown;",
      "data-b": "&#zz;",
    });
  });

  it("should not decode entities that match Object.prototype members", () => {
    // the entity map has no prototype, these references stay literal
    const { root } = parseSvg(
      `<svg data-a="&constructor;" data-b="&__proto__;"><text>&toString;</text></svg>`,
    );
    expect(root.children[0]?.attributes).toEqual({
      "data-a": "&constructor;",
      "data-b": "&__proto__;",
    });
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe("&toString;");
  });

  it("should not crash on an empty tag", () => {
    expect(() => parseSvg(`<svg><></></svg>`)).not.toThrow();
    const { root } = parseSvg(`<svg><></></svg>`);
    expect(root.children[0]?.tagName).toBe("svg");
  });

  it("should skip an attribute without a name", () => {
    // like browsers do, the stray `=` is dropped and `x` becomes a boolean attribute
    const { root } = parseSvg(`<svg =x width="1"/>`);
    expect(root.children[0]?.attributes).toEqual({ x: "", width: "1" });
  });

  it("should support upper case raw text tags", () => {
    const { root } = parseSvg(`<svg><SCRIPT>a < b</SCRIPT></svg>`);
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe("a < b");
  });

  it("should not crash on an unterminated raw text tag", () => {
    expect(() => parseSvg(`<svg><script>a < b`)).not.toThrow();
    const { root } = parseSvg(`<svg><script>a < b`);
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe("a < b");
  });

  it("should ignore a closing tag that does not match", () => {
    const { root } = parseSvg(`<svg><script>x</stylex>y</script><path d="M0 0"/></svg>`);
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe("x</stylex>y");
    expect(root.children[0]?.children[1]?.tagName).toBe("path");
  });

  it("should not close a raw text element on a longer name", () => {
    // `</scriptx>` is not the closing tag of `<script>`
    const { root } = parseSvg(`<svg><script>a</scriptx>b</script><path d="M0 0"/></svg>`);
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe("a</scriptx>b");
    expect(root.children[0]?.children[1]?.tagName).toBe("path");
  });

  it("should not crash on a raw text element without a closing bracket", () => {
    expect(() => parseSvg(`<svg><script>x</script `)).not.toThrow();
    const { root } = parseSvg(`<svg><script>x</script `);
    expect(root.children[0]?.children[0]?.children[0]?.nodeValue).toBe("x");
  });

  it("should treat a shape element as self closing", () => {
    // known upstream limitation: `@thednp/domparser` lists the SVG shape
    // elements as self closing, so the title becomes a sibling of the path
    const { root } = parseSvg(`<svg><path d="M0 0"><title>a title</title></path><rect/></svg>`);
    const svg = root.children[0];
    expect(svg?.children).toHaveLength(3);
    expect(svg?.children[0]?.tagName).toBe("path");
    expect(svg?.children[0]?.children).toEqual([]);
    expect(svg?.children[1]?.tagName).toBe("title");
    expect(svg?.children[2]?.tagName).toBe("rect");
  });

  it("should treat a use element as self closing", () => {
    // known upstream limitation, see the shape element case above
    const { root } = parseSvg(`<svg><use href="#a"><title>hi</title></use></svg>`);
    const svg = root.children[0];
    expect(svg?.children[0]?.tagName).toBe("use");
    expect(svg?.children[0]?.children).toEqual([]);
    expect(svg?.children[1]?.tagName).toBe("title");
  });

  it("should not treat a `__proto__` attribute as the prototype", () => {
    const { root } = parseSvg(`<svg __proto__="x" constructor="y" width="1"/>`);
    const attributes = root.children[0]?.attributes ?? {};
    // the value is always a string, the prototype cannot be changed
    expect(Object.getPrototypeOf(attributes)).toBe(Object.prototype);
    expect(Object.hasOwn(attributes, "__proto__")).toBe(false);
    // other names are regular attributes
    expect(attributes.constructor).toBe("y");
    expect(attributes.width).toBe("1");
  });

  it("should not add the trailing `?` of an instruction to its attributes", () => {
    const { root } = parseSvg(`<?xml version="1.0" encoding="utf-8"?><svg/>`);
    expect(root.children[0]?.attributes).toEqual({
      version: "1.0",
      encoding: "utf-8",
    });
  });

  it("should handle a document without any tag", () => {
    const { root, tags } = parseSvg(`hello`);
    expect(tags).toEqual([]);
    expect(root.children[0]?.nodeValue).toBe("hello");
  });

  it("should not crash on unterminated constructs", () => {
    expect(() => parseSvg(`<!DOCTYPE svg`)).not.toThrow();
    expect(() => parseSvg(`<?xml version="1.0"`)).not.toThrow();
    expect(() => parseSvg(`<svg></svg`)).not.toThrow();
  });

  it("should replace an out of range character reference", () => {
    // upstream behavior, the same replacement a browser makes
    const { root } = parseSvg(`<svg data-a="&#x110000;"/>`);
    expect(root.children[0]?.attributes).toEqual({ "data-a": "\uFFFD" });
  });

  it("should skip an empty raw text element", () => {
    const { root } = parseSvg(`<svg><script></script><style>  </style></svg>`);
    expect(root.children[0]?.children[0]?.children).toEqual([]);
    expect(root.children[0]?.children[1]?.children).toEqual([]);
  });

  it("should not crash on a raw text element without a closing bracket", () => {
    expect(() => parseSvg(`<svg><script>x</script`)).not.toThrow();
  });

  it("should not crash on an unterminated tag", () => {
    expect(() => parseSvg(`<svg><g`)).not.toThrow();
    expect(() => parseSvg(`<svg`)).not.toThrow();
    expect(() => parseSvg(`<svg><!--`)).not.toThrow();
    expect(() => parseSvg(`<svg><![CDATA[`)).not.toThrow();
  });

  it("should expose the parsed tree through htmlToDOM", () => {
    const result = htmlToDOM(`<svg width="24"/>`);
    expect(result.tags).toEqual(["svg"]);
    expect(result.root.nodeName).toBe("#document");
  });
});
