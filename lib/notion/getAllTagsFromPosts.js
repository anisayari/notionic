exports.getAllTagsFromPosts = function getAllTagsFromPosts(posts) {
  const counts = new Map()
  for (const post of posts || []) {
    if (!Array.isArray(post?.tags)) continue
    for (const tag of new Set(post.tags)) {
      if (typeof tag !== 'string' || !tag.trim()) continue
      counts.set(tag, (counts.get(tag) || 0) + 1)
    }
  }
  return Object.fromEntries(counts)
}
