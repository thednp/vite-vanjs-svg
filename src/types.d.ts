import "./global.d.ts";

import type { FilterPattern, OxcOptions, Plugin } from "vite";

export type VitePluginSvgVanOptions = {
  oxcOptions?: OxcOptions;
  exclude?: FilterPattern;
  include?: FilterPattern;
};

export declare const VitePluginVanSVG: (
  config?: VitePluginSvgVanOptions,
) => Plugin<VitePluginSvgVanOptions>;
export default VitePluginVanSVG;

/**
 * An element node, e.g. `<svg>`.
 */
export type NodeLike = {
  tagName: string;
  nodeName: string;
  attributes: Record<string, string>;
  children: ChildLike[];
  nodeValue?: string;
};

/**
 * A text or comment node.
 */
export type TextLike = {
  nodeName: string;
  nodeValue: string;
  tagName?: string;
  children: ChildLike[];
  attributes?: Record<string, string>;
};

/**
 * Any node of the parsed tree.
 */
export type ChildLike = NodeLike | TextLike;

/**
 * The document node.
 */
export type RootLike = {
  nodeName: "#document";
  children: ChildLike[];
};

/**
 * The result of parsing a document.
 */
export type ParseResult = {
  root: RootLike;
  components: string[];
  tags: string[];
};

export type VanJSCode = {
  code: string;
  tags: string[];
  components: string[];
  attributes?: Record<string, string>;
};

export type VanJSModule = VanJSCode & {
  /** Serialized root attributes, e.g. `{ "viewBox": "0 0 24 24" }` */
  rootProps: string;
  /** Destructuring pattern for the SVG tag names, e.g. `svg, path` */
  tagBindings: string;
};

/**
 * A node of the parsed tree, an element or a text node.
 */
export type ChildEl = {
  tagName?: string;
  nodeName: string;
  attributes?: Record<string, string>;
  children?: ChildLike[];
  nodeValue?: string;
};

/**
 * Converts a `ChildLike` to a VanJS code string
 * @param input
 * @param depth
 * @param rootProps identifier used as the root element props argument
 */
export const DOMToVan: (input: ChildEl, depth?: number, rootProps?: string | null) => string;

/**
 * Converts HTML to VanJS code.
 */
export const htmlToVanCode: (input?: string) => VanJSCode;

/**
 * Converts HTML to VanJS code where the root element receives the `props`
 * identifier as its props argument.
 */
export const htmlToVanModule: (input?: string) => VanJSModule;

/** Converts HTML to DOMLike */
export const htmlToDOM: (input?: string) => ParseResult;

/**
 * Scans an SVG document into a DOM like tree.
 */
export const parseSvg: (input: string) => ParseResult;

/**
 * Returns a quoted string if the key is not a valid identifier,
 * otherwise returns the key as is.
 */
export const quoteText: (key: string) => string;

/**
 * Converts an SVG tag name to a valid JavaScript identifier.
 */
export const safeIdentifier: (name: string) => string;

/**
 * Builds a destructuring pattern for the given SVG tag names.
 */
export const tagBindings: (names: string[]) => string;
