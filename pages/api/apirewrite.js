const { craftData, craftUrl, ORIGIN, readOnly } = require('../../lib/craft')

module.exports = readOnly(async (req, res) => {
  const path = req.query.url
  const url = typeof path === 'string' && craftUrl(`${ORIGIN}/api/${path}`, 'api')
  if (!url) return res.status(400).send('Invalid Craft API path')
  res.json(await craftData(url, 'api'))
})
