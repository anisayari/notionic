const assert = require('node:assert/strict')
const test = require('node:test')
const { parseCraftTables } = require('../lib/getBlocksMaps')
const { craftUrl, safeLink } = require('../lib/craft')
const { validPageId, publishedParent, postPage } = require('../lib/notion/publication')
const filterPublishedPosts = require('../lib/notion/filterPublishedPosts')
const { getAllTagsFromPosts } = require('../lib/notion/getAllTagsFromPosts')
const api = require('../pages/api/apirewrite')
const html = require('../pages/api/htmlrewrite')
const js = require('../pages/api/jsrewrite')
const contact = require('../pages/api/sendtotg')
const config = require('../blog.config')

function response() {
  return {
    code: 200,
    headers: {},
    setHeader(key, value) { this.headers[key] = value },
    status(code) { this.code = code; return this },
    send(value) { this.data = value },
    json(value) { this.data = value }
  }
}

function tables() {
  const blocks = []
  function table(rows) {
    const cells = []
    for (const [rowId, row] of rows.entries()) {
      for (const [columnId, content] of row.entries()) {
        const id = 'cell' + blocks.length
        blocks.push({ id, content })
        cells.push({ blockId: id, rowId, columnId })
      }
    }
    blocks.push({ type: 'table', pluginData: JSON.stringify({ cells: cells.reverse() }) })
  }
  table([
    ['Title', 'Craft Share URL', 'Slug'],
    ['A "quoted" title\nwith two lines', 'https://www.craft.do/s/abc', 'hello'],
    ['Incomplete', '', 'missing']
  ])
  table([
    ['Setting Name', 'Value'],
    ['Site Name', 'Tea & <Coffee>'],
    ['First Social Link', 'javascript:example'],
    ['Footer Text', '$& is literal']
  ])
  return { blocks }
}

test('Craft tables preserve quotes, newlines and ignore header and incomplete rows', () => {
  const result = parseCraftTables(tables())
  assert.deepEqual(result.pagesJson, [{
    title: 'A "quoted" title\nwith two lines', url: 'https://www.craft.do/s/abc', slug: 'hello'
  }])
  assert.equal(result.siteConfigObj['Site Name'], 'Tea & <Coffee>')
  assert.throws(() => parseCraftTables({ blocks: [] }), /Missing/)
})

test('rewrite requests are limited to expected public Craft resources', async (t) => {
  const fetch = t.mock.method(global, 'fetch', () => { throw new Error('unexpected network') })
  const script = 'https://www.craft.do/share/static/js/app.chunk.js'
  assert.equal(craftUrl(script, 'js').href, script)
  assert.equal(craftUrl(script, 'page'), null)
  assert.equal(safeLink('javascript:example'), '')
  assert.equal(safeLink('/icon.png'), '/icon.png')
  assert.equal(safeLink('https://example.test/?a=1&b=2'), 'https://example.test/?a=1&amp;b=2')
  for (const url of [undefined, [script], 'https://example.test/app.js', 'http://www.craft.do/share/static/js/x.js']) {
    const res = response()
    await js({ method: 'GET', query: { url } }, res)
    assert.equal(res.code, 400)
  }
  const res = response()
  await api({ method: 'GET', query: { url: 'private' } }, res)
  assert.equal(res.code, 400)
  await html({ method: 'POST' }, res)
  assert.equal(res.code, 405)
  assert.equal(res.headers.Allow, 'GET')
  assert.equal(fetch.mock.callCount(), 0)
})

test('note rendering escapes untrusted table content and preserves literal replacements', async (t) => {
  t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal)
    if (url.includes('/api/share/')) return Response.json(tables())
    assert.equal(url, 'https://www.craft.do/s/abc')
    return new Response('<head></head><body></body></html>', { headers: { 'content-type': 'text/html' } })
  })
  const res = response()
  await html({ method: 'GET', query: { pathname: 'hello/b/next' } }, res)
  assert.equal(res.code, 200)
  assert.match(res.data, /Tea &amp; &lt;Coffee&gt;/)
  assert.doesNotMatch(res.data, /javascript:/)
  assert.match(res.data, /\$&amp; is literal/)
  await html({ method: 'GET', query: { pathname: 'unknown' } }, res)
  assert.equal(res.code, 404)
})

test('Craft failures and non-JSON responses return a controlled gateway error', async (t) => {
  t.mock.method(global, 'fetch', async () => new Response('private upstream text'))
  const res = response()
  await api({ method: 'GET', query: { url: 'share/abc' } }, res)
  assert.equal(res.code, 502)
  assert.doesNotMatch(res.data, /private upstream/)
})

