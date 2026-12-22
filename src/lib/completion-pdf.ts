import type { CompletedJob } from './completed-job-import';
import { brandEmblemData } from './brand-assets';
export async function exportCompletionRecord(job: CompletedJob) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  const margin = 20;
  let y = 34;
  doc.setFillColor(1, 10, 69);
  doc.rect(0, 0, 210, 20, 'F');
  doc.setTextColor(255);
  doc.setFontSize(11);
  doc.text('ITZ ENGINEERING / BUSINESS RECORD', margin, 13);
  doc.setTextColor(16, 43, 72);
  doc.addImage(brandEmblemData, 'PNG', 166, 24, 28, 14.5);
  doc.setFontSize(19);
  doc.text('Completion & payment record', margin, y);
  y += 11;
  doc.setFontSize(12);
  doc.text(job.title, margin, y);
  y += 14;
  const rows = [
    ['Record prepared', '22 December 2026'],
    ['Source reference', job.reference],
    ['Client', job.client || 'Not supplied'],
    ['Site', job.location || 'Not supplied'],
    ['Work status', 'Completed - owner confirmed'],
    ['Payment status', 'Paid in full - owner confirmed'],
    ['Settled amount', 'UGX ' + job.quotedAmount.toLocaleString('en-GB')],
    ['Payment date', job.paymentDate || 'Not supplied - source quotation is undated'],
    ['Payment channel', 'Bank / mobile money; allocation unavailable'],
    ['Transaction reference', 'Not supplied'],
    ['Completion date', 'Not supplied'],
  ];
  doc.setFontSize(10);
  for (const [label, value] of rows) {
    doc.setTextColor(90);
    doc.text(label, margin, y);
    doc.setTextColor(30);
    const lines = doc.splitTextToSize(value, 110);
    doc.text(lines, 78, y);
    y += Math.max(9, lines.length * 5 + 4);
  }
  function paragraph(title: string, text: string) {
    y += 7;
    doc.setTextColor(16, 43, 72);
    doc.setFontSize(11);
    doc.text(title, margin, y);
    y += 7;
    doc.setFontSize(10);
    doc.setTextColor(55);
    const lines = doc.splitTextToSize(text, 170);
    doc.text(lines, margin, y);
    y += lines.length * 5;
  }
  paragraph('Scope', job.scope);
  paragraph(
    'Basis of this record',
    `Prepared from the supplied quotation and the owner's confirmation on 22 December 2026. ${job.paymentDate ? 'Payment date derived using the owner-supplied rule: three days after the quotation. ' : ''}Payment channels were confirmed as bank and mobile money; the allocation and transaction references were not supplied. This is an owner-confirmed business record, not a bank-issued receipt or client-signed acceptance.`,
  );
  if (y > 272) {
    doc.addPage();
    y = 25;
  }
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text(
    'Original quotation retained in the private source library. No original file has been changed.',
    20,
    285,
  );
  doc.save(`ITZ-${job.id}-completion-payment-record.pdf`);
}
