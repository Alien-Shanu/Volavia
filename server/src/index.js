import { createApp } from './app.js'
import { connectDb } from './db.js'
import { config } from './config.js'

async function start() {
  const { mode } = await connectDb()
  const app = createApp({ dbMode: mode })

  app.listen(config.port, () => {
    process.stdout.write(`server listening on http://localhost:${config.port}\n`)
  })
}

start().catch((e) => {
  process.stderr.write(`${e?.stack || e}\n`)
  process.exit(1)
})

