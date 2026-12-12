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
    const block = blocks[current]?.value
    if (blocks[current]?.role === 'none' || block?.alive === false ||
      (block?.id && block.id !== current)) return null
    if (published.has(current)) return published.get(current)
    seen.add(current)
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

// A Notion article's root block also carries every database column. Keep
// its title for rendering, but do not serialize editorial metadata twice.
function pageContent(map, id) {
  const block = map.block[id]
  const page = block?.value
  if (!page?.properties) return map
  const properties = page.properties.title ? { title: page.properties.title } : {}
  const record = { ...block, value: { ...page, properties } }
  return { ...map, block: { ...map.block, [id]: record } }
}

// Treat withdrawals as missing. Let ISR retry temporary upstream failures
// without replacing a good article, subpage or hero with empty props.
async function publicationBlocks(id, getBlocks, previews = true) {
  let map
  try {
    map = await getBlocks(id, previews)
  } catch (error) {
    const status = error?.status ?? error?.response?.status
    if ([401, 403, 404].includes(status)) return null
    throw new Error('Article content is temporarily unavailable')
  }
  const record = map?.block?.[id]
  const root = record?.value
  if (record?.role === 'none' || !root || root.alive === false || (root.id && root.id !== id)) return null
  return pageContent(map, id)
}

async function articleProps(slug, posts, getBlocks) {
  const post = posts.find((entry) => entry.slug === slug)
  const blockMap = post && await publicationBlocks(post.id, getBlocks)
  if (!blockMap) return { notFound: true, revalidate: 60 }
  return { props: { post, blockMap }, revalidate: 1 }
}

async function subpageProps(id, posts, getBlocks, spaces) {
  const map = await publicationBlocks(id, getBlocks, false)
  const post = publishedParent(id, map, posts, spaces)
  if (!post) return { notFound: true, revalidate: 60 }
  return { props: { post, blockMap: pageContent(map, post.id) }, revalidate: 1 }
}

module.exports = { validPageId, publishedParent, postPage, articleProps, subpageProps, publicationBlocks }
