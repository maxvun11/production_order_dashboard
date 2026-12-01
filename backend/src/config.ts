export const config = {
  host: process.env.HOST ?? '127.0.0.1', // local only: the API has no login yet
  port: Number(process.env.PORT ?? 3000),
  databaseFile: process.env.DATABASE_FILE ?? 'orders.db',
  plantTimeZone: process.env.PLANT_TIME_ZONE, // defaults to the server's own time zone
}
