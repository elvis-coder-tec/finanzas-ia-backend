const express = require('express')
const { google } = require('googleapis')
const Anthropic = require('@anthropic-ai/sdk')
const router = express.Router()

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

function getGmail() {
  const auth = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'https://developers.google.com/oauthplayground'
  )
  auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN })
  return google.gmail({ version: 'v1', auth })
}

function leerTexto(payload) {
  if (!payload) return ''
  if (payload.body?.data) return Buffer.from(payload.body.data, 'base64').toString('utf-8')
  if (payload.parts) return payload.parts.map(p => leerTexto(p)).join(' ')
  return ''
}

router.post('/sync', async (req, res) => {
  try {
    const gmail = getGmail()
    const busqueda = 'from:(bci.cl OR bancodechile.cl OR santander.cl OR bancoestado.cl OR fintual.com OR tenpo.cl OR mach.cl) subject:(cargo OR compra OR transferencia OR pago OR debito OR abono)'
    const { data } = await gmail.users.messages.list({ userId: 'me', q: busqueda, maxResults: 30 })

    if (!data.messages?.length) {
      return res.json({ transacciones: [], mensaje: 'No se encontraron correos bancarios.' })
    }

    const correos = await Promise.all(data.messages.map(async (m) => {
      const msg = await gmail.users.messages.get({ userId: 'me', id: m.id })
      const h = msg.data.payload?.headers || []
      return {
        de: h.find(x => x.name === 'From')?.value || '',
        asunto: h.find(x => x.name === 'Subject')?.value || '',
        cuerpo: leerTexto(msg.data.payload).slice(0, 500)
      }
    }))

    const extraccion = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      system: 'Extrae transacciones de correos bancarios chilenos. Responde SOLO con JSON array sin texto extra. Formato: [{"comercio":"nombre","monto":numero,"tipo":"cargo o ingreso","categoria":"Alimentacion|Transporte|Vivienda|Suscripciones|Salud|Cafe|Delivery|Ingreso|Otro","fecha":"YYYY-MM-DD"}]',
      messages: [{ role: 'user', content: correos.map(c => `DE: ${c.de}\nASUNTO: ${c.asunto}\n${c.cuerpo}`).join('\n---\n') }]
    })

    let transacciones = []
    try {
      transacciones = JSON.parse(extraccion.content[0].text.replace(/```json|```/g, '').trim())
    } catch { transacciones = [] }

    res.json({ transacciones, correosLeidos: correos.length, mensaje: `${transacciones.length} transacciones encontradas.` })
  } catch (err) {
    console.error('Error Gmail:', err.message)
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
