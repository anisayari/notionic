const { getBlocksMaps } = require('../../lib/getBlocksMaps')
const { craftData, craftUrl, readOnly } = require('../../lib/craft')

module.exports = readOnly(async (req, res) => {
  const url = craftUrl(req.query.url, 'js')
  if (!url) return res.status(400).send('Invalid Craft script')
  const [{ siteConfigObj }, originResText] = await Promise.all([
    getBlocksMaps(),
    craftData(url, 'js')
  ])
  const removeCraftText = originResText
    .replace('"https://www.craft.do"', '"/"') // Replace logo url
    .replace('?utm_source=CraftShare', '') // Replace logo url
    .replace(
      'flex items-start group"',
      'flex items-start group",style:{visibility:"hidden"}'
    ) // Hide Craft.do upper right corner logo
    .replace(
      /\("svg",\{className:e.className.*id:"blue"\}\)\]\}\)\}\)\}\)/,
      '("img",{className:e.className,alt:"logo",src:"/favicon.svg"})'
    ) // Replace loading logo to favicon.svg

  const modifyResText =
    siteConfigObj['Show Title Bar Text'] === 'True'
      ? removeCraftText
      : removeCraftText.replace(
          /className:"flex items-center justify-start flex-grow mr-2 overflow-hidden shrink"/g,
          'style:{display:"none"},className:"flex items-center justify-start flex-grow mr-2 overflow-hidden shrink"'
        ) // Hide title bar text

  // don't show the "/b/*" and "/x/*" in the url
  // .replace('window.history.pushState({lukiNavIndex:c.length-1},w.breadcrumb,e.deepLinkUrl)', '""')
  res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
  res.send(modifyResText)
})
