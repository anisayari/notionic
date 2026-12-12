const BLOG = require('../../blog.config')

function formatMessage(body) {
  const name = body?.name
  const contact = body?.mail ?? body?.email
  const message = body?.message
  if (![name, contact, message].every((field) => typeof field === 'string' && field.trim())) return null
  if (name.length > 100 || contact.length > 254 || message.length > 3500) return null
  if (/[\r\n]/.test(name + contact) || body.website) return null
  return `Name: ${name.trim()}\nContact: ${contact.trim()}\n\n${message.trim()}`
}

module.exports = async function sendtotg(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ status: 'Method not allowed' })
  }
  const mime = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (mime !== 'application/json') {
    return res.status(415).json({ status: 'Expected JSON' })
  }
  const text = formatMessage(req.body)
  if (!text) return res.status(400).json({ status: 'Invalid message' })
  const { telegramToken, telegramChatId } = BLOG
  if (!telegramToken || !telegramChatId) {
    return res.status(503).json({ status: 'Contact form unavailable' })
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  try {
    const response = await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: telegramChatId, text, disable_web_page_preview: true }),
      redirect: 'error',
      signal: controller.signal
    })
    if (response.ok && (await response.json()).ok === true) {
      return res.status(200).json({ status: 'Success' })
    }
  } catch {
    // The upstream request URL contains the bot token. Keep it out of logs.
  } finally {
    clearTimeout(timer)
  }
  return res.status(502).json({ status: 'Delivery failed' })
}
