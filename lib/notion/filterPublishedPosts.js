module.exports = function filterPublishedPosts({
  posts,
  onlyNewsletter,
  onlyPost,
  onlyHidden,
  now = new Date()
}) {
  if (!Array.isArray(posts)) return []
  const tomorrow = new Date(now)
  tomorrow.setHours(24, 0, 0, 0)
  const publishedPosts = posts
    .filter((post) =>
      onlyNewsletter ? post?.type?.[0] === 'Newsletter' : post
    )
    .filter((post) => (onlyPost ? post?.type?.[0] === 'Post' : post))
    .filter((post) =>
      onlyHidden ? post?.type?.[0] === 'Hidden' : post?.type?.[0] !== 'Hidden'
    )
    .filter((post) => {
      const postDate = new Date(post?.date?.start_date || post.createdTime)
      return (
        post.title &&
        post.slug &&
        post?.status?.[0] === 'Published' &&
        postDate < tomorrow
      )
    })
  return publishedPosts
}
