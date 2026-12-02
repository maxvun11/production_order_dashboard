import { createClient } from '@libsql/client'
import { createApp } from './app.ts'
import { config } from './config.ts'
import { openDatabase } from './db/database.ts'
import { createPlantDate } from './plantDate.ts'

const plantDate = createPlantDate(config.plantTimeZone)
const db = await openDatabase(createClient(config.database))

const server = createApp(db, () => plantDate()).listen(config.port, config.host, (error) => {
  if (error) throw error
  console.log(`API on http://${config.host}:${config.port}`)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => db.close()))
}
