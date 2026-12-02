// How the scanner reads bytes as text (public-content.ts): which files are text
// or binary by name, and how UTF-16 is recognised with or without a byte order
// mark.

export const TEXT_EXTENSION =
  /\.(?:[cm]?[jt]sx?|json|md|ya?ml|css|html|svg|txt|toml|sh|env|example|lock|cjs|mjs)$/u;

export const hasNul = (bytes: Uint8Array): boolean => bytes.includes(0);

/** Extensions of files that are binary by nature: a NUL in them is expected. */
export const BINARY_EXTENSION =
  /\.(?:png|jpe?g|gif|webp|avif|ico|bmp|tiff?|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|br|zst|xz|7z|wasm|mp[34]|webm|mov|ogg|wav|flac|bin|node|so|dylib|exe|dll|class|jar|tfstate|sqlite3?|db|har|pcapng?|pem|key|p8|p12|pfx|jks|keystore|crt|cer|der|dump|bak)$/iu;

/**
 * UTF-16 text, with or without a byte order mark. Without one, the text is
 * recognised by its NULs: in UTF-16 of mostly ASCII text every other byte is
 * zero, so one byte parity holds many NULs and the other almost none.
 */
export const decodeUtf16 = (bytes: Uint8Array): string | undefined => {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  const pairs = Math.floor(bytes.length / 2);
  if (pairs < 4) return undefined;
  let even = 0;
  let odd = 0;
  for (let index = 0; index < pairs * 2; index += 2) {
    if (bytes[index] === 0) even += 1;
    if (bytes[index + 1] === 0) odd += 1;
  }
  if (odd >= pairs * 0.3 && even <= pairs * 0.05) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (even >= pairs * 0.3 && odd <= pairs * 0.05) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  return undefined;
};
