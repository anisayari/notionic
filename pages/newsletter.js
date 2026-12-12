import Container from '@/components/Container'
import BlogPost from '@/components/BlogPost'
import NewsletterHero from '@/components/Hero/Newsletter'
import { getIndexPosts, getPostBlocks } from '@/lib/notion'
import BLOG from '@/blog.config'
import { publicationBlocks } from '@/lib/notion/publication'

export async function getStaticProps() {
  const { posts, hero } = await getIndexPosts({ onlyNewsletter: true }, 'newsletter')
  const blockMap = hero ? await publicationBlocks(hero.id, getPostBlocks) : null

  return {
    props: {
      posts,
      blockMap
    },
    revalidate: 1
  }
}

const newsletter = ({ posts, blockMap }) => {
  return (
    <Container title={BLOG.newsletter} description={BLOG.description}>
      {blockMap && <NewsletterHero blockMap={blockMap} />}
      {posts.map((post) => (
        <BlogPost key={post.id} post={post} />
      ))}
    </Container>
  )
}

export default newsletter
