// Reads a statement file in the browser (no upload): CSV → PapaParse, XLS/XLSX → SheetJS,
// PDF → pdf.js text positions. Each library is loaded only when that file type is picked.
import { pdfItemsToRows, type PdfItem } from './pdfLayout'
import { findHeader, tableToTxns, type TableResult } from './table'

export type StatementFormat = 'csv' | 'xlsx' | 'pdf'
export type ReadResult = TableResult & { format: StatementFormat; pages: number | null }
/** The file as a grid of cells, before columns are matched (kept in memory only). */
export type RawTable = { rows: string[][]; format: StatementFormat; pages: number | null }

export class PasswordNeededError extends Error {
  wrongPassword: boolean
  constructor(wrongPassword: boolean) {
    super(wrongPassword ? 'Wrong password for this PDF.' : 'This PDF is password-protected.')
    this.wrongPassword = wrongPassword
  }
}

/** A PDF with no text layer (a scan or photo): nothing to read without OCR. */
export class ScannedPdfError extends Error {
  constructor() {
    super('This PDF is a scanned image, so there is no text in it to read.')
  }
}

export function formatOf(file: File): StatementFormat {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return 'pdf'
  if (/\.(xlsx|xls|ods)$/.test(name)) return 'xlsx'
  return 'csv'
}

async function readCsv(file: File): Promise<string[][]> {
  const Papa = (await import('papaparse')).default
  const result = Papa.parse<string[]>(await file.text(), { skipEmptyLines: 'greedy' })
  return result.data
}

async function readXlsx(file: File): Promise<string[][]> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  const sheets = wb.SheetNames.map((n) =>
    XLSX.utils.sheet_to_json<string[]>(wb.Sheets[n], { header: 1, raw: false, defval: '', dateNF: 'dd/mm/yyyy' }),
  )
  return sheets.find((rows) => findHeader(rows)) ?? sheets[0] ?? []
}

export async function pdfToItems(data: ArrayBuffer, password?: string): Promise<PdfItem[][]> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(data), password })
  let doc
  try {
    doc = await task.promise
  } catch (e) {
    if ((e as { name?: string }).name === 'PasswordException') throw new PasswordNeededError(!!password)
    throw e
  }
  const pages: PdfItem[][] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent()
    pages.push(
      content.items.flatMap((it) =>
        'str' in it ? [{ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width }] : [],
      ),
    )
  }
  await task.destroy()
  return pages
}

export async function readTable(file: File, password?: string): Promise<RawTable> {
  const format = formatOf(file)
  if (format === 'pdf') {
    const pages = await pdfToItems(await file.arrayBuffer(), password)
    if (!pages.some((p) => p.some((it) => it.str.trim()))) throw new ScannedPdfError()
    return { rows: pdfItemsToRows(pages), format, pages: pages.length }
  }
  const rows = format === 'xlsx' ? await readXlsx(file) : await readCsv(file)
  return { rows, format, pages: null }
}

export async function readStatement(file: File, password?: string): Promise<ReadResult> {
  const t = await readTable(file, password)
  return { ...tableToTxns(t.rows), format: t.format, pages: t.pages }
}
