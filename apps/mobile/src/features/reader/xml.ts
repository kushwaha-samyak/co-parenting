export type XmlNode = {
  name: string;
  attributes: Record<string, string>;
  children: XmlNode[];
  text: string;
};

const maxDepth = 200;
const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decode(value: string) {
  return value.replace(
    /&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(amp|lt|gt|quot|apos));/gi,
    (all, hex, decimal, name) => {
      if (name) return entities[name.toLowerCase()];
      const code = hex ? parseInt(hex, 16) : Number(decimal);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
    },
  );
}

/**
 * Reads the simple XML used inside Office files. Namespace prefixes are dropped.
 * Document types, and so custom entities, are refused rather than expanded.
 */
export function parseXml(source: string): XmlNode {
  const root: XmlNode = { name: "", attributes: {}, children: [], text: "" };
  const open = [root];
  const tokens =
    /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<(\/?)([^\s\/>]+)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)/g;
  for (const match of source.matchAll(tokens)) {
    const [, cdata, closing, tag, rest, text] = match;
    const parent = open[open.length - 1];
    if (cdata !== undefined || text !== undefined) {
      parent.text += cdata ?? decode(text);
      continue;
    }
    if (!tag) continue;
    if (tag.startsWith("!")) throw new Error("Unsupported XML");
    if (closing) {
      if (open.length > 1) open.pop();
      continue;
    }
    const node: XmlNode = {
      name: tag.slice(tag.indexOf(":") + 1),
      attributes: {},
      children: [],
      text: "",
    };
    for (const [, key, double, single] of rest.matchAll(
      /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    ))
      node.attributes[key.slice(key.indexOf(":") + 1)] = decode(double ?? single);
    parent.children.push(node);
    if (!rest.endsWith("/")) open.push(node);
    if (open.length > maxDepth) throw new Error("XML is nested too deeply");
  }
  return root;
}

export const child = (node: XmlNode | undefined, name: string) =>
  node?.children.find((item) => item.name === name);

export const all = (node: XmlNode | undefined, name: string) =>
  node?.children.filter((item) => item.name === name) ?? [];
