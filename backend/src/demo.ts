import { createApp } from './app.ts'
import { config } from './config.ts'
import { openDatabase } from './db/database.ts'
import { addSampleData } from './db/sampleData.ts'
import { createPlantDate } from './plantDate.ts'

/** The Vercel demo: no disk, so data lives in memory and starts again from the sample data when the server restarts. */
const plantDate = createPlantDate(config.plantTimeZone)
const db = openDatabase(':memory:')
addSampleData(db, plantDate)

export default createApp(db, () => plantDate())
