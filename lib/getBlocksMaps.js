const BLOG = require('../blog.config')
const { craftData, craftUrl, ORIGIN } = require('./craft')

// Craft identifies columns by ID and may return cells in any order.
function rows(blocks, table, names) {
  const columns = new Map()
  const entries = new Map()
  let header
  for (const { blockId, rowId, columnId } of table.cells) {
    const value = blocks.get(blockId)?.content ?? ''
    if (!entries.has(rowId)) entries.set(rowId, new Map())
    entries.get(rowId).set(columnId, value)
  }
  for (const [id, row] of entries) {
    const labels = new Map([...row].map(([key, value]) => [value, key]))
    if (names.every((name) => labels.has(name))) {
      header = id
      names.forEach((name) => columns.set(name, labels.get(name)))
      break
    }
  }
  if (!columns.size) throw new Error('Missing Craft table headings')
  entries.delete(header)
  return [...entries.values()].map((row) =>
    names.map((name) => row.get(columns.get(name)) ?? '')
  )
}

function parseCraftTables({ blocks }) {
  const byId = new Map(blocks.map((block) => [block.id, block]))
  const [pages, settings] = blocks
    .filter((block) => block.type === 'table')
    .slice(0, 2)
    .map((block) => JSON.parse(block.pluginData))
  if (!pages || !settings) throw new Error('Missing Craft configuration')
  const pagesJson = rows(byId, pages, ['Title', 'Craft Share URL', 'Slug'])
    .filter(([title, url, slug]) => title && url && slug)
    .map(([title, url, slug]) => ({ title, url, slug }))
  const siteConfigObj = Object.fromEntries(
    rows(byId, settings, ['Setting Name', 'Value']).filter(([key]) => key)
  )
  return { pagesJson, siteConfigObj }
}

async function getBlocksMaps() {
  const page = craftUrl(BLOG.craftConfigShareUrl, 'page')
  const id = page?.pathname.split('/')[2]
  if (!id) throw new Error('Invalid Craft configuration')
  const endpoint = craftUrl(`${ORIGIN}/api/share/${id}`, 'api')
  return parseCraftTables(await craftData(endpoint, 'api'))
}

module.exports = { getBlocksMaps, parseCraftTables }
