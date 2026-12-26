/**
 * GET /api/models?marka=Kia → { models: string[] }
 * Starter and learned models for a make (server/utils/market.ts). No Encar call.
 */
export default defineEventHandler(async (event) => {
  const makes = selections(parseFilters(getQuery(event) as QueryLike).make)
  setResponseHeader(event, 'cache-control', 'public, max-age=600')
  const lists = await Promise.all(makes.map(make => modelsOf(make)))
  return { models: [...new Set(lists.flat())] }
})
