const ORIGIN = 'https://www.craft.do'

// Only these public Craft resources belong to the notes integration.
function craftUrl(value, kind) {
  if (typeof value !== 'string' || value.length > 2048) return null
  let url
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.origin !== ORIGIN || url.username || url.password || url.hash) return null
  const allowed = {
    js: /^\/share\/static\/js\/[\w.-]+\.js$/,
    page: /^\/s\/[\w-]+(?:\/[\w-]+)*\/?$/,
    api: /^\/api\/share\/[\w.-]+(?:\/[\w.-]+)*\/?$/
  }
  return allowed[kind].test(url.pathname) ? url : null
}

async function craftData(url, type) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  try {
    const response = await fetch(url.href, {
      redirect: 'error',
      signal: controller.signal
    })
    if (!response.ok) throw new Error('Craft unavailable')
    const mime = response.headers.get('content-type')?.split(';')[0].trim()
    const types = {
      js: ['application/javascript', 'text/javascript'],
      page: ['text/html'],
      api: ['application/json']
    }
    if (!types[type].includes(mime)) throw new Error('Unexpected Craft response')
    return type === 'api' ? await response.json() : await response.text()
  } finally {
    clearTimeout(timer)
  }
}

function readOnly(handler) {
  return async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return res.status(405).send('Method not allowed')
    }
    try {
      return await handler(req, res)
    } catch {
      return res.status(502).send('Craft content unavailable')
    }
  }
}

function escape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function safeLink(value) {
  if (typeof value !== 'string') return ''
  try {
    const url = new URL(value, ORIGIN)
    if (url.protocol !== 'https:' || url.username || url.password) return ''
    if (value.startsWith('/') && url.origin === ORIGIN) return escape(value)
    return escape(url.href)
  } catch {
    return ''
  }
}

module.exports = { ORIGIN, craftUrl, craftData, readOnly, escape, safeLink }
