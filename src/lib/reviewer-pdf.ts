import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { reviewerCash, type ReviewerRecord } from './reviewer-records';
import { brandEmblemData } from './brand-assets';
const clean = (s: string) =>
  s.replaceAll('×', 'x').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replaceAll('·', ' / ');
export function buildReviewerPdf(records: ReviewerRecord[], asOf: string) {
  const pdf = new jsPDF();
  records.forEach((record, index) => {
    if (index) pdf.addPage();
    const firstPage = pdf.getNumberOfPages();
    pdf.setFillColor(1, 10, 69);
    pdf.rect(0, 0, 210, 18, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(255);
    pdf.text('ITZ ENGINEERING / REVIEWER COPY', 16, 11);
    pdf.setTextColor(1, 10, 69);
    pdf.addImage(brandEmblemData, 'PNG', 166, 23, 28, 14.5);
    pdf.setFontSize(18);
    pdf.text(
      record.kind === 'invoice' ? 'Invoice financial summary' : 'Quotation financial summary',
      16,
      31,
    );
    pdf.setFontSize(11);
    pdf.text(clean(record.reference), 16, 41);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(12);
    const title = pdf.splitTextToSize(clean(record.project), 178);
    pdf.text(title, 16, 51);
    const rows = [
      ['Document date', record.date || 'Not supplied', 'Snapshot', asOf],
      [
        'Status',
        record.priceComplete ? record.status : 'Unpriced schedule',
        record.sourceReference ? 'From quote' : 'Source',
        record.sourceReference ||
          (record.source === 'workspace' ? 'Business workspace' : 'Historical quotation'),
      ],
    ];
    autoTable(pdf, {
      startY: 58 + (title.length - 1) * 5,
      margin: { left: 16, right: 16, top: 22, bottom: 22 },
      theme: 'plain',
      body: rows,
      styles: { fontSize: 9, cellPadding: 2.2 },
      columnStyles: {
        0: { cellWidth: 28, fontStyle: 'bold' },
        1: { cellWidth: 61 },
        2: { cellWidth: 24, fontStyle: 'bold' },
      },
      didParseCell: (data) => {
        if (typeof data.cell.raw === 'string') data.cell.text = [clean(data.cell.raw)];
      },
    });
    let y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
    if (record.items.length) {
      autoTable(pdf, {
        startY: y,
        margin: { left: 16, right: 16, top: 22, bottom: 22 },
        head: [['Description / specification', 'Qty', 'Unit', 'Unit price', 'Amount']],
        body: record.items.map((i) => [
          clean([i.description, i.specification].filter(Boolean).join('\n')),
          String(i.quantity),
          clean(i.unit),
          record.priceComplete ? reviewerCash(i.price, record.currency) : 'Not entered',
          record.priceComplete ? reviewerCash(i.amount, record.currency) : 'Not entered',
        ]),
        styles: { fontSize: 9, cellPadding: 1.8 },
        headStyles: { fillColor: [1, 10, 69] },
        columnStyles: {
          0: { cellWidth: 68 },
          1: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
        },
      });
      y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
    }
    const summary = record.priceComplete
      ? [
          ...(record.subtotal !== null && (record.discount || record.tax)
            ? [['Subtotal', reviewerCash(record.subtotal, record.currency)]]
            : []),
          ...(record.discount
            ? [['Discount', reviewerCash(record.discount, record.currency)]]
            : []),
          ...(record.tax ? [['Tax', reviewerCash(record.tax, record.currency)]] : []),
          ['Document value', reviewerCash(record.total, record.currency)],
          ...(record.kind === 'invoice'
            ? [
                ['Payments recorded', reviewerCash(record.paid || 0, record.currency)],
                ['Recorded balance', reviewerCash(record.balance || 0, record.currency)],
              ]
            : []),
        ]
      : [['Document value', 'Pricing not entered in source']];
    autoTable(pdf, {
      startY: y,
      margin: { left: 16, right: 16, top: 22, bottom: 22 },
      theme: 'plain',
      body: summary,
      styles: { fontSize: 10, cellPadding: 2.2 },
      columnStyles: { 0: { fontStyle: 'bold' }, 1: { halign: 'right' } },
    });
    y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
    if (record.payments.length) {
      autoTable(pdf, {
        startY: y,
        margin: { left: 16, right: 16, top: 22, bottom: 22 },
        head: [['Recorded payment date', 'Recorded amount']],
        body: record.payments.map((p) => [p.date, reviewerCash(p.amount, record.currency)]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [1, 10, 69] },
      });
      y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
    }
    pdf.setFontSize(9);
    const note = pdf.splitTextToSize(clean(record.basis), 178);
    if (y + note.length * 4 > 279) {
      pdf.addPage();
      y = 28;
    }
    pdf.setTextColor(75);
    pdf.setFontSize(9);
    pdf.text(note, 16, y);
    const finalPage = pdf.getNumberOfPages();
    for (let page = firstPage + 1; page <= finalPage; page++) {
      pdf.setPage(page);
      pdf.setFillColor(1, 10, 69);
      pdf.rect(0, 0, 210, 14, 'F');
      pdf.setTextColor(255);
      pdf.setFontSize(9);
      pdf.text(
        clean(record.reference + ' / ' + record.project + ' / continued').slice(0, 115),
        16,
        9,
      );
    }
    pdf.setPage(finalPage);
  });
  const count = pdf.getNumberOfPages();
  for (let page = 1; page <= count; page++) {
    pdf.setPage(page);
    pdf.setFontSize(8);
    pdf.setTextColor(100);
    pdf.text(
      `ITZ reviewer copy / private details omitted | Snapshot ${asOf} | ${page} / ${count}`,
      16,
      286,
    );
  }
  return pdf;
}
