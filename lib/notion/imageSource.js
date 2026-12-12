const domains = [
  'api.craft.do',
  'www.notion.so',
  'images.unsplash.com',
  's3.us-west-2.amazonaws.com'
]
const maxBytes = 5 * 1024 * 1024

function imageSource(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
    if (!domains.includes(url.hostname) || /\.svgz?$/i.test(url.pathname)) return null
    return url.href
  } catch {
    return null
  }
}

async function imageBytes(value) {
  const url = imageSource(value)
  if (!url) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: 'error' })
    const type = response.headers.get('content-type')?.split(';')[0]
    if (!response.ok || !/^image\/(?:png|jpeg|webp|gif|avif)$/i.test(type)) return null
    if (Number(response.headers.get('content-length')) > maxBytes) return null
    let size = 0
    const chunks = []
    for await (const chunk of response.body) {
      size += chunk.length
      if (size > maxBytes) return null
      chunks.push(chunk)
    }
    return size ? Buffer.concat(chunks, size) : null
  } finally {
    controller.abort()
    clearTimeout(timer)
  }
}

module.exports = { domains, imageBytes }
