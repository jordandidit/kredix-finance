/**
 * Client-side report downloads for the staff portal.
 * Excel: SpreadsheetML saved as `.xls` (not Office Open XML `.xlsx`).
 * PDF: jsPDF download (`.pdf` file).
 */

import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { borrowerLabel } from './borrower'
import { loanStatusLabel, productLabel, productTypeOf } from './displayLabels'

function stamp() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/**
 * @param {{ name: string, headers: string[], rows: (string|number|null|undefined)[][] }[]} sheets
 */
export function exportExcelWorkbook(sheets, filenameBase = 'kredix-report') {
  const worksheets = sheets
    .map((sheet) => {
      const headerRow = `<Row>${sheet.headers
        .map((h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
        .join('')}</Row>`
      const dataRows = sheet.rows
        .map(
          (row) =>
            `<Row>${row
              .map((cell) => {
                const isNumber = typeof cell === 'number' && Number.isFinite(cell)
                const type = isNumber ? 'Number' : 'String'
                const value = isNumber ? cell : escapeXml(cell)
                return `<Cell><Data ss:Type="${type}">${value}</Data></Cell>`
              })
              .join('')}</Row>`,
        )
        .join('')
      return `<Worksheet ss:Name="${escapeXml(sheet.name.slice(0, 31))}"><Table>${headerRow}${dataRows}</Table></Worksheet>`
    })
    .join('')

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header"><Font ss:Bold="1"/><Interior ss:Color="#E8F3EE" ss:Pattern="Solid"/></Style>
 </Styles>
 ${worksheets}
</Workbook>`

  downloadBlob(
    new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' }),
    `${filenameBase}-${stamp()}.xls`,
  )
}

/**
 * Build and download a real PDF file (no pop-up / print dialog).
 * @param {{ title: string, subtitle?: string, sections: Array<object>, filenameBase?: string }} opts
 */
export function exportPdfDocument({ title, subtitle, sections, filenameBase = 'kredix-report' }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 14
  let y = 18

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(7, 61, 45)
  doc.text(String(title || 'Kredix report'), margin, y)
  y += 7

  if (subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(104, 115, 108)
    const lines = doc.splitTextToSize(String(subtitle), pageWidth - margin * 2)
    doc.text(lines, margin, y)
    y += lines.length * 4.5 + 4
  }

  for (const section of sections || []) {
    if (y > 260) {
      doc.addPage()
      y = 18
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(15, 107, 79)
    doc.text(String(section.title || 'Section'), margin, y)
    y += 3

    if (section.kind === 'kv') {
      autoTable(doc, {
        startY: y,
        head: [['Metric', 'Value']],
        body: (section.rows || []).map(([label, value]) => [String(label ?? '—'), String(value ?? '—')]),
        margin: { left: margin, right: margin },
        styles: { fontSize: 8, cellPadding: 2, textColor: [17, 24, 20] },
        headStyles: { fillColor: [232, 243, 238], textColor: [7, 61, 45], fontStyle: 'bold' },
        columnStyles: { 0: { cellWidth: 70 } },
      })
    } else {
      autoTable(doc, {
        startY: y,
        head: [section.headers || []],
        body: (section.rows || []).map((row) => row.map((cell) => String(cell ?? '—'))),
        margin: { left: margin, right: margin },
        styles: { fontSize: 7.5, cellPadding: 1.8, textColor: [17, 24, 20], overflow: 'linebreak' },
        headStyles: { fillColor: [232, 243, 238], textColor: [7, 61, 45], fontStyle: 'bold' },
      })
    }

    y = (doc.lastAutoTable?.finalY || y) + 10
  }

  doc.save(`${filenameBase}-${stamp()}.pdf`)
}

export function buildPortfolioReport({ summary, upcoming = [], overdue = [] }) {
  const generatedAt = new Date().toLocaleString()
  const money = (v) => (v == null || v === '' ? '—' : Number(v))

  const summaryRows = summary
    ? [
        ['Total loans', summary.totalLoans ?? '—'],
        ['Pending applications', summary.pendingApplications ?? '—'],
        ['Offered loans', summary.offeredLoans ?? '—'],
        ['Ready to disburse', summary.readyToDisburse ?? '—'],
        ['Active loans', summary.activeLoans ?? '—'],
        ['Overdue loans', summary.overdueLoans ?? '—'],
        ['Paid loans', summary.paidLoans ?? '—'],
        ['Defaulted loans', summary.defaultedLoans ?? '—'],
        ['Total outstanding', money(summary.totalOutstanding)],
        ['Total principal disbursed', money(summary.totalPrincipalDisbursed)],
        ['Total repaid', money(summary.totalRepaid)],
        ['Total overdue amount', money(summary.totalOverdue)],
        ['Due today amount', money(summary.dueTodayAmount)],
        ['Due today count', summary.dueTodayCount ?? '—'],
        ['Due next 7 days amount', money(summary.dueNext7DaysAmount)],
      ]
    : [['Summary', 'Not loaded']]

  const upcomingRows = upcoming.map((item) => [
    item.loanId || '—',
    item.productType || '—',
    item.sequence ?? '—',
    item.dueDate || '—',
    money(item.remainingAmount ?? item.amountDue),
    item.status || '—',
  ])

  const overdueRows = overdue.map((loan) => [
    loan.reference || loan.id || '—',
    loan.status || '—',
    loan.productType || '—',
    money(loan.outstandingBalance ?? loan.outstandingTotal ?? loan.principal),
    loan.daysPastDue ?? '—',
  ])

  return {
    excelSheets: [
      {
        name: 'Portfolio summary',
        headers: ['Metric', 'Value'],
        rows: summaryRows,
      },
      {
        name: 'Upcoming 7 days',
        headers: ['Loan id', 'Product', 'Sequence', 'Due date', 'Remaining', 'Status'],
        rows: upcomingRows.length ? upcomingRows : [['—', '—', '—', '—', '—', 'No upcoming rows']],
      },
      {
        name: 'Overdue focus',
        headers: ['Reference', 'Status', 'Product', 'Outstanding', 'Days past due'],
        rows: overdueRows.length ? overdueRows : [['—', '—', '—', '—', 'No overdue rows']],
      },
    ],
    pdfSections: [
      {
        kind: 'kv',
        title: 'Portfolio summary',
        rows: summaryRows.map(([k, v]) => [k, typeof v === 'number' ? String(v) : v]),
      },
      {
        kind: 'table',
        title: 'Upcoming repayments (7 days)',
        headers: ['Loan id', 'Product', 'Seq', 'Due', 'Remaining', 'Status'],
        rows: upcomingRows.map((row) => row.map((cell) => String(cell ?? '—'))),
      },
      {
        kind: 'table',
        title: 'Overdue focus',
        headers: ['Reference', 'Status', 'Product', 'Outstanding', 'DPD'],
        rows: overdueRows.map((row) => row.map((cell) => String(cell ?? '—'))),
      },
    ],
    generatedAt,
  }
}

export function buildLoanListReport(rows = [], { title = 'Loan book' } = {}) {
  const generatedAt = new Date().toLocaleString()
  const tableRows = rows.map((loan) => [
    loan.reference || loan.id || '—',
    borrowerLabel(loan),
    loanStatusLabel(loan.status, 'staff'),
    productLabel(productTypeOf(loan)),
    loan.assessmentOutcome || '—',
    typeof loan.requestedAmount === 'number' ? loan.requestedAmount : loan.requestedAmount || '—',
    typeof (loan.principal ?? loan.outstandingBalance) === 'number'
      ? loan.principal ?? loan.outstandingBalance
      : loan.principal ?? loan.outstandingBalance ?? '—',
    loan.daysPastDue ?? '—',
  ])

  return {
    excelSheets: [
      {
        name: 'Loans',
        headers: [
          'Reference',
          'Borrower',
          'Status',
          'Product',
          'Assessment',
          'Requested',
          'Principal / outstanding',
          'Days past due',
        ],
        rows: tableRows.length
          ? tableRows
          : [['—', '—', '—', '—', '—', '—', '—', 'No loans in this view']],
      },
    ],
    pdfSections: [
      {
        kind: 'table',
        title,
        headers: ['Reference', 'Borrower', 'Status', 'Product', 'Assessment', 'Requested', 'Principal/OS', 'DPD'],
        rows: tableRows.map((row) => row.map((cell) => String(cell ?? '—'))),
      },
    ],
    generatedAt,
  }
}

export function downloadReportExcel(report, filenameBase) {
  exportExcelWorkbook(report.excelSheets, filenameBase)
}

export function downloadReportPdf(report, { title, subtitle, filenameBase }) {
  exportPdfDocument({
    title,
    subtitle: subtitle || `Generated ${report.generatedAt} · Kredix finance`,
    sections: report.pdfSections,
    filenameBase: filenameBase || 'kredix-report',
  })
}
