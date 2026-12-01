import { config } from '../config.ts'
import { createPlantDate } from '../plantDate.ts'
import { openDatabase } from './database.ts'
import { addSampleData } from './sampleData.ts'

const db = openDatabase(config.databaseFile)
const added = addSampleData(db, createPlantDate(config.plantTimeZone))
console.log(added ? `Added ${added} orders.` : 'Orders already exist. Nothing was changed.')
db.close()
