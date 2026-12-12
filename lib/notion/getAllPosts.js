import BLOG from '@/blog.config'
import { NotionAPI } from 'notion-client'
import { idToUuid } from 'notion-utils'
import getAllPageIds from './getAllPageIds'
import getPageProperties from './getPageProperties'
import filterPublishedPosts from './filterPublishedPosts'
import { publicationTime } from './publicationTime'

async function readDatabase() {
  let id = BLOG.notionPageId
  const authToken = BLOG.notionAccessToken || null
  const api = new NotionAPI({ authToken })
  const response = await api.getPage(id)

  id = idToUuid(id)
  const collection = Object.values(response.collection || {})[0]?.value
  const collectionQuery = response.collection_query
  const block = response.block
  const schema = collection?.schema

  const rawMetadata = block?.[id]?.value

  // Check Type
  if (
    rawMetadata?.type !== 'collection_view_page' &&
    rawMetadata?.type !== 'collection_view'
  ) {
    return []
  } else {
    // Construct Data
    const pageIds = getAllPageIds(collectionQuery)
    const data = []
    for (let i = 0; i < pageIds.length; i++) {
      const id = pageIds[i]
      if (!block[id]?.value || block[id].value.alive === false || !schema) continue
      const properties = await getPageProperties(id, block, schema, authToken)
      if (!properties) continue

      // Add fullwidth, createdtime to properties
      properties.createdTime = new Date(
        block[id].value?.created_time
      ).toString()
      properties.fullWidth = block[id].value?.format?.page_full_width ?? false

      data.push(properties)
    }

    return data
  }
}

function publishedRows(rows, filters, now) {
  const posts = filterPublishedPosts({ ...filters, posts: rows, now }).map((post) => ({
    ...post,
    publishedAt: new Date(publicationTime(post)).toISOString()
  }))
  if (BLOG.sortByDate) posts.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  return posts
}

export async function getAllPosts(filters = {}) {
  const rows = await readDatabase()
  return publishedRows(rows, filters, new Date())
}

// Resolve articles and their optional hero from one snapshot. Do not send
// the other hidden entries or the raw database to the browser.
export async function getIndexPosts(filters, heroSlug) {
  const rows = await readDatabase()
  const now = new Date()
  const posts = publishedRows(rows, filters, now)
  const hero = publishedRows(rows, { onlyHidden: true }, now)
    .find((post) => post.slug === heroSlug)
  return { posts, hero }
}
