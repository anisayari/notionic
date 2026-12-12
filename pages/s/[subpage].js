import BLOG from '@/blog.config'
import Layout from '@/layouts/layout'
import { getAllPosts, getPostBlocks } from '@/lib/notion'

import { idToUuid } from 'notion-utils'
import { validPageId, publishedParent } from '@/lib/notion/publication'
import NotFound from '@/components/NotFound'

const Post = ({ post, blockMap }) => {
  if (!post) {
    return <NotFound statusCode={404} />
  }
  return (
    <Layout blockMap={blockMap} frontMatter={post} fullWidth={post.fullWidth} />
  )
}

export async function getStaticPaths() {
  // Resolve only requested subpages. Avoid crawling a private workspace.
  return { paths: [], fallback: 'blocking' }
}

export async function getStaticProps({ params: { subpage } }) {
  const missing = { notFound: true, revalidate: 60 }
  if (!validPageId(subpage)) return missing
  const id = idToUuid(subpage)
  const posts = await getAllPosts({ onlyNewsletter: false })
  let blockMap
  try {
    blockMap = await getPostBlocks(id, false)
  } catch {
    return missing
  }
  const post = publishedParent(id, blockMap, posts, BLOG.notionSpacesId)
  if (!post) return missing
  return { props: { post, blockMap }, revalidate: 1 }
}

export default Post
