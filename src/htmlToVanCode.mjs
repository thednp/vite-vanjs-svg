import { parseSvg } from "./svgParser.mjs";

/** @typedef {typeof import("./types").DOMToVan} DOMToVanType */
/** @typedef {typeof import("./types").htmlToDOM} htmlToDOMType */
/** @typedef {typeof import("./types").htmlToVanCode} htmlToVanCodeType */
/** @typedef {typeof import("./types").htmlToVanModule} htmlToVanModuleType */
/** @typedef {import("./types").VanJSModule} VanJSModule */
/** @typedef {import("./types").ChildEl} ChildEl */
/** @typedef {import("./types").ChildLike} ChildLike */
/** @typedef {import("./types").RootLike} RootLike */

/** Matches keys that can be used as a bare object literal key. */
const IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z_0-9]+$/;

/** Matches names that can be used as a bare binding identifier. */
const BINDING_RE = /^[a-zA-Z_][a-zA-Z_0-9]*$/;

/** Reserved words and strict mode restricted names. */
const RESERVED = new Set([
  "arguments",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "eval",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "implements",
  "import",
  "in",
  "instanceof",
  "interface",
  "let",
  "new",
  "null",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
]);

/**
 * The names of the bindings of the generated module (the `van` import and
 * the locals of the generated component), a tag with one of these names
 * would shadow the binding and break the generated code.
 */
const COMPONENT_LOCALS = new Set(["children", "props", "van"]);

/**
 * Returns a quoted string if the key is not a valid identifier,
 * otherwise returns the key as is.
 * @type {typeof import("./types").quoteText}
 */
export const quoteText = (key) => (IDENTIFIER_RE.test(key) ? key : JSON.stringify(key));

/**
 * Converts an SVG tag name to a valid JavaScript identifier.
 *
 * Names that are already valid and not reserved are returned unchanged.
 * Every other name is prefixed with `$` and each character that is not a
 * plain identifier character is encoded as `$` followed by its six digit
 * hexadecimal code point, so distinct tag names always produce distinct
 * identifiers (`font-face`, `font$face` and `font:face` never collide).
 *
 * The names of the bindings of the generated module (`van`, `children`
 * and `props`) are reserved as well, a tag with one of those names would
 * shadow the binding.
 *
 * @param {string} name
 * @returns {string}
 */
export const safeIdentifier = (name) => {
  if (BINDING_RE.test(name) && !RESERVED.has(name) && !COMPONENT_LOCALS.has(name)) {
    return name;
  }
  let result = "$";
  // code point iteration is intentional, astral characters encode as one unit
  for (const char of name) {
    result += /[a-zA-Z0-9_]/.test(char)
      ? char
      : "$" + /** @type {number} */ (char.codePointAt(0)).toString(16).padStart(6, "0");
  }
  return result;
};

/**
 * Serializes a record of attributes into JavaScript object literal source.
 * Values are JSON escaped, so quotes, backslashes and newlines are safe.
 *
 * @param {Record<string, string>} [attributes]
 * @returns {string}
 */
const attributesToCode = (attributes) => {
  const entries = Object.entries(attributes ?? {});
  let code = "";
  for (const [key, value] of entries) {
    if (code) code += ", ";
    code += `${quoteText(key)}: ${JSON.stringify(value ?? "")}`;
  }
  return code;
};
/**
 * Builds the destructuring pattern for the given SVG tag names.
 *
 * @param {string[]} names
 * @returns {string}
 */
export const tagBindings = (names) =>
  names
    .map((name) => {
      const safe = safeIdentifier(name);
      return safe === name ? name : `${JSON.stringify(name)}: ${safe}`;
    })
    .join(", ");

/**
 * Converts HTML to DOMLike
 *
 * @type {htmlToDOMType}
 */
export const htmlToDOM = (input) => {
  if (input === undefined || input === null) {
    return {
      root: { nodeName: "#document", children: [] },
      tags: [],
      components: [],
    };
  }
  if (typeof input !== "string") throw new TypeError("input must be a string");
  return parseSvg(input);
};

/**
 * Converts a `DOMNode` to a VanJS code string.
 *
 * When `rootProps` is provided, the root element receives that identifier
 * as its props argument instead of an inline object literal.
 *
 * @type {DOMToVanType}
 */
