import BLOG from '@/blog.config'
import { NotionAPI } from 'notion-client'
import { idToUuid, getTextContent, getDateValue } from 'notion-utils'
import { defaultMapImageUrl } from 'react-notion-x'
import databaseRows from './database'
import filterPublishedPosts from './filterPublishedPosts'
import { publicationTime } from './publicationTime'

async function readDatabase() {
  const api = new NotionAPI({ authToken: BLOG.notionAccessToken || null })
  let snapshot
  try {
    snapshot = await api.getPage(BLOG.notionPageId)
  } catch (error) {
    const status = error?.status ?? error?.response?.status
    if ([401, 403, 404].includes(status)) return []
    throw new Error('Article database is temporarily unavailable')
  }
  return databaseRows(snapshot, idToUuid(BLOG.notionPageId), {
    getTextContent,
    getDateValue,
    defaultMapImageUrl,
    defaultCover: BLOG.defaultCover
  })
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
