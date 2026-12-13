import { serve } from '@hono/node-server'
import { createApp } from './app'
import { loadConfig } from './config'
import { openDb } from './db'

const config = loadConfig()
const db = openDb(config.databasePath)
const { app, injectWebSocket } = createApp({ config, db })

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`\n  ◉ singularity server  http://localhost:${info.port}`)
  console.log(`    providers: gpu=${config.gpuUrl ?? 'off'} fal=${config.falKey ? 'on' : 'off'} llm=${config.anthropicKey ? config.llmModel : 'off'}`)
  console.log(`    owner gate: ${config.ownerToken ? 'on' : 'off (all visitors may use server keys)'}\n`)
})
injectWebSocket(server)
