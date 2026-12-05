/**
 * Generates a clean, self-contained SVG portrait avatar data URI for curated
 * characters that do not come from an external image CDN.
 * Keeps the minimalist editorial aesthetic while providing visual distinction.
 */
export function buildCuratedAvatar(
  name: string,
  franchise: string,
  accentHex: string,
  bgHex: string
): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400" width="320" height="400">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgHex}" />
      <stop offset="100%" stop-color="${accentHex}" stop-opacity="0.26" />
    </linearGradient>
  </defs>
  <rect width="320" height="400" fill="url(#g)" />
  <circle cx="160" cy="148" r="52" fill="${accentHex}" fill-opacity="0.22" stroke="${accentHex}" stroke-opacity="0.45" stroke-width="2" />
  <path d="M84 316 C84 254, 118 224, 160 224 C202 224, 236 254, 236 316" fill="${accentHex}" fill-opacity="0.16" stroke="${accentHex}" stroke-opacity="0.4" stroke-width="2" />
  <text x="160" y="162" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="38" font-weight="700" fill="${accentHex}">${escapeXml(initials)}</text>
  <text x="160" y="362" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" letter-spacing="1.5" fill="#52525B">${escapeXml(franchise.toUpperCase())}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
