/**
 * GET /api/models?marka=Kia → { models: string[] }
 * The model names the site has seen for a make (server/utils/market.ts). No Encar call.
 */
export default defineEventHandler(async (event) => {
  const make = getQuery(event).marka
  if (typeof make !== 'string' || !MAKES.includes(make as (typeof MAKES)[number])) return { models: [] as string[] }
  setResponseHeader(event, 'cache-control', 'public, max-age=300')
  return { models: await modelsOf(make) }
})
