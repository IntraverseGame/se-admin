// The design-system gate (specs/design-system/tokens.md, ADR-008). The look is
// the tokens: a colour is written once, in tokens.css, and used by name.

import { COLOUR_KEYWORDS, hexColours } from "./design-colours.ts";

export type DesignFinding = { readonly line: number; readonly message: string };

const TOKENS_FILE = "styles/tokens.css";
const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const UTILITY =
  "bg|text|border|ring|ring-offset|fill|stroke|from|via|to|outline|divide|decoration|accent|caret|shadow|placeholder|border-[xytblrse]";

const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/u;
const COLOR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/u;
// tokens.css defines both modes; light-dark() would hide a pair of literals.
const LIGHT_DARK = /\blight-dark\(/u;
const KEYWORD = `(?<![\\w-])(?:${COLOUR_KEYWORDS})(?![\\w-])`;
// A colour property whose value names a colour keyword: `color: red`,
// `border: 1px solid Canvas`, `background: light-dark(...)`.
const CSS_KEYWORD_COLOUR = new RegExp(
  `(?<![\\w-])(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-color)?|outline(?:-color)?|fill|stroke|box-shadow|text-shadow|caret-color|accent-color|text-decoration(?:-color)?|column-rule(?:-color)?|scrollbar-color|stop-color|flood-color|lighting-color)\\s*:[^;{}]*${KEYWORD}`,
  "iu",
);
// A JSX or DOM attribute that takes a colour, given a keyword: fill="red".
const ATTRIBUTE_KEYWORD_COLOUR = new RegExp(
  `\\b(?:fill|stroke|stopColor|floodColor|lightingColor|color|bgcolor)\\s*=\\s*\\{?\\s*["'\`](?:${COLOUR_KEYWORDS})["'\`]`,
  "iu",
);
// A DOM style property written from code.
const STYLE_ASSIGNMENT =
  /\.style\.(?:color|background\w*|fill|stroke|border\w*Color|boxShadow|outlineColor|caretColor|accentColor)(?![A-Za-z])|\.style\.setProperty\(\s*["'`](?:color|background|fill|stroke|border|outline|box-shadow)/u;
const PALETTE_CLASS = new RegExp(
  `(?<![\\w-])(?:[a-z0-9:-]+:)?(?:${UTILITY})-(?:${PALETTE})-\\d{2,3}(?:/\\d+)?(?![\\w-])`,
  "u",
);
const BARE_COLOR_CLASS =
  /(?<![\w-])(?:[a-z0-9:-]+:)?(?:bg|text|border|ring|fill|stroke)-(?:white|black)(?:\/\d+)?(?![\w-])/u;
const ARBITRARY_COLOR =
  /(?<![\w-])(?:[a-z0-9:-]+:)?[a-z-]+-\[(?:color:)?(?:#|rgba?\(|hsla?\(|hwb\(|lab\(|lch\(|oklch\(|oklab\(|color\(|light-dark\()/u;
// text-[red]: a keyword in a colour utility's brackets.
const ARBITRARY_KEYWORD = new RegExp(
  `(?<![\\w-])(?:[a-z0-9:-]+:)?(?:bg|text|border|ring|fill|stroke|from|via|to|outline|divide|decoration|accent|caret|shadow|placeholder)-\\[(?:color:)?(?:${COLOUR_KEYWORDS})\\]`,
  "iu",
);
const STYLE_PROPERTY =
  /(?<![\w-])(?:color|background\w*|fill|stroke|\w*Color|boxShadow|outline\w*|border\w*|textShadow|filter)\s*[:,}]/u;
const REMOTE_URL = /(?:src|href|url\()\s*=?\s*["']?(?:https?:)?\/\//iu;

/** The text between the braces that open at `start` (a `{`), or undefined. */
const braceBody = (text: string, start: number): string | undefined => {
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    const character = text[index];
    if (character === "{") depth += 1;
    if (character === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start + 1, index);
    }
  }
  return undefined;
};

/**
 * Inline `style={...}` is for dynamic geometry (a width from data), never for a
 * colour, a border or a shadow, and never from a variable the gate cannot read.
 * Reads the whole attribute, so a style spread over several lines is checked.
 */
const styleAttributeFindings = (text: string): DesignFinding[] => {
  const findings: DesignFinding[] = [];
  for (const match of text.matchAll(/\bstyle\s*=\s*\{/gu)) {
    const body = braceBody(text, match.index + match[0].length - 1);
    const line = text.slice(0, match.index).split("\n").length;
    const trimmed = (body ?? "").trim();
    if (!trimmed.startsWith("{")) {
      findings.push({
        line,
        message:
          "a style that is not an object written in place: the gate cannot read it; use a utility class",
      });
    } else if (STYLE_PROPERTY.test(trimmed)) {
      findings.push({
        line,
        message:
          "an inline style sets a colour, border or shadow: use a token utility",
      });
    }
  }
  return findings;
};

export const checkDesignFile = (
  path: string,
  text: string,
): DesignFinding[] => {
  const findings: DesignFinding[] = [];
  const isTokens = path.endsWith(TOKENS_FILE);
  const isCss = path.endsWith(".css");
  const isMarkup = /\.(?:tsx?|html)$/u.test(path);
  for (const [index, line] of text.split("\n").entries()) {
    const number = index + 1;
    const code = line.replace(/(?:^|\s)\/\/\s.*$/u, "");
    if (!isTokens) {
      if (HEX.test(code))
        findings.push({
          line: number,
          message:
            "a colour literal: use a design token (tokens.css is the only place)",
        });
      if (COLOR_FUNCTION.test(code))
        findings.push({
          line: number,
          message: "a colour function: use a design token",
        });
      if (LIGHT_DARK.test(code))
        findings.push({
          line: number,
          message: "light-dark(): tokens.css defines both modes; use the token",
        });
      if (isCss && CSS_KEYWORD_COLOUR.test(code))
        findings.push({
          line: number,
          message: "a colour keyword (red, Canvas, ...): use a design token",
        });
    }
    if (isMarkup) {
      if (PALETTE_CLASS.test(code))
        findings.push({
          line: number,
          message:
            "a Tailwind palette class: only semantic token utilities exist (bg-card, text-muted-foreground, ...)",
        });
      if (BARE_COLOR_CLASS.test(code))
        findings.push({
          line: number,
          message:
            "white or black utility: use a token (primary, foreground, card, ...)",
        });
      if (ARBITRARY_COLOR.test(code))
        findings.push({
          line: number,
          message: "an arbitrary colour value: use a token",
        });
      if (ARBITRARY_KEYWORD.test(code))
        findings.push({
          line: number,
          message: "a colour keyword in a utility: use a token",
        });
      if (ATTRIBUTE_KEYWORD_COLOUR.test(code))
        findings.push({
          line: number,
          message:
            "a colour keyword in an attribute (fill, stroke, ...): use a token",
        });
      if (STYLE_ASSIGNMENT.test(code))
        findings.push({
          line: number,
          message: "a style colour written from code: use a token utility",
        });
    }
    if ((isCss || path.endsWith(".html")) && REMOTE_URL.test(code)) {
      findings.push({
        line: number,
        message: "a remote URL: the CSP forbids remote resources",
      });
    }
    if (isCss) {
      const importMatch = /@import\s+(?:url\()?\s*["']([^"']+)["']/u.exec(code);
      if (importMatch !== null) {
        const target = importMatch[1] ?? "";
        if (
          target !== "tailwindcss" &&
          !target.startsWith("./") &&
          !target.startsWith("../")
        ) {
          findings.push({
            line: number,
            message: `@import "${target}": only tailwindcss and relative files`,
          });
        }
      }
    }
  }
  if (isMarkup && !path.endsWith(".html")) {
    findings.push(...styleAttributeFindings(text));
  }
  return findings.toSorted((a, b) => a.line - b.line);
};

/**
 * A static asset (an SVG in public/) cannot read the page's CSS variables, so
 * it may hold colour literals, but only values tokens.css defines: the icon
 * cannot drift from the palette. Keywords and colour functions are refused.
 */
export const checkAssetColours = (
  text: string,
  tokensCss: string,
): DesignFinding[] => {
  const allowed = hexColours(tokensCss);
  const findings: DesignFinding[] = [];
  for (const [index, line] of text.split("\n").entries()) {
    const number = index + 1;
    for (const colour of hexColours(line)) {
      if (!allowed.has(colour)) {
        findings.push({
          line: number,
          message: `${colour} is not a colour tokens.css defines`,
        });
      }
    }
    if (COLOR_FUNCTION.test(line) || LIGHT_DARK.test(line)) {
      findings.push({
        line: number,
        message: "a colour function: use a value tokens.css defines",
      });
    }
    if (ATTRIBUTE_KEYWORD_COLOUR.test(line)) {
      findings.push({
        line: number,
        message: "a colour keyword: use a value tokens.css defines",
      });
    }
  }
  return findings;
};
