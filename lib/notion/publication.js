const pageId = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i

function validPageId(id) {
  return typeof id === 'string' && pageId.test(id)
}

function compact(id) {
  return id.replace(/-/g, '').toLowerCase()
}

// Never serialize a private record map until the requested page is linked to
// a published article. Check the workspace on all referenced blocks as well.
function publishedParent(id, recordMap, posts, spaces) {
  const blocks = recordMap?.block
  if (!blocks?.[id]?.value || !Array.isArray(posts)) return null
  const allowed = new Set((spaces || '').split(/[,\s]+/).filter(Boolean).map(compact))
  if (allowed.size) {
    if (!blocks[id].value.space_id) return null
    for (const block of Object.values(blocks)) {
      const space = block?.value?.space_id
      if (space && !allowed.has(compact(space))) return null
    }
  }

  const published = new Map(posts.map((post) => [post.id, post]))
  const seen = new Set()
  let current = id
  while (current && !seen.has(current)) {
    if (published.has(current)) return published.get(current)
    seen.add(current)
    const block = blocks[current]?.value
    if (block?.parent_table !== 'block') return null
    current = block.parent_id
  }
  return null
}

function postPage(posts, value, perPage) {
  const page = Number(value)
  if (!Number.isSafeInteger(page) || page < 2 || String(page) !== value) return null
  const start = (page - 1) * perPage
  if (start >= posts.length) return null
  return { page, postsToShow: posts.slice(start, start + perPage), showNext: start + perPage < posts.length }
}

module.exports = { validPageId, publishedParent, postPage }
