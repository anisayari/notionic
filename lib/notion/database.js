const getPageProperties = require('./getPageProperties')

function unavailable() {
  // Abort incremental regeneration rather than caching a broken empty index.
  throw new Error('Article database is temporarily unavailable')
}

function pageIds(views) {
  const ids = new Set()
  let found = false
  for (const view of Object.values(views || {})) {
    const rows = view?.collection_group_results?.blockIds ?? view?.blockIds
    if (!Array.isArray(rows)) continue
    found = true
    for (const id of rows) ids.add(id)
  }
  if (!found) unavailable()
  return ids
}

module.exports = function databaseRows(snapshot, rootId, codecs) {
  const blocks = snapshot?.block
  const root = blocks?.[rootId]?.value
  if (blocks?.[rootId]?.role === 'none' || !root || root.alive === false || (root.id && root.id !== rootId)) return []
  if (!['collection_view_page', 'collection_view'].includes(root.type)) return []

  // Linked databases may precede the blog in either map. Older snapshots
  // sometimes omit the pointer, in which case only a single match is safe.
  const collections = snapshot.collection || {}
  let id = root.collection_id || root.format?.collection_pointer?.id
  if (!id) {
    const candidates = Object.keys(collections)
    if (candidates.length !== 1) unavailable()
    id = candidates[0]
  }
  const collection = collections[id]
  if (collection?.role === 'none' || collection?.value?.alive === false) return []
  const schema = collection?.value?.schema
  if (!schema || (collection.value.id && collection.value.id !== id)) unavailable()

  const rows = []
  for (const pageId of pageIds(snapshot.collection_query?.[id])) {
    const record = blocks[pageId]
    const page = record?.value
    if (record?.role === 'none' || page?.alive === false) continue
    if (!page || (page.id && page.id !== pageId)) unavailable()
    if (page.parent_table === 'collection' && page.parent_id !== id) continue
    const properties = getPageProperties(page, schema, codecs)
    if (properties) {
      rows.push({
        ...properties,
        id: pageId,
        createdTime: new Date(page.created_time).toString(),
        fullWidth: page.format?.page_full_width ?? false
      })
    }
  }
  return rows
}
