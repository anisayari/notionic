import Container from '@/components/Container'
import BlogPost from '@/components/BlogPost'
import Pagination from '@/components/Pagination'
import { getAllPosts } from '@/lib/notion'
import BLOG from '@/blog.config'
import { postPage } from '@/lib/notion/publication'

const Page = ({ postsToShow, page, showNext }) => {
  return (
    <Container>
      {postsToShow &&
        postsToShow.map((post) => <BlogPost key={post.id} post={post} />)}
      <Pagination page={page} showNext={showNext} />
    </Container>
  )
}

export async function getStaticProps(context) {
  const posts = await getAllPosts({ onlyPost: true })
  const props = postPage(posts, context.params.page, BLOG.postsPerPage)
  if (!props) return { notFound: true, revalidate: 60 }
  return { props, revalidate: 1 }
}

export async function getStaticPaths() {
  const posts = await getAllPosts({ onlyPost: true })
  const totalPosts = posts.length
  const totalPages = Math.ceil(totalPosts / BLOG.postsPerPage)
  return {
    // remove first page, we 're not gonna handle that.
    paths: Array.from({ length: totalPages - 1 }, (_, i) => ({
      params: { page: '' + (i + 2) }
    })),
    fallback: 'blocking'
  }
}

export default Page
