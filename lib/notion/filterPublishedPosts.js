const { publicationTime } = require('./publicationTime')

module.exports = function filterPublishedPosts({
  posts,
  onlyNewsletter,
  onlyPost,
  onlyHidden,
  now = new Date()
}) {
  if (!Array.isArray(posts)) return []
  return posts.filter((post) => {
    if (!post?.title || !post.slug || post.status?.length !== 1 || post.status[0] !== 'Published') return false
    const type = post.type?.[0]
    if (onlyNewsletter && type !== 'Newsletter') return false
    if (onlyPost && type !== 'Post') return false
    if (onlyHidden ? type !== 'Hidden' : post.type?.includes('Hidden')) return false
    return publicationTime(post) <= now.getTime()
  })
}
