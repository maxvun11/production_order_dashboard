export const config = {
  host: process.env.HOST ?? '127.0.0.1', // local only: the API has no login yet
  port: Number(process.env.PORT ?? 3000),
  // A hosted Turso database if one is set, otherwise a file on this computer.
  database: {
    url: process.env.TURSO_DATABASE_URL ?? `file:${process.env.DATABASE_FILE ?? 'orders.db'}`,
    authToken: process.env.TURSO_AUTH_TOKEN,
    timeout: 5000, // how long to wait for another writer to finish
  },
  plantTimeZone: process.env.PLANT_TIME_ZONE, // defaults to the server's own time zone
}
