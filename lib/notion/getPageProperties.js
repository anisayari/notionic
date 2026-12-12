// Only the fields consumed by the blog belong in Next.js page props. In
// particular, do not look up people or let a user column replace the page id.
const fields = new Set(['title', 'slug', 'summary', 'status', 'type', 'tags', 'date'])

module.exports = function getPageProperties(page, schema, codecs) {
  const post = { type: [] }
  for (const [key, value] of Object.entries(page.properties || {})) {
    const field = schema[key]
    if (!fields.has(field?.name)) continue
    const name = field.name
    if (name === 'status' && !['select', 'multi_select', 'status'].includes(field.type)) continue
    if (name === 'date') {
      if (!value?.length) continue
      const date = field.type === 'date' && codecs.getDateValue(value)
      // An unreadable schedule must not fall back to an old creation date.
      if (!date) return null
      post.date = { ...date }
      delete post.date.type
    } else {
      const text = codecs.getTextContent(value)
      if (typeof text !== 'string') continue
      if (name === 'type' || name === 'status' || name === 'tags') {
        post[name] = text.split(',').map(s => s.trim()).filter(Boolean)
      } else {
        post[name] = text
      }
    }
  }

  const cover = page.format?.page_cover
  if (typeof cover === 'string' && cover.startsWith('/')) {
    post.page_cover = 'https://www.notion.so' + cover
  } else if (typeof cover === 'string' && cover.startsWith('http')) {
    post.page_cover = codecs.defaultMapImageUrl(cover, page) ?? null
  } else {
    post.page_cover = codecs.defaultCover ?? null
  }
  return post
}
