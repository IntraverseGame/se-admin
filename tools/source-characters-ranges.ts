// Which code points are hidden, and which typographic ones Markdown may use
// (tools/source-characters.ts says why).

export const SPACE = 0x20;
export const TAB = 0x09;
export const LF = 0x0a;
export const CR = 0x0d;
export const DEL = 0x7f;
export const BOM = 0xfe_ff;

export type Range = readonly [number, number];

/**
 * Typographic characters allowed in Markdown (the tree uses these and no
 * others): middle dot, multiplication sign, en and em dash, ellipsis, arrows
 * (left, up, right, down, both ways), box drawing, up and down triangles.
 */
export const MARKDOWN_TYPOGRAPHY: readonly Range[] = [
  [0xb7, 0xb7],
  [0xd7, 0xd7],
  [0x20_13, 0x20_14],
  [0x20_26, 0x20_26],
  [0x21_90, 0x21_95],
  [0x25_00, 0x25_7f],
  [0x25_b2, 0x25_b2],
  [0x25_bc, 0x25_bc],
];

/**
 * Code points that render as nothing or as a space and are not in a category
 * the pattern below covers: variation selectors, tag characters, and letters or
 * marks drawn blank.
 */
const BLANK: readonly Range[] = [
  [0x03_4f, 0x03_4f],
  [0x11_5f, 0x11_60],
  [0x17_b4, 0x17_b5],
  [0x18_0b, 0x18_0e],
  [0x28_00, 0x28_00],
  [0x31_64, 0x31_64],
  [0xfe_00, 0xfe_0f],
  [0xff_a0, 0xff_a0],
  [0xe_00_00, 0xe_00_7f],
  [0xe_01_00, 0xe_01_ef],
];

/**
 * Control, format, private use, surrogate, and every separator but a plain
 * space.
 */
const HIDDEN_CATEGORY = /^[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}\p{Zs}]$/u;

export const inRanges = (code: number, ranges: readonly Range[]): boolean =>
  ranges.some(([low, high]) => code >= low && code <= high);

export const hex = (code: number): string =>
  `U+${code.toString(16).toUpperCase().padStart(4, "0")}`;

/** Is the code point one that cannot be seen, or is drawn as a space? */
export const isHidden = (code: number): boolean => {
  if (code === TAB || code === LF || code === CR || code === SPACE)
    return false;
  if (code === DEL) return true;
  return (
    HIDDEN_CATEGORY.test(String.fromCodePoint(code)) || inRanges(code, BLANK)
  );
};
