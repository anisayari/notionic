const assert = require('node:assert/strict')
const test = require('node:test')
const { publicationTime } = require('../lib/notion/publicationTime')
const filterPublishedPosts = require('../lib/notion/filterPublishedPosts')
const { articleProps } = require('../lib/notion/publication')

const entry = { id: 'public', title: 'Tea', slug: 'tea', type: ['Post'], status: ['Published'] }
const date = { start_date: '2031-04-04', start_time: '14:00', time_zone: 'Europe/Paris' }
const post = { ...entry, date }

test('a scheduled article becomes public at the exact local minute', () => {
  const instant = Date.parse('2031-04-04T12:00:00Z')
  const rows = [post, { ...post, type: ['Newsletter'] }, { ...post, type: ['Hidden'] }]
  for (const [index, option] of ['onlyPost', 'onlyNewsletter', 'onlyHidden'].entries()) {
    const select = time => filterPublishedPosts({ posts: rows, [option]: true, now: new Date(time) })
    assert.deepEqual(select(instant - 1), [])
    assert.deepEqual(select(instant), [rows[index]])
  }
  assert.equal(publicationTime(post), instant)
  assert.equal(publicationTime({ date: { ...date, start_date: '2031-01-04' } }), Date.parse('2031-01-04T13:00Z'))
  assert.equal(publicationTime({ date: { start_date: '2031-04-04T14:00:00+02:00' } }), instant)
})

test('date-only entries use midnight and a missing date falls back to creation time', () => {
  const midnight = Date.parse('2031-04-04T00:00Z')
  assert.equal(publicationTime({ date: { start_date: '2031-04-04' } }), midnight)
  assert.equal(publicationTime({ createdTime: '2031-04-04T00:00Z' }), midnight)
  assert.equal(publicationTime({ date: { start_date: '2031-04-04T00:00:00.123' } }), midnight + 123)
  assert.equal(publicationTime({ date: { start_date: '2031-04-04', time_zone: 'Asia/Tokyo' } }), midnight - 9 * 3600000)
})

test('invalid calendars, malformed time zones and skipped clock changes stay unpublished', () => {
  for (const invalid of [
    { ...date, start_date: '2031-02-29' }, { ...date, start_time: '24:01' },
    { ...date, time_zone: 'invalid/zone' }, { ...date, start_date: '2025-03-30', start_time: '02:30' },
    { start_time: '15:00' }, { start_date: 'bad' }
  ]) {
    assert.ok(Number.isNaN(publicationTime({ date: invalid })))
    assert.deepEqual(filterPublishedPosts({
      posts: [{ ...post, date: invalid, createdTime: '2000-01-01' }],
      now: new Date('2100-01-01T00:00Z')
    }), [])
  }
})

test('missing, disabled and restricted articles return revalidatable 404 responses', async () => {
  const missing = { notFound: true, revalidate: 60 }
  assert.deepEqual(await articleProps('tea', [], assert.fail), missing)
  for (const root of [undefined, { alive: false }, { id: 'other' }]) {
    const blocks = { block: { public: { value: root } } }
    assert.deepEqual(await articleProps('tea', [post], async () => blocks), missing)
  }
  for (const status of [401, 403, 404]) {
    const denied = async () => { throw Object.assign(new Error('private'), { response: { status } }) }
    assert.deepEqual(await articleProps('tea', [post], denied), missing)
  }
})

test('an upstream outage aborts regeneration and a later request can rebuild the page', async () => {
  const blockMap = { block: { public: { value: { id: 'public' } } } }
  let reads = 0
  const getBlocks = async id => {
    assert.equal(id, post.id)
    reads++
    if (reads === 1) throw new Error('private credentials')
    return blockMap
  }
  await assert.rejects(articleProps('tea', [post], getBlocks), error => {
    assert.doesNotMatch(error.message, /credentials/)
    return true
  })
  assert.deepEqual(await articleProps('tea', [post], getBlocks), {
    props: { post, blockMap }, revalidate: 1
  })
  assert.equal(reads, 2)
})
