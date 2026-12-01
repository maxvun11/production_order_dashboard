/** Returns a function giving a date as YYYY-MM-DD in the plant's time zone. Throws if the zone is unknown. */
export function createPlantDate(timeZone?: string): (at?: Date) => string {
  const format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
  return (at = new Date()) => format.format(at)
}
