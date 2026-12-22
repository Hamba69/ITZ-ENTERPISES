import Decimal from 'decimal.js';
import {
  csv,
  currencies,
  digits,
  lineTotal,
  today,
  totals,
  type Currency,
  type Workspace,
} from './business';

export type ReportOptions = { currency: Currency; clientId?: string; from?: string; to?: string };
type PaymentRow = {
  id: string;
  documentId: string;
  documentNumber: string;
  clientName: string;
  project: string;
  date: string;
  method: string;
  reference: string;
  amount: number;
};
type WorkRow = {
  documentNumber: string;
  clientName: string;
  project: string;
  kind: string;
  issueDate: string;
  description: string;
  measurement: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gross: number;
};
type BalanceRow = {
  documentId: string;
  documentNumber: string;
  clientName: string;
  project: string;
  dueDate: string;
  total: number;
  paid: number;
  balance: number;
  daysOverdue: number;
  bucket: number;
};
export type FinancialReport = ReturnType<typeof buildReport>;
const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
const sum = (values: number[]) => values.reduce((a, v) => a.plus(v), new D(0));
function validDate(value: string) {
  const d = new Date(`${value}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(d.getTime()) ||
    d.toISOString().slice(0, 10) !== value
  )
    throw new Error('Choose valid report dates.');
  return value;
}
/** Pure projection, not authorisation. Public callers must pass only the authorised document. */
export function buildReport(workspace: Workspace, options: ReportOptions) {
  const { currency } = options;
  if (!currencies.includes(currency)) throw new Error('Choose a supported currency.');
  if (options.clientId !== undefined && !options.clientId.trim())
    throw new Error('Choose a valid client.');
  const from = options.from ? validDate(options.from) : null,
    to = validDate(options.to || today());
  if (from && from > to) throw new Error('Start date must be on or before end date.');
  const cash = (value: Decimal) => {
    const rounded = value.toDecimalPlaces(digits(currency));
    if (
      rounded
        .times(new D(10).pow(digits(currency)))
        .abs()
        .gt(Number.MAX_SAFE_INTEGER)
    )
      throw new Error('Report amount exceeds safe precision. Narrow the reporting period.');
    return rounded.toNumber();
  };
  const inPeriod = (date: string) => (!from || date >= from) && date <= to;
  const scoped = workspace.documents.filter(
    (d) => d.currency === currency && (!options.clientId || d.client.id === options.clientId),
  );
  if (new Set(scoped.map((d) => d.id)).size !== scoped.length)
    throw new Error('Duplicate document IDs prevent a reliable report.');
  const issued = scoped.filter((d) => d.status === 'issued');
  for (const d of issued) {
    validDate(d.issueDate);
    validDate(d.dueDate);
    if (new Set(d.payments.map((p) => p.id)).size !== d.payments.length)
      throw new Error(`Duplicate payment IDs on ${d.number}.`);
    for (const p of d.payments) {
      validDate(p.date);
      if (!Number.isFinite(p.amount) || p.amount < 0) throw new Error('Invalid recorded payment.');
    }
  }
  const invoices = issued.filter((d) => d.kind === 'invoice');
  const periodDocs = issued
    .filter((d) => inPeriod(d.issueDate))
    .sort((a, b) => a.issueDate.localeCompare(b.issueDate) || a.number.localeCompare(b.number));
  const payments: PaymentRow[] = invoices
    .flatMap((d) =>
      d.payments
        .filter((p) => inPeriod(p.date))
        .map((p) => ({
          ...p,
          documentId: d.id,
          documentNumber: d.number,
          clientName: d.client.name,
          project: d.project,
        })),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.documentNumber.localeCompare(b.documentNumber) ||
        a.id.localeCompare(b.id),
    );
  const work: WorkRow[] = periodDocs.flatMap((d) =>
    d.items.map((i) => ({
      documentNumber: d.number,
      clientName: d.client.name,
      project: d.project,
      kind: d.kind,
      issueDate: d.issueDate,
      description: i.description,
      measurement: i.measurement,
      quantity: i.quantity,
      unit: i.unit,
      unitPrice: i.price,
      gross: lineTotal(i, currency),
    })),
  );
  const balances: BalanceRow[] = invoices
    .filter((d) => d.issueDate <= to)
    .map((d) => {
      const total = totals(d).total,
        paid = cash(sum(d.payments.filter((p) => p.date <= to).map((p) => p.amount)));
      const daysOverdue = Math.max(
        0,
        Math.floor(
          (Date.parse(to + 'T00:00:00Z') - Date.parse(d.dueDate + 'T00:00:00Z')) / 86400000,
        ),
      );
      return {
        documentId: d.id,
        documentNumber: d.number,
        clientName: d.client.name,
        project: d.project,
        dueDate: d.dueDate,
        total,
        paid,
        balance: cash(D.max(new D(total).minus(paid), 0)),
        daysOverdue,
        bucket:
          daysOverdue === 0
            ? 0
            : daysOverdue <= 30
              ? 1
              : daysOverdue <= 60
                ? 2
                : daysOverdue <= 90
                  ? 3
                  : 4,
      };
    })
    .sort(
      (a, b) => b.daysOverdue - a.daysOverdue || a.documentNumber.localeCompare(b.documentNumber),
    );
  const expenses = options.clientId
    ? []
    : workspace.expenses
        .filter((e) => e.currency === currency && inPeriod(validDate(e.date)))
        .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const received = cash(sum(payments.map((p) => p.amount))),
    spent = cash(sum(expenses.map((e) => e.amount)));
  const aging = ['Current', '1–30 days', '31–60 days', '61–90 days', 'Over 90 days'].map(
    (label, index) => ({
      label,
      amount: cash(sum(balances.filter((b) => b.bucket === index).map((b) => b.balance))),
      count: balances.filter((b) => b.bucket === index && b.balance > 0).length,
    }),
  );
  const overdue = balances.filter((b) => b.daysOverdue > 0 && b.balance > 0);
  return {
    currency,
    clientId: options.clientId || null,
    clientName: options.clientId
      ? workspace.clients.find((c) => c.id === options.clientId)?.name ||
        scoped[0]?.client.name ||
        'Selected client'
      : null,
    period: { from, to },
    basis: 'Cut-off calculations use current document revisions, not a historical ledger.',
    summary: {
      invoiced: cash(
        sum(periodDocs.filter((d) => d.kind === 'invoice').map((d) => totals(d).total)),
      ),
      quoted: cash(
        sum(periodDocs.filter((d) => d.kind === 'quotation').map((d) => totals(d).total)),
      ),
      received,
      expenses: options.clientId ? null : spent,
      net: options.clientId ? null : cash(new D(received).minus(spent)),
      outstanding: cash(sum(balances.map((b) => b.balance))),
      overdue: cash(sum(overdue.map((b) => b.balance))),
      opening: from
        ? cash(
            sum(
              invoices
                .filter((d) => d.issueDate < from)
                .map((d) =>
                  cash(
                    D.max(
                      new D(totals(d).total).minus(
                        sum(d.payments.filter((p) => p.date < from).map((p) => p.amount)),
                      ),
                      0,
                    ),
                  ),
                ),
            ),
          )
        : null,
    },
    payments,
    work,
    balances,
    expenses,
    aging,
    documents: periodDocs.map((d) => ({
      number: d.number,
      kind: d.kind,
      project: d.project,
      issueDate: d.issueDate,
      dueDate: d.dueDate,
      ...totals({ ...d, payments: d.payments.filter((p) => p.date <= to) }),
      notes: d.notes,
      measurements: d.measurementPosition === 'hidden' ? [] : d.measurements,
    })),
    facts: [
      ...(overdue.length
        ? [
            `Follow up ${overdue.length} overdue invoice${overdue.length === 1 ? '' : 's'}; the oldest is ${overdue[0].daysOverdue} days past due.`,
          ]
        : ['No overdue balances at this cut-off.']),
      ...(payments.filter((p) => !p.reference.trim()).length
        ? [
            `${payments.filter((p) => !p.reference.trim()).length} payment record(s) have no reference. Add references to make reconciliation easier.`,
          ]
        : []),
    ],
    notes: [
      'Invoice and quotation values follow issue dates; payments follow payment dates. Both date boundaries are inclusive.',
      'Receivables include earlier issued invoices and exclude payments after the cut-off. Drafts and void documents are excluded.',
      'Work rows describe invoiced or quoted scope; they do not confirm fabrication, delivery or completion.',
      'Line values are before document discount and tax. Invoice totals include those adjustments.',
      options.clientId
        ? 'Unattributed business expenses are excluded from client reports.'
        : 'Net cash movement means recorded payments less paid expenses, not statutory profit or reconciled bank cash.',
    ],
  };
}

export type ReportSection = 'summary' | 'work' | 'payments' | 'balances' | 'expenses';
export function reportRows(report: FinancialReport, section: ReportSection): (string | number)[][] {
  const scope = report.clientName || 'All clients',
    start = report.period.from || 'All earlier dates',
    end = report.period.to;
  if (section === 'payments')
    return [
      [
        'Payment date',
        'Invoice',
        'Client',
        'Project',
        'Method',
        'Reference',
        'Amount',
        'Currency',
        'Period start',
        'Period end',
      ],
      ...report.payments.map((p) => [
        p.date,
        p.documentNumber,
        p.clientName,
        p.project,
        p.method,
        p.reference,
        p.amount,
        report.currency,
        start,
        end,
      ]),
    ];
  if (section === 'work')
    return [
      [
        'Document',
        'Kind',
        'Client',
        'Project',
        'Issue date',
        'Work / item',
        'Specification',
        'Quantity',
        'Unit',
        'Unit price',
        'Line value before discount and tax',
        'Currency',
      ],
      ...report.work.map((w) => [
        w.documentNumber,
        w.kind,
        w.clientName,
        w.project,
        w.issueDate,
        w.description,
        w.measurement,
        w.quantity,
        w.unit,
        w.unitPrice,
        w.gross,
        report.currency,
      ]),
    ];
  if (section === 'balances')
    return [
      [
        'Invoice',
        'Client',
        'Project',
        'Due date',
        'Total',
        'Paid through cut-off',
        'Balance',
        'Days overdue',
        'Currency',
        'Cut-off',
      ],
      ...report.balances.map((b) => [
        b.documentNumber,
        b.clientName,
        b.project,
        b.dueDate,
        b.total,
        b.paid,
        b.balance,
        b.daysOverdue,
        report.currency,
        end,
      ]),
    ];
  if (section === 'expenses')
    return [
      ['Date', 'Description', 'Vendor', 'Category', 'Reference', 'Amount', 'Currency'],
      ...report.expenses.map((e) => [
        e.date,
        e.description,
        e.vendor,
        e.category,
        e.reference,
        e.amount,
        report.currency,
      ]),
    ];
  return [
    ['Metric', 'Value', 'Currency', 'Client', 'From', 'Through'],
    ...Object.entries(report.summary)
      .filter(([, v]) => v !== null)
      .map(([k, v]) => [k, v!, report.currency, scope, start, end]),
    ...report.aging.map((a) => [
      `Ageing: ${a.label}`,
      a.amount,
      report.currency,
      scope,
      start,
      end,
    ]),
    ['Basis', report.basis, '', '', '', ''],
    ...report.notes.map((n) => ['Note', n, '', '', '', '']),
  ];
}
export function reportCsv(report: FinancialReport, section: ReportSection) {
  const rows = reportRows(report, section);
  // Guard leading whitespace as well as a literal formula prefix in imported names/notes.
  return csv(
    rows.map((row, index) =>
      [...row, index === 0 ? 'Report basis' : report.basis].map((v) =>
        typeof v === 'string' && (/^[\t\r\n]/.test(v) || /^\s*[=+@-]/.test(v)) ? `'${v}` : v,
      ),
    ),
  );
}
