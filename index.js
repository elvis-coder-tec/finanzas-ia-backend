require('dotenv').config()
const express = require('express')
const cors = require('cors')

const app = express()
app.use(cors())
app.use(express.json())

app.use('/api/chat',  require('./routes/chat'))
app.use('/api/gmail', require('./routes/gmail'))

app.get('/health', (req, res) => {
  res.json({ ok: true, mensaje: 'Backend funcionando' })
})

const PORT = process.env.PORT || 3001
app.listen(PORT, () => {
  console.log(`✅ Backend corriendo en puerto ${PORT}`)
})
