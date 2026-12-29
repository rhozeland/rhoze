// Gmail raw messages must be UTF-8. Latin-1 btoa throws on curly quotes and emoji.

export function stripHeader(value: string) {
  return String(value || "").replace(/[\r\n]+/g, " ").trim();
}

export function utf8Base64Url(raw: string) {
  const bytes = new TextEncoder().encode(raw);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
