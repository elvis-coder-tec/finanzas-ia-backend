const express = require('express')
const Anthropic = require('@anthropic-ai/sdk')
const router = express.Router()

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

router.post('/', async (req, res) => {
  const { messages, contexto } = req.body
  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: `Eres un asistente financiero personal para Chile. Datos del usuario: ${contexto || 'sin datos aún'}. Responde en español, conciso y con cifras exactas.`,
      messages,
    })
    res.json({ reply: response.content[0].text })
  } catch (err) {
    console.error('Error chat:', err.message)
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
