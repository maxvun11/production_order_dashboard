import { createApp } from './app.ts'
import { config } from './config.ts'
import { openDatabase } from './db/database.ts'
import { createPlantDate } from './plantDate.ts'

/** The Vercel demo: no disk, so data lives in memory and is empty again when the server restarts. */
const plantDate = createPlantDate(config.plantTimeZone)

export default createApp(openDatabase(':memory:'), () => plantDate())
