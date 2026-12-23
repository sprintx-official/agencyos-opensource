import { strToU8, zipSync } from 'fflate'
import { exportLegend, type AttendanceExport, type ExportCell } from './monthly-attendance-export'

const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const escapeXml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
    .split('')
    .filter((char) => char.charCodeAt(0) >= 32 || ['\t', '\n', '\r'].includes(char))
    .join('')

function column(index: number): string {
  let value = index + 1,
    label = ''
  while (value > 0) {
    label = String.fromCharCode(65 + ((value - 1) % 26)) + label
    value = Math.floor((value - 1) / 26)
  }
  return label
}

function cellXml(cell: ExportCell, row: number, col: number): string {
  const ref = `${column(col)}${row + 1}`
  const attributes = `r="${ref}" s="${cell.style ?? 0}"`
  return typeof cell.value === 'number'
    ? `<c ${attributes}><v>${Number.isFinite(cell.value) ? cell.value : 0}</v></c>`
    : `<c ${attributes} t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell.value)}</t></is></c>`
}

function worksheet(rows: ExportCell[][], dateCount?: number): string {
  const merges: string[] = []
  if (dateCount !== undefined) {
    for (let row = 2; row <= rows.length; row += 2) {
      for (let col = 0; col < rows[0].length; col++) {
        if (col < 3 || col >= dateCount + 4)
          merges.push(`<mergeCell ref="${column(col)}${row}:${column(col)}${row + 1}"/>`)
      }
    }
  }
  const cols =
    dateCount === undefined
      ? '<col min="1" max="1" width="35" customWidth="1"/><col min="2" max="2" width="115" customWidth="1"/>'
      : `<col min="1" max="1" width="5" customWidth="1"/><col min="2" max="2" width="12" customWidth="1"/><col min="3" max="3" width="26" customWidth="1"/><col min="4" max="4" width="12" customWidth="1"/><col min="5" max="${rows[0].length}" width="16" customWidth="1"/>`
  return `${xml}<worksheet xmlns="${ns}"><dimension ref="A1:${column(rows[0].length - 1)}${rows.length}"/><sheetViews><sheetView workbookViewId="0">${dateCount === undefined ? '' : '<pane xSplit="4" ySplit="1" topLeftCell="E2" activePane="bottomRight" state="frozen"/>'}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="21"/><cols>${cols}</cols><sheetData>${rows.map((row, index) => `<row r="${index + 1}"${index === 0 ? ' ht="30" customHeight="1"' : ''}>${row.map((cell, col) => cellXml(cell, index, col)).join('')}</row>`).join('')}</sheetData>${merges.length ? `<mergeCells count="${merges.length}">${merges.join('')}</mergeCells>` : ''}<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" paperSize="8"/></worksheet>`
}

function styles(): string {
  const colors = ['FFD9D9D9', 'FFE2EFDA', 'FFD9F0F5', 'FFFFF2CC', 'FFFCE4D6']
  const fills =
    '<fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    colors
      .map(
        (color) =>
          `<fill><patternFill patternType="solid"><fgColor rgb="${color}"/><bgColor indexed="64"/></patternFill></fill>`,
      )
      .join('')
  const xfs = [0, 2, 3, 4, 5, 6]
    .map(
      (fill, index) =>
        `<xf numFmtId="0" fontId="${index === 1 ? 1 : 0}" fillId="${fill}" borderId="1" xfId="0" applyAlignment="1" applyFill="1" applyBorder="1"><alignment vertical="center" horizontal="center" wrapText="1"/></xf>`,
    )
    .join('')
  return `${xml}<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="7">${fills}</fills><borders count="2"><border/><border><left style="thin"><color rgb="FF999999"/></left><right style="thin"><color rgb="FF999999"/></right><top style="thin"><color rgb="FF999999"/></top><bottom style="thin"><color rgb="FF999999"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${xfs}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
}

export function monthlyAttendanceWorkbook(report: AttendanceExport): Uint8Array {
  const sheetName = new Date(`${report.month}-01T00:00:00Z`)
    .toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'short', year: '2-digit' })
    .replace(' ', '-')
  const entries = {
    '[Content_Types].xml': `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relNs}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${xml}<workbook xmlns="${ns}" xmlns:r="${relNs}"><sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/><sheet name="Legend" sheetId="2" r:id="rId2"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relNs}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${relNs}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${relNs}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': styles(),
    'xl/worksheets/sheet1.xml': worksheet(report.rows, report.dateCount),
    'xl/worksheets/sheet2.xml': worksheet(
      exportLegend.map((row, index) => row.map((value) => ({ value, style: index === 0 ? 1 : 0 }))),
    ),
  }
  return zipSync(
    Object.fromEntries(Object.entries(entries).map(([path, value]) => [path, strToU8(value)])),
    { level: 6 },
  )
}