export const DOMToVan = (input, depth = 0, rootProps = null) => {
  // The conversion is iterative (an explicit stack instead of recursion),
  // so a deeply nested document cannot overflow the call stack. Indentation
  // is capped, so the generated code of a deep tree stays linear in size
  // instead of growing quadratically with the nesting depth.
  const MAX_INDENT = 10;

  /**
   * One frame of the explicit stack.
   * @typedef {{ node: ChildEl, depth: number, started: boolean, kids: ChildLike[], firstChildIsText: boolean, hasAttrs: boolean, childIndent: string, output: string, index: number, childCount: number }} Frame
   */

  /** @type {Frame[]} */
  const stack = [
    {
      node: /** @type {ChildEl} */ (input),
      depth,
      started: false,
      kids: [],
      firstChildIsText: false,
      hasAttrs: false,
      childIndent: "",
      output: "",
      index: 0,
      childCount: 0,
    },
  ];
  let result = "";

  /**
   * Attaches a finished child to its parent frame.
   * @param {string} childCode the generated code of the child.
   */
  const attach = (childCode) => {
    const parent = stack[stack.length - 1];
    if (!parent || !childCode) return;
    parent.output +=
      "," +
      (parent.firstChildIsText ? (parent.hasAttrs ? " " : "") : parent.childIndent) +
      childCode;
    parent.childCount++;
  };

  while (stack.length) {
    const frame = stack[stack.length - 1];
    const { tagName, nodeName, attributes, children, nodeValue } = frame.node;

    if (!frame.started) {
      // text nodes are string literals, comments are not rendered
      if (nodeName === "#text" || nodeName === "#cdata") {
        result = nodeValue ? JSON.stringify(nodeValue) : "";
        stack.pop();
        attach(result);
        continue;
      }
      if (!tagName || tagName.startsWith("?")) {
        // nodes without a tag name and processing instructions are not rendered
        result = "";
        stack.pop();
        attach(result);
        continue;
      }

      const kids = children ?? [];
      const attrs = attributesToCode(attributes);
      const props =
        frame.depth === 0
          ? rootProps
            ? rootProps
            : attrs
              ? `{ ${attrs}, ...props }`
              : `{ ...props }`
          : `{ ${attrs} }`;

      frame.started = true;
      frame.kids = /** @type {ChildLike[]} */ (kids);
      frame.firstChildIsText = kids[0]?.nodeName === "#text";
      frame.hasAttrs = Boolean(attrs);
      frame.childIndent = "\n" + "  ".repeat(Math.min(frame.depth + 1, MAX_INDENT));
      frame.output =
        "  ".repeat(Math.min(frame.depth, MAX_INDENT)) + `${safeIdentifier(tagName)}(${props}`;
    }

    if (frame.index < frame.kids.length) {
      const kid = frame.kids[frame.index++];
      stack.push({
        node: /** @type {ChildEl} */ (kid),
        depth: frame.depth + 1,
        started: false,
        kids: [],
        firstChildIsText: false,
        hasAttrs: false,
        childIndent: "",
        output: "",
        index: 0,
        childCount: 0,
      });
      continue;
    }

    frame.output += frame.childCount && !frame.firstChildIsText ? frame.childIndent + ")" : ")";
    result = frame.output;
    stack.pop();
    attach(result);
  }

  return result;
};

/**
 * Finds the root element of a parsed document.
 *
 * Text, comments and processing instructions (e.g. `<?xml ... ?>`) can
 * precede the root element, they are not part of the component.
 *
 * @param {RootLike} root
 * @returns {ChildEl | null}
 */
const findRoot = (root) => {
  const { children } = root;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (!child?.tagName) continue;
    if (child.tagName.startsWith("?")) continue;
    return child;
  }
  return null;
};

/**
 * Builds the VanJS code for an SVG document.
 *
 * @param {string | undefined} input
 * @param {string | null} [rootProps] identifier used as the root props argument
 * @returns {VanJSModule}
 */
const buildVanCode = (input, rootProps = null) => {
  const { root, components, tags } = htmlToDOM(input);
  const rootNode = findRoot(root);
  if (!rootNode) {
    return {
      code: "",
      tags: [],
      components: [],
      attributes: {},
      rootProps: "{}",
      tagBindings: "",
    };
  }
  const { tagName, nodeName, attributes, children } = rootNode;
  const code = DOMToVan({ tagName, nodeName, attributes, children }, 0, rootProps);

  return {
    code,
    tags,
    components,
    attributes,
    rootProps: `{ ${attributesToCode(attributes)} }`,
    tagBindings: tagBindings([...tags, ...components]),
  };
};

/**
 * Converts HTML markup to VanJS code.
 *
 * @type {htmlToVanCodeType}
 */
export const htmlToVanCode = (input) => {
  const { code, tags, components, attributes } = buildVanCode(input);
  return { code, tags, components, attributes };
};

/**
 * Converts HTML markup to VanJS code where the root element receives the
 * `props` identifier, so the defaults and the caller overrides can be
 * merged into a single object before rendering.
 *
 * @type {htmlToVanModuleType}
 */
export const htmlToVanModule = (input) => buildVanCode(input, "props");