test('subpages require a published ancestor and a matching workspace', () => {
  const posts = [{ id: 'public' }]
  const map = { block: {
    child: { value: { parent_table: 'block', parent_id: 'section', space_id: 'room-1' } },
    section: { value: { parent_table: 'block', parent_id: 'public', space_id: 'room1' } }
  } }
  assert.equal(validPageId('a'.repeat(32)), true)
  assert.equal(validPageId('bad'), false)
  assert.equal(publishedParent('child', map, posts, 'room1,room2'), posts[0])
  assert.equal(publishedParent('child', map, posts, 'room12'), null)
  assert.equal(publishedParent('child', map, [], 'room1'), null)
  map.block.section.value.alive = false
  assert.equal(publishedParent('child', map, posts, 'room1'), null)
  map.block.section.value.alive = true
  map.block.section.value.parent_id = 'child'
  assert.equal(publishedParent('child', map, posts), null)
  map.block.section.value.parent_id = 'public'
  map.block.section.value.space_id = 'outside'
  assert.equal(publishedParent('child', map, posts, 'room1'), null)
})

test('publishing cutoff refreshes without restarting and remains consistent across pages', () => {
  const post = { title: 'Tea', slug: 'tea', type: ['Post'], date: { start_date: '2030-07-11T09:00:00Z' }, status: ['Published'] }
  const posts = [post, { ...post, type: ['Newsletter'] }, { ...post, status: ['Draft'] }, { ...post, type: ['Hidden'] }]
  const onlyPost = true
  assert.deepEqual(filterPublishedPosts({ posts, onlyPost, now: new Date('2030-07-10T09:00:00Z') }), [])
  assert.deepEqual(filterPublishedPosts({ posts, onlyPost, now: new Date('2030-07-11T09:00:00Z') }), [post])
  assert.deepEqual(postPage([1, 2, 3], '2', 2), { page: 2, postsToShow: [3], showNext: false })
  for (const page of ['0', '1', '02', '2.5', '3', 'NaN']) assert.equal(postPage([1, 2, 3], page, 2), null)
})

test('tag counts count each post once and handle inherited property names', () => {
  const tags = getAllTagsFromPosts([{ tags: ['tea', 'tea', 'constructor', '__proto__'] }, { tags: ['tea'] }, null])
  assert.equal(tags.tea, 2)
  assert.equal(tags.constructor, 1)
  assert.equal(tags.__proto__, 1)
  assert.deepEqual(Object.keys(tags), ['tea', 'constructor', '__proto__'])
})

test('contact endpoint validates inputs and serializes Telegram plain text without live requests', async (t) => {
  const { telegramToken, telegramChatId } = config
  t.after(() => Object.assign(config, { telegramToken, telegramChatId }))
  config.telegramToken = ''
  config.telegramChatId = ''
  const req = {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: { name: ' Guest ', mail: 'guest@example.org', message: 'Hello\nWorld' }
  }
  const res = response()
  const upstream = t.mock.method(global, 'fetch', async () => Response.json({ ok: true }))
  await contact(req, res)
  assert.equal(res.code, 503)
  config.telegramToken = 'test'
  config.telegramChatId = 'room'
  for (const name of ['', 'a\nb', {}, 'x'.repeat(101)]) {
    await contact({ ...req, body: { ...req.body, name } }, res)
    assert.equal(res.code, 400)
  }
  assert.equal(upstream.mock.callCount(), 0)
  await contact(req, res)
  assert.equal(res.code, 200)
  const options = upstream.mock.calls[0].arguments[1]
  assert.equal(options.redirect, 'error')
  assert.equal(JSON.parse(options.body).text, 'Name: Guest\nContact: guest@example.org\n\nHello\nWorld')
  upstream.mock.mockImplementation(async () => { throw new Error('private details') })
  await contact(req, res)
  assert.equal(res.code, 502)
  assert.deepEqual(res.data, { status: 'Delivery failed' })
})

test('preview images are size bounded and restricted to configured image hosts', async (t) => {
  const { imageBytes } = require('../lib/notion/imageSource')
  const fetch = t.mock.method(global, 'fetch', async () => new Response('png', {
    headers: { 'content-type': 'image/png' }
  }))
  const url = 'https://images.unsplash.com/example.png'
  assert.equal(await imageBytes('https://example.test/other.png'), null)
  assert.equal(await imageBytes(url + '.SVG'), null)
  assert.equal(fetch.mock.callCount(), 0)
  assert.equal((await imageBytes(url)).toString(), 'png')
  assert.equal(fetch.mock.calls[0].arguments[1].redirect, 'error')
  fetch.mock.mockImplementation(async () => new Response('not an image'))
  assert.equal(await imageBytes(url), null)
  fetch.mock.mockImplementation(async () => new Response(new Uint8Array(5242881), {
    headers: { 'content-type': 'image/jpeg' }
  }))
  assert.equal(await imageBytes(url), null)
})
