/**
 * The formatted description of an own car. The panel's editor produces HTML; this file decides what of it is kept.
 * Only these tags survive, always WITHOUT attributes: p, br, strong, em, u, h3, ul, ol, li. Everything else (links,
 * images, styles, scripts, event handlers) is removed, so the result can be printed with v-html.
 * The same function runs when a car is saved and again when it is shown (old rows hold plain text).
 */
const ALLOWED = new Set(['p', 'br', 'strong', 'em', 'u', 'h3', 'ul', 'ol', 'li'])
const ALIAS: Record<string, string> = { b: 'strong', i: 'em', h1: 'h3', h2: 'h3', h4: 'h3', h5: 'h3', h6: 'h3', div: 'p' }
/** Elements whose content is not text for a reader: dropped together with what they hold. */
const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|svg|math|template|noscript|textarea|title)\b[\s\S]*?<\/\1\s*>/gi
const TAG = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g
const HAS_FORMAT = /<\/?(?:p|br|strong|b|em|i|u|h[1-6]|ul|ol|li|div)\b[^>]*>/i
export const RICH_MAX_TEXT = 3000

/** Text between tags: entities stay, a bare "&", "<" or ">" becomes an entity. */
function escapeText(text: string): string {
  return text.replace(/&(?!(?:#\d{1,7}|#x[0-9a-f]{1,6}|[a-z][a-z0-9]{1,30});)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Keeps the allowed tags (without attributes) and the text; removes the rest. */
export function sanitizeRich(input: string): string {
  const src = input.replace(/<!--[\s\S]*?-->/g, '').replace(DROP_WITH_CONTENT, '')
  let out = ''
  let last = 0
  for (const m of src.matchAll(TAG)) {
    out += escapeText(src.slice(last, m.index))
    last = m.index + m[0].length
    const name = m[1]!.toLowerCase()
    const tag = ALIAS[name] ?? name
    if (!ALLOWED.has(tag)) continue
    const closing = m[0][1] === '/'
    if (tag === 'br') { if (!closing) out += '<br>' } else out += closing ? `</${tag}>` : `<${tag}>`
  }
  return out + escapeText(src.slice(last))
}

/** What a reader sees of the description, as plain text (for the length limit and the "is it empty?" check). */
export function richText(html: string): string {
  return html
    .replace(/<br>|<\/(?:p|li|h3)>/g, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;|&#xa0;/gi, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[\u00a0\u200b-\u200d\u2060\ufeff]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/**
 * Any stored or typed description → safe HTML. Plain text (older cars, a copied listing) becomes paragraphs with its
 * line breaks kept. A description with nothing to read (only spaces, `<p>&nbsp;</p>`…) becomes ''.
 */
export function toRich(value: unknown): string {
  if (typeof value !== 'string') return ''
  const src = value.replace(/\r\n?/g, '\n').trim()
  if (!src) return ''
  const html = HAS_FORMAT.test(src)
    ? sanitizeRich(src).replace(/\n+/g, ' ').replace(/^(?:\s|<p>\s*<\/p>|<br>)+|(?:\s|<p>\s*<\/p>|<br>)+$/g, '')
    : src.split(/\n{2,}/).map((block) => `<p>${escapeText(block.trim()).replace(/\n/g, '<br>')}</p>`).join('')
  return richText(html) ? html : ''
}
