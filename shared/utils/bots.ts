/**
 * Crawlers, link previews and scripts, recognised by their user agent. They open every link they find,
 * so new Encar calls made for them are limited per day (server/utils/encar.ts).
 *
 * Names are listed one by one: a plain /bot/ also matched real phones ("CUBOT NOTE 50" in the user agent
 * of Instagram's in-app browser). Headless Chrome is not listed: the e2e tests use it.
 */
const BOT_UA = new RegExp(
  [
    // search engines and their tools
    'googlebot', 'googleother', 'google-inspectiontool', 'adsbot', 'mediapartners', 'storebot', 'bingbot', 'bingpreview',
    'yandex', 'baiduspider', 'duckduckbot', 'slurp', 'applebot', 'petalbot', 'sogou', 'seznambot', 'ia_archiver',
    // SEO and AI crawlers
    'ahrefs', 'semrush', 'mj12bot', 'dotbot', 'rogerbot', 'dataforseo', 'bytespider', 'gptbot', 'chatgpt-user', 'oai-searchbot',
    'claudebot', 'claude-web', 'anthropic', 'perplexity', 'ccbot', 'amazonbot', 'meta-externalagent', 'cohere-ai',
    // link previews
    'facebookexternalhit', 'facebot', 'twitterbot', 'linkedinbot', 'slackbot', 'discordbot', 'telegrambot', 'whatsapp', 'viber',
    'skypeuripreview', 'pinterest',
    // generic words and HTTP libraries
    'crawl', 'spider', 'scrap', 'lighthouse', 'pagespeed', 'uptime', 'monitor', 'python', 'curl', 'wget', 'axios', 'node-fetch',
    'undici', 'okhttp', 'go-http', 'java/', 'guzzle', 'libwww', 'http-?client', 'postman', 'insomnia',
    // "…bot" as a word of its own: "MyBot/1.0", "bot;", but not "CUBOT NOTE"
    '(?:^|[^a-z])bot(?:[/;) ]|$)', '[a-z]bot/',
  ].join('|'),
  'i',
)

/** True for a missing user agent and for every crawler, preview fetcher or script above. Plain "node" counts too. */
export function isBotUa(ua: string | null | undefined): boolean {
  const s = (ua ?? '').trim()
  return s === '' || s.toLowerCase() === 'node' || BOT_UA.test(s)
}
