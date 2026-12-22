import Decimal from 'decimal.js';
import { lineTotal, totals, type Workspace } from './business';
export type ReviewerRecord = {
  id: string;
  reference: string;
  kind: 'invoice' | 'quotation';
  project: string;
  date: string | null;
  currency: string;
  status: string;
  source: 'workspace' | 'historical';
  sourceReference: string | null;
  priceComplete: boolean;
  subtotal: number | null;
  discount: number | null;
  tax: number | null;
  total: number;
  paid: number | null;
  balance: number | null;
  basis: string;
  items: {
    description: string;
    specification: string;
    quantity: number;
    unit: string;
    price: number;
    amount: number;
  }[];
  payments: { date: string; amount: number }[];
};
// Every publicly exposed title is editorially reviewed. New references fail closed until reviewed.
export const reviewedTitles: Record<string, string> = {
  'Q-ITZ-2026-016': 'Sink unit and wall shelves',
  'Q-ITZ-2026-015': 'Kiosk fabrication',
  'Q-ITZ-2026-014': 'Storage compartments',
  'Q-ITZ-2026-013': 'Door repairs',
  'Q-ITZ-2026-012': 'Railing',
  'Q-ITZ-2026-011': 'Sliding gate, 10 ft × 18 ft',
  'Q-ITZ-2026-010': 'Door and window fabrication',
  'Q-ITZ-2026-009': 'Railing',
  'Q-ITZ-2026-008': 'Balustrade',
  'Q-ITZ-2026-007': 'Office rack',
  'Q-ITZ-2026-006': 'Balustrade',
  'Q-ITZ-2026-005': 'Sliding gate',
  'Q-ITZ-2026-004': 'Secure storage boxes',
  'Q-ITZ-2026-003': 'Roof structure',
  'Q-ITZ-2026-002': 'Door/window grilles, balustrades and gates',
  'Q-ITZ-2026-001': 'Repairs, finishing, balustrades and retractable washing line',
  'QUO-2026-028': 'Balustrade fabrication',
  'I-ITZ-2026-001': 'Kiosk fabrication',
  'I-ITZ-2026-002': 'Door and window fabrication',
  'I-ITZ-2026-003': 'Storage compartments',
};
export const sourcePairs: Record<string, string> = {
  'I-ITZ-2026-001': 'Q-ITZ-2026-015',
  'I-ITZ-2026-002': 'Q-ITZ-2026-010',
  'I-ITZ-2026-003': 'Q-ITZ-2026-014',
};
export function projectReviewerRecords(workspace: Workspace): ReviewerRecord[] {
  return workspace.documents.map((d) => {
    const project = reviewedTitles[d.number];
    if (!project) throw new Error('Unreviewed public document reference: ' + d.number);
    const t = totals(d),
      sourceReference = sourcePairs[d.number] || null;
    return {
      id: d.number.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      reference: d.number,
      kind: d.kind,
      project,
      date: d.issueDate,
      currency: d.currency,
      status:
        d.status === 'void'
          ? 'Void'
          : d.status === 'draft'
            ? 'Draft'
            : d.kind === 'quotation'
              ? 'Issued quotation'
              : t.paid >= t.total && t.total > 0
                ? 'Paid (recorded)'
                : t.paid > 0
                  ? 'Part paid (recorded)'
                  : 'Issued invoice',
      source: 'workspace',
      sourceReference,
      priceComplete: d.items.every((i) => i.price > 0),
      subtotal: t.subtotal,
      discount: t.discount,
      tax: t.tax,
      total: t.total,
      paid: d.kind === 'invoice' ? t.paid : null,
      balance: d.kind === 'invoice' ? t.balance : null,
      basis: sourceReference
        ? 'Reconstructed invoice; original quotation retained. Payment date follows the owner-supplied three-day rule.'
        : 'Current workspace document, presented as a reviewer copy.',
      items: d.items.map((i) => ({
        description: /^transport\b/i.test(i.description.trim())
          ? 'Transport'
          : i.description.trim(),
        specification: i.measurement.trim(),
        quantity: i.quantity,
        unit: i.unit,
        price: i.price,
        amount: lineTotal(i, d.currency),
      })),
      payments: d.payments.map((p) => ({ date: p.date, amount: p.amount })),
    };
  });
}
export function reviewerFigures(records: ReviewerRecord[]) {
  const current = records.filter((d) => d.source === 'workspace');
  const sum = (rows: ReviewerRecord[], field: 'total' | 'paid' | 'balance') =>
    rows.reduce((a, r) => a.plus(r[field] || 0), new Decimal(0)).toNumber();
  return {
    documents: current.length,
    invoices: current.filter((d) => d.kind === 'invoice').length,
    quotations: current.filter((d) => d.kind === 'quotation').length,
    currencies: [...new Set(current.map((d) => d.currency))].sort().map((currency) => {
      const active = current.filter(
        (d) => d.currency === currency && !['Draft', 'Void'].includes(d.status),
      );
      const invoices = active.filter((d) => d.kind === 'invoice'),
        quotes = active.filter((d) => d.kind === 'quotation');
      return {
        currency,
        invoiceValue: sum(invoices, 'total'),
        recordedPayments: sum(invoices, 'paid'),
        invoiceBalance: sum(invoices, 'balance'),
        quotationValue: sum(quotes, 'total'),
        pricedQuotations: quotes.filter((d) => d.priceComplete).length,
        unpricedQuotations: quotes.filter((d) => !d.priceComplete).length,
      };
    }),
  };
}
export const completedJobFigures = [
  { id: 'kiosk', title: 'Kiosk fabrication', amount: 3038000, reference: 'Q-ITZ-2026-015' },
  { id: 'storage', title: 'Storage compartments', amount: 1373000, reference: 'Q-ITZ-2026-014' },
  {
    id: 'fabrication',
    title: 'Door and window fabrication',
    amount: 10788720,
    reference: 'Q-ITZ-2026-010',
  },
  {
    id: 'namanve',
    title: 'Door and window package',
    amount: 3380000,
    reference: 'Historical door/window quotation',
  },
  {
    id: 'gazebo',
    title: 'Gazebo fabrication',
    amount: 12058200,
    reference: 'Historical gazebo quotation',
  },
] as const;
export const confirmedJobValue = completedJobFigures.reduce((sum, job) => sum + job.amount, 0);
// Owner attestation, recorded separately from the document-derived snapshot.
// It does not establish payment status for individual jobs or an exact job count.
export const ownerReviewConfirmation = {
  asOf: '2026-12-22',
  minimumCompletedWorkUgx: 100_000_000,
  minimumWorkspaceJobsCompletedPercent: 85,
} as const;
export function reviewerCash(amount: number, currency = 'UGX') {
  return `${currency} ${amount.toLocaleString('en-GB', { minimumFractionDigits: currency === 'UGX' ? 0 : 2, maximumFractionDigits: currency === 'UGX' ? 0 : 2 })}`;
}
