const assert = require('node:assert/strict')
const test = require('node:test')
const databaseRows = require('../lib/notion/database')
const filterPublishedPosts = require('../lib/notion/filterPublishedPosts')
const { articleProps, subpageProps, publicationBlocks } = require('../lib/notion/publication')

const codecs = {
  getTextContent: value => value.map(chunk => chunk[0]).join(''),
  getDateValue: value => value[0][1]?.[0]?.[1],
  defaultCover: '/cover.png'
}

function record(id, collection, status = 'Published') {
  return {
    value: {
      id, parent_table: 'collection', parent_id: collection, created_time: 1000,
      properties: {
        title: [['Café '], [id]], slug: [[id]], type: [['Post']], status: [[status]],
        id: [['draft']], notes: [['Private editorial note']], editor: [['user']]
      }
    }
  }
}

function snapshot(statusType = 'select') {
  const schema = {
    title: { name: 'title', type: 'title' },
    slug: { name: 'slug', type: 'text' },
    status: { name: 'status', type: statusType },
    type: { name: 'type', type: 'select' },
    date: { name: 'date', type: 'date' },
    id: { name: 'id', type: 'text' },
    notes: { name: 'notes', type: 'text' },
    editor: { name: 'editor', type: 'person' }
  }
  return {
    block: {
      root: { value: { type: 'collection_view_page', collection_id: 'blog' } },
      other: record('other', 'linked'),
      post: record('post', 'blog'),
      draft: record('draft', 'blog', 'Draft')
    },
    collection: { linked: { value: { schema } }, blog: { value: { schema } } },
    collection_query: {
      linked: { view: { blockIds: ['other'] } },
      blog: {
        one: { collection_group_results: { blockIds: ['post', 'draft'] } },
        two: { blockIds: ['post', 'other'] }
      }
    }
  }
}

function published(data) {
  const posts = databaseRows(data, 'root', codecs)
  return filterPublishedPosts({ posts, now: new Date('2025-01-01Z') })
}

test('published identity, visibility and notes survive changing a select to a status field', async () => {
  for (const type of ['select', 'status']) {
    const data = snapshot(type)
    const posts = published(data)
    assert.deepEqual(posts.map(post => post.id), ['post'])
    assert.equal(posts[0].title, 'Café post')
    const map = { block: { post: data.block.post, text: { value: { properties: { title: [['Body']] } } } } }
    const result = await articleProps('post', posts, async id => {
      assert.equal(id, 'post')
      return map
    })
    const json = JSON.stringify(result.props)
    assert.doesNotMatch(json, /draft|editor|Private/)
    assert.match(json, /Body/)
    assert.deepEqual(result.props.blockMap.block.post.value.properties.title, [['Café '], ['post']])
    assert.equal(map.block.post.value.properties.notes[0][0], 'Private editorial note')
  }
})

test('old single-database snapshots, explicit pointers and incomplete updates remain distinct', () => {
  const data = snapshot()
  delete data.block.root.value.collection_id
  assert.throws(() => published(data), /temporarily unavailable/)
  data.block.root.value.format = { collection_pointer: { id: 'blog' } }
  assert.equal(published(data).length, 1)
  delete data.block.root.value.format
  delete data.collection.linked
  assert.equal(published(data).length, 1)
  delete data.collection_query.blog
  assert.throws(() => published(data), /temporarily unavailable/)
  data.collection_query.blog = { one: { blockIds: [] } }
  assert.deepEqual(published(data), [])
  data.collection_query.blog.one.blockIds.push('missing')
  assert.throws(() => published(data), /temporarily unavailable/)
  data.block.missing = { role: 'none' }
  assert.deepEqual(published(data), [])
})

test('invalid schedules and compound hidden or draft states do not become public', () => {
  const data = snapshot()
  const properties = data.block.post.value.properties
  const date = { type: 'date', start_date: '2021-10-12' }
  properties.date = [['‣', [['d', date]]]]
  assert.deepEqual(published(data)[0].date, { start_date: '2021-10-12' })
  assert.equal(date.type, 'date')
  properties.date = [['broken']]
  assert.deepEqual(published(data), [])
  delete properties.date
  properties.type = [['Post, Hidden']]
  assert.deepEqual(published(data), [])
  properties.type = [['Post']]
  properties.status = [['Published,Draft']]
  assert.deepEqual(published(data), [])
})

test('withdrawn database entries and permission changes do not become cached content', () => {
  for (const target of ['post', 'root', 'blog']) {
    const data = snapshot()
    const record = data.block[target] || data.collection[target]
    record.role = 'none'
    assert.deepEqual(published(data), [])
    delete record.role
    record.value.alive = false
    assert.deepEqual(published(data), [])
  }
})

test('subpages keep article identity through outages and omit private database fields', async () => {
  const data = snapshot()
  const posts = published(data)
  const map = { block: {
    child: { value: { id: 'child', parent_table: 'block', parent_id: 'post', space_id: 'space' } },
    post: data.block.post
  } }
  const load = async (id, previews) => {
    assert.equal(id, 'child')
    assert.equal(previews, false)
    return map
  }
  const outage = async () => { throw Object.assign(new Error('private'), { status: 503 }) }
  await assert.rejects(subpageProps('child', posts, outage, 'space'), /temporarily unavailable/)
  const result = await subpageProps('child', posts, load, 'space')
  assert.equal(result.props.post.id, 'post')
  assert.doesNotMatch(JSON.stringify(result.props), /Private|draft/)
  map.block.post.role = 'none'
  assert.equal((await subpageProps('child', posts, load, 'space')).notFound, true)
  assert.equal(await publicationBlocks('post', async () => map), null)
  const denied = async () => { throw Object.assign(new Error(), { status: 403 }) }
  assert.equal((await subpageProps('child', posts, denied, 'space')).notFound, true)
})
