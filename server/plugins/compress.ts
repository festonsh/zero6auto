import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

/**
 * Compresses HTML pages and JSON answers (brotli, else gzip, as the browser accepts).
 * The Node server sends them uncompressed otherwise: a car page was 97 KB of HTML and took
 * 2.4 s to arrive on a slow phone connection, holding back the photo and the fonts.
 * Static files are compressed at build time instead (nitro.compressPublicAssets).
 * A host or CDN in front of the server sees Content-Encoding and leaves the response as it is.
 */
const MIN_BYTES = 1024
const COMPRESSIBLE = /^(text\/|application\/(json|javascript|xml))/

export default defineNitroPlugin((nitro) => {
  if (import.meta.dev) return
  nitro.hooks.hook('beforeResponse', (event, response) => {
    const body = response.body
    if (getResponseHeader(event, 'content-encoding')) return
    // Nuxt renders error pages through an internal request that copies the browser's headers and
    // then sends the result on: compressing it there as well would compress the page twice.
    if (event.path.startsWith('/__nuxt_error') || getRequestHeader(event, 'x-nuxt-error')) return
    let text: string | Uint8Array
    let type: string
    if (typeof body === 'string') {
      text = body
      type = String(getResponseHeader(event, 'content-type') ?? 'text/html;charset=utf-8')
    } else if (body instanceof Uint8Array) {
      // Rendered pages arrive as bytes; only text formats are worth compressing.
      type = String(getResponseHeader(event, 'content-type') ?? '')
      if (!COMPRESSIBLE.test(type)) return
      text = body
    } else if (body && typeof body === 'object' && (Array.isArray(body) || Object.getPrototypeOf(body) === Object.prototype)) {
      // Plain data only: streams, buffers, Responses and errors are sent as h3 sends them.
      text = JSON.stringify(body)
      type = 'application/json'
    } else {
      return
    }
    if ((typeof text === 'string' ? Buffer.byteLength(text) : text.byteLength) < MIN_BYTES) return

    const accepts = String(getRequestHeader(event, 'accept-encoding') ?? '')
    const br = /\bbr\b/.test(accepts)
    if (!br && !/\bgzip\b/.test(accepts)) return
    response.body = br
      ? brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
      : gzipSync(text, { level: 6 })
    setResponseHeader(event, 'content-type', type)
    setResponseHeader(event, 'content-encoding', br ? 'br' : 'gzip')
    appendResponseHeader(event, 'vary', 'Accept-Encoding')
  })
})
