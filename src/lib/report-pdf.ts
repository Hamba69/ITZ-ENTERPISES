import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { digits } from './business';
import { reportRows, type FinancialReport, type ReportSection } from './reports';
const clean = (text: unknown) =>
  String(text ?? '')
    .replace(/[–—]/g, '-')
    .replaceAll('×', 'x')
    .replaceAll('’', "'");
export function createReportPdf(report: FinancialReport, section: ReportSection | 'all' = 'all') {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const scope = report.clientName || 'Business workspace';
  pdf.setFillColor(10, 77, 140);
  pdf.rect(0, 0, 297, 4, 'F');
  pdf.setFontSize(21);
  pdf.setTextColor(10, 77, 140);
  pdf.text(
    'ITZ / ' +
      (section === 'all'
        ? 'Work & payment report'
        : `${section[0].toUpperCase() + section.slice(1)} report`),
    14,
    19,
  );
  let y = 28;
  pdf.setFontSize(10);
  pdf.setTextColor(35, 48, 60);
  for (const text of [
    scope,
    `${report.period.from || 'All earlier dates'} through ${report.period.to} / ${report.currency}`,
    report.basis,
  ]) {
    const lines = pdf.splitTextToSize(clean(text), 265);
    pdf.text(lines, 14, y);
    y += lines.length * 5 + 2;
  }
  const table = (title: string, rows: (string | number)[][]) => {
    if (y > 165) {
      pdf.addPage();
      y = 18;
    }
    pdf.setFontSize(12);
    pdf.text(clean(title), 14, y);
    y += 4;
    autoTable(pdf, {
      startY: y,
      margin: { top: 18, bottom: 18, left: 14, right: 14 },
      head: [rows[0].map(clean)],
      body: rows.slice(1).map((r) => r.map(clean)),
      styles: { fontSize: 8, cellPadding: 2.5, overflow: 'linebreak' },
      headStyles: { fillColor: [10, 77, 140] },
      theme: 'striped',
      rowPageBreak: 'avoid',
    });
    y = (pdf as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  };
  const amount = (n: number) => `${report.currency} ${n.toFixed(digits(report.currency))}`;
  if (section === 'all' || section === 'summary') {
    table('Financial summary', [
      ['Metric', 'Amount'],
      ['Invoices issued in period', amount(report.summary.invoiced)],
      ['Quotations issued in period', amount(report.summary.quoted)],
      ['Payments received in period', amount(report.summary.received)],
      ['Receivables at cut-off', amount(report.summary.outstanding)],
      ['Overdue at cut-off', amount(report.summary.overdue)],
      ...(report.summary.expenses !== null
        ? [
            ['Expenses paid in period', amount(report.summary.expenses)],
            ['Net recorded cash movement', amount(report.summary.net!)],
          ]
        : []),
    ]);
    table('Receivables ageing', [
      ['Age', 'Invoices', 'Amount'],
      ...report.aging.map((a) => [a.label, a.count, amount(a.amount)]),
    ]);
  }
  for (const s of (section === 'all'
    ? ['work', 'payments', 'balances', ...(report.clientId ? [] : ['expenses'])]
    : section === 'summary'
      ? []
      : [section]) as ReportSection[])
    table(`${s[0].toUpperCase() + s.slice(1)} / ${report.currency}`, reportRows(report, s));
  if (section === 'all' || section === 'work') {
    table('Document totals (after discount and tax)', [
      ['Document', 'Kind', 'Subtotal', 'Discount', 'Tax', 'Total'],
      ...report.documents.map((d) => [
        d.number,
        d.kind,
        amount(d.subtotal),
        amount(d.discount),
        amount(d.tax),
        amount(d.total),
      ]),
    ]);
    for (const d of report.documents) {
      for (const m of d.measurements) table(`${d.number} / ${m.title}`, [m.columns, ...m.rows]);
      if (d.notes) table(`${d.number} / Work notes`, [['Notes'], [d.notes]]);
    }
  }
  table('Report basis', [
    ['Reading this report'],
    ...[report.basis, ...report.notes].map((n) => [n]),
  ]);
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setFontSize(8);
    pdf.setTextColor(90, 100, 110);
    pdf.text(`ITZ / ${report.currency} / ${report.period.to}`, 14, 202);
    pdf.text(`${i} / ${pages}`, 283, 202, { align: 'right' });
  }
  return pdf;
}
export function exportReportPdf(report: FinancialReport, section: ReportSection | 'all' = 'all') {
  createReportPdf(report, section).save(
    `ITZ-${(report.clientName || 'business').replace(/[^A-Za-z0-9_-]/g, '-')}-${section}-${report.currency}-${report.period.to}.pdf`,
  );
}
