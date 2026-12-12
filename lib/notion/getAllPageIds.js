import { idToUuid } from 'notion-utils'
export default function getAllPageIds(collectionQuery, viewId) {
  const views = Object.values(collectionQuery || {})[0] || {}
  const selected = viewId ? [views[idToUuid(viewId)]] : Object.values(views)
  const pageIds = new Set()
  for (const view of selected) {
    const ids = view?.collection_group_results?.blockIds ?? view?.blockIds
    if (!Array.isArray(ids)) continue
    ids.forEach((id) => pageIds.add(id))
  }
  return [...pageIds]
}
