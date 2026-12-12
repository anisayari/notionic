import Container from '@/components/Container'
import BlogPost from '@/components/BlogPost'
import Hero from '@/components/Hero/Home'
import Pagination from '@/components/Pagination'
import { getIndexPosts, getPostBlocks } from '@/lib/notion'
import BLOG from '@/blog.config'
import { publicationBlocks } from '@/lib/notion/publication'

export async function getStaticProps() {
  const { posts, hero } = await getIndexPosts({ onlyPost: true }, 'index')
  const blockMap = hero ? await publicationBlocks(hero.id, getPostBlocks) : null

  const postsToShow = posts.slice(0, BLOG.postsPerPage)
  const totalPosts = posts.length
  const showNext = totalPosts > BLOG.postsPerPage
  return {
    props: {
      page: 1, // current page is 1
      postsToShow,
      showNext,
      blockMap
    },
    revalidate: 1
  }
}

const blog = ({ postsToShow, page, showNext, blockMap }) => {
  return (
    <Container title={BLOG.title} description={BLOG.description}>
      {blockMap && <Hero blockMap={blockMap} />}
      {postsToShow.map((post) => (
        <BlogPost key={post.id} post={post} />
      ))}
      {showNext && <Pagination page={page} showNext={showNext} />}
    </Container>
  )
}

export default blog
