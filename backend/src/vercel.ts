import { createClient } from '@libsql/client/http' // no native code, which Vercel would have to bundle
import { createApp } from './app.ts'
import { config } from './config.ts'
import { openDatabase } from './db/database.ts'
import { createPlantDate } from './plantDate.ts'

// Vercel has no lasting disk, so a file would lose every order.
if (config.database.url.startsWith('file:')) throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel.')

const plantDate = createPlantDate(config.plantTimeZone)
const db = await openDatabase(createClient(config.database))

export default createApp(db, () => plantDate())
