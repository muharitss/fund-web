// shortcut: lightweight allowlist HTML tokenizer; swap for sanitize-html if rich-text admin editor adds complex HTML in phase-7.

const STRIP_WITH_CONTENT = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "template",
  "noscript",
  "form",
  "textarea",
  "title",
  "xmp",
]);

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "a",
  "img",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "hr",
  "code",
  "pre",
  "span",
  "div",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel"]),
  img: new Set(["src", "alt", "title"]),
  th: new Set(["colspan", "rowspan"]),
  td: new Set(["colspan", "rowspan"]),
};

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&#([0-9]+);?/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&(colon|amp|lt|gt|quot|apos);/gi, (match, name: string) => {
      const map: Record<string, string> = {
        colon: ":",
        amp: "&",
        lt: "<",
        gt: ">",
        quot: '"',
        apos: "'",
      };
      return map[name.toLowerCase()] ?? match;
    });
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeText(value: string): string {
  return value.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function isSafeUrl(raw: string, allowRelativeAndMailto: boolean): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const decoded = decodeBasicEntities(trimmed).replace(/[\u0000-\u0020\u007f]+/g, "");
  const lower = decoded.toLowerCase();

  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("data:")
  ) {
    return null;
  }

  if (lower.startsWith("https://") || lower.startsWith("http://")) {
    return trimmed;
  }

  const isSingleSlashRelative =
    trimmed.startsWith("/") && !trimmed.startsWith("//") && !decoded.startsWith("//");

  if (allowRelativeAndMailto) {
    if (
      lower.startsWith("mailto:") ||
      isSingleSlashRelative ||
      trimmed.startsWith("#")
    ) {
      return trimmed;
    }
  } else if (isSingleSlashRelative) {
    return trimmed;
  }

  return null;
}

function parseAttributes(rawAttrs: string): Array<[string, string]> {
  const attrs: Array<[string, string]> = [];
  const regex =
    /([a-zA-Z0-9:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(rawAttrs)) !== null) {
    const name = match[1]?.toLowerCase() ?? "";
    const rawValue = match[2] ?? match[3] ?? match[4] ?? "";
    const value = decodeBasicEntities(rawValue);
    if (name) {
      attrs.push([name, value]);
    }
  }
  return attrs;
}

function sanitizeTagAttributes(tag: string, rawAttrs: string): string {
  const allowed = ALLOWED_ATTRS[tag];
  if (!allowed) return "";

  const parsed = parseAttributes(rawAttrs);
  const kept = new Map<string, string>();

  for (const [name, value] of parsed) {
    if (name.startsWith("on") || name === "style" || !allowed.has(name)) {
      continue;
    }

    if (tag === "a" && name === "href") {
      const safe = isSafeUrl(value, true);
      if (safe) kept.set("href", safe);
      continue;
    }

    if (tag === "img" && name === "src") {
      const safe = isSafeUrl(value, false);
      if (safe) kept.set("src", safe);
      continue;
    }

    if ((tag === "th" || tag === "td") && (name === "colspan" || name === "rowspan")) {
      if (/^\d{1,2}$/.test(value.trim())) {
        kept.set(name, value.trim());
      }
      continue;
    }

    if (tag === "a" && name === "target") {
      if (value === "_blank") {
        kept.set("target", "_blank");
      }
      continue;
    }

    kept.set(name, value);
  }

  if (tag === "a" && kept.get("target") === "_blank") {
    kept.set("rel", "noopener noreferrer");
  }

  if (tag === "img" && !kept.has("src")) {
    return "__DROP_TAG__";
  }

  const serialized = Array.from(kept.entries())
    .map(([key, val]) => `${key}="${escapeAttr(val)}"`)
    .join(" ");
  return serialized ? ` ${serialized}` : "";
}

/** Sanitasi konten HTML rich-text agar bebas script, event handler, dan URI berbahaya. */
export function sanitizeHtml(html: string): string {
  if (!html) return "";

  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, "");
  let output = "";
  let i = 0;
  let skipUntilTag: string | null = null;

  while (i < withoutComments.length) {
    const lt = withoutComments.indexOf("<", i);
    if (lt === -1) {
      if (!skipUntilTag) {
        output += escapeText(withoutComments.slice(i));
      }
      break;
    }

    if (lt > i && !skipUntilTag) {
      output += escapeText(withoutComments.slice(i, lt));
    }

    const afterLt = withoutComments.slice(lt + 1);
    const startsLikeTag =
      /^[a-zA-Z!?]/.test(afterLt) || /^\/[a-zA-Z]/.test(afterLt);
    if (!startsLikeTag) {
      if (!skipUntilTag) {
        output += "&lt;";
      }
      i = lt + 1;
      continue;
    }

    const gt = withoutComments.indexOf(">", lt + 1);
    if (gt === -1) {
      if (!skipUntilTag) {
        output += escapeText(withoutComments.slice(lt));
      }
      break;
    }

    const nextLt = withoutComments.indexOf("<", lt + 1);
    if (nextLt !== -1 && nextLt < gt) {
      if (!skipUntilTag) {
        output += "&lt;";
      }
      i = lt + 1;
      continue;
    }

    const rawTag = withoutComments.slice(lt + 1, gt);
    i = gt + 1;

    const tagMatch = /^(\/?)([a-zA-Z][a-zA-Z0-9-]*)([\s\S]*)$/.exec(rawTag);
    if (!tagMatch) {
      continue;
    }

    const isClosing = tagMatch[1] === "/";
    const tagName = (tagMatch[2] ?? "").toLowerCase();
    const rawAttrs = (tagMatch[3] ?? "").trim().replace(/\/$/, "");

    if (skipUntilTag) {
      if (isClosing && tagName === skipUntilTag) {
        skipUntilTag = null;
      }
      continue;
    }

    if (STRIP_WITH_CONTENT.has(tagName)) {
      if (!isClosing && !rawTag.endsWith("/")) {
        skipUntilTag = tagName;
      }
      continue;
    }

    if (!ALLOWED_TAGS.has(tagName)) {
      continue;
    }

    if (isClosing) {
      if (!VOID_TAGS.has(tagName)) {
        output += `</${tagName}>`;
      }
      continue;
    }

    const attrString = sanitizeTagAttributes(tagName, rawAttrs);
    if (attrString === "__DROP_TAG__") {
      continue;
    }

    output += `<${tagName}${attrString}>`;
  }

  return output.trim();
}
