import { parseWholeNumber } from '../format'
import { validateOrder, type NewOrder } from './order'

export type Cell = string | number | boolean | Date | null

export interface ImportPreview {
  rows: { row: number; order: NewOrder }[] // `row` is the row number in the file
  problems: string[]
  ignoredColumns: string[]
}

/** A problem with the file itself, with a message for the user. */
export class ImportFileError extends Error {}

export const MAX_ROWS = 5000
const MAX_FILE_BYTES = 5 * 1024 * 1024

// Headers are compared in lower case with letters only. "Quantity (lb)" must not match: the app stores kilograms.
const COLUMNS = {
  productName: { label: 'Product Name', headers: ['productname', 'product'] },
  quantity: { label: 'Quantity (kg)', headers: ['quantitykg', 'quantity', 'qtykg', 'qty'] },
  dueDate: { label: 'Due Date', headers: ['duedate', 'due'] },
  buyer: { label: 'Buyer', headers: ['buyer', 'buyername', 'customer', 'customername'] },
}
const REQUIRED_COLUMNS = ['productName', 'quantity', 'dueDate'] as const

export const TEMPLATE_CSV = `${Object.values(COLUMNS).map(({ label }) => label).join(',')}\r\n`

export async function readRows(file: File): Promise<Cell[][]> {
  if (file.size > MAX_FILE_BYTES) throw new ImportFileError('The file is larger than 5 MB. Split it into smaller files.')
  const name = file.name.toLowerCase()
  if (name.endsWith('.csv')) return parseCsv(decodeText(await file.arrayBuffer()))
  if (!name.endsWith('.xlsx')) {
    throw new ImportFileError('Choose an .xlsx or .csv file. Save an older .xls file as .xlsx first.')
  }
  const { readSheet } = await import('read-excel-file/browser')
  try {
    return await readSheet(file)
  } catch {
    throw new ImportFileError('This Excel file could not be read. It may be damaged or password-protected.')
  }
}

export function parseOrders(rows: Cell[][]): ImportPreview {
  const preview: ImportPreview = { rows: [], problems: [], ignoredColumns: [] }

  const headerIndex = rows.findIndex((row) => !isBlank(row))
  if (headerIndex === -1) return { ...preview, problems: ['The file is empty.'] }

  const header = rows[headerIndex]!.map(text)
  const find = ({ headers }: { headers: string[] }) =>
    header.findIndex((name) => headers.includes(name.toLowerCase().replace(/[^\p{L}]/gu, '')))
  const at = {
    productName: find(COLUMNS.productName),
    quantity: find(COLUMNS.quantity),
    dueDate: find(COLUMNS.dueDate),
    buyer: find(COLUMNS.buyer),
  }
  const used = Object.values(at)
  preview.ignoredColumns = header.filter((name, index) => name && !used.includes(index))
  for (const key of REQUIRED_COLUMNS) {
    if (at[key] === -1) preview.problems.push(`Column "${COLUMNS[key].label}" is missing from row ${headerIndex + 1}.`)
  }
  if (preview.problems.length) return preview

  rows.forEach((cells, index) => {
    if (index <= headerIndex || isBlank(cells)) return
    const row = index + 1
    const order = {
      productName: text(cells[at.productName]),
      quantity: toQuantity(cells[at.quantity]),
      dueDate: toIsoDate(cells[at.dueDate]),
      buyer: text(cells[at.buyer]), // '' without a Buyer column
    }
    preview.problems.push(...Object.values(validateOrder(order)).map((message) => `Row ${row}: ${message}`))
    preview.rows.push({ row, order })
  })

  if (!preview.rows.length) preview.problems.push('The file has no orders below its header row.')
  if (preview.rows.length > MAX_ROWS) {
    preview.problems.push(`The file has ${preview.rows.length} orders. Import at most ${MAX_ROWS} at a time.`)
  }
  return preview
}

export function parseCsv(content: string): string[][] {
  const firstLine = content.split(/[\r\n]/, 1)[0]!
  const count = (delimiter: string) => firstLine.split(delimiter).length
  const delimiter = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0]! // Excel uses ";" in some regions

  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const endRow = () => {
    rows.push([...row, field])
    row = []
    field = ''
  }

  for (let i = 0; i < content.length; i++) {
    const char = content[i]!
    if (quoted) {
      if (char !== '"') field += char
      else if (content[i + 1] === '"') field += content[i++]
      else quoted = false
    } else if (char === '"' && field === '') quoted = true
    else if (char === delimiter) {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && content[i + 1] === '\n') i++
      endRow()
    } else field += char
  }
  if (quoted) throw new ImportFileError('The file has an opening quote (") without a closing one.')
  if (field || row.length) endRow()
  return rows
}

/** Excel on Windows often saves CSV as Windows-1252, which would garble names such as "São Paulo" if read as UTF-8. */
function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

function text(cell: Cell | undefined): string {
  return cell == null ? '' : String(cell).trim()
}

function isBlank(row: Cell[]): boolean {
  return row.every((cell) => text(cell) === '')
}

/** Anything that is not a whole number becomes NaN, which validation rejects. */
function toQuantity(cell: Cell | undefined): number {
  return typeof cell === 'number' ? cell : parseWholeNumber(text(cell))
}

/** Accepts an Excel date, YYYY-MM-DD, and day-first dates such as 31/12/2026. Anything else becomes ''. */
function toIsoDate(cell: Cell | undefined): string {
  if (cell instanceof Date) return Number.isNaN(cell.getTime()) ? '' : cell.toISOString().slice(0, 10)
  const value = text(cell)
  const dayFirst = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value)
  const iso = dayFirst ? `${dayFirst[3]}-${dayFirst[2]!.padStart(2, '0')}-${dayFirst[1]!.padStart(2, '0')}` : value
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''
  const date = new Date(`${iso}T00:00:00Z`)
  const isReal = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) // 2027-02-29 is not
  return isReal ? iso : ''
}
