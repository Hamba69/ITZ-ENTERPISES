'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  currencies,
  downloadFile,
  emptyWorkspace,
  money,
  today,
  type Invoice,
  type Workspace,
} from '@/lib/business';
import {
  buildReport,
  reportCsv,
  reportRows,
  type FinancialReport,
  type ReportSection,
} from '@/lib/reports';
import { Empty, Field, SectionTitle, Stat } from './ui';

function downloadCsv(report: FinancialReport, section: ReportSection) {
  downloadFile(
    `ITZ-${(report.clientName || 'business').replace(/[^A-Za-z0-9_-]/g, '-')}-${section}-${report.currency}-${report.period.to}.csv`,
    reportCsv(report, section),
    'text/csv;charset=utf-8',
  );
}
function Downloads({ report, client = false }: { report: FinancialReport; client?: boolean }) {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function pdf(section: ReportSection | 'all') {
    setBusy(true);
    setError('');
    try {
      (await import('@/lib/report-pdf')).exportReportPdf(report, section);
    } catch {
      setError('Could not generate the PDF. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="report-downloads">
        <button className="button primary" disabled={busy} onClick={() => void pdf('all')}>
          <Download size={16} /> Download report PDF
        </button>
        {client && (
          <>
            <button className="button" disabled={busy} onClick={() => void pdf('work')}>
              Download work report PDF
            </button>
            <button className="button" disabled={busy} onClick={() => void pdf('payments')}>
              Download payment report PDF
            </button>
          </>
        )}
        {(
          [
            'summary',
            'work',
            'payments',
            'balances',
            ...(report.clientId ? [] : ['expenses']),
          ] as ReportSection[]
        ).map((s) => (
          <button className="button" key={s} onClick={() => downloadCsv(report, s)}>
            Export {s} CSV
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}
export function ClientReportDownloads({ document }: { document: Invoice }) {
  // The caller supplies the existing allowlisted bearer-link snapshot only.
  const report = buildReport(
    { ...emptyWorkspace(), clients: [document.client], documents: [document] },
    { currency: document.currency, clientId: document.client.id },
  );
  return (
    <section className="cp-section">
      <p className="cp-kicker">YOUR WORK & PAYMENTS</p>
      <h2>Download your reports</h2>
      <p>
        Work scope, measurement schedules and recorded payments for {document.number}. This link
        covers this document only.
      </p>
      <Downloads report={report} client />
      <p>{report.basis}</p>
    </section>
  );
}

export function ReportCentre({
  workspace,
  clientId,
  onClientChange,
  onDocument,
  extra,
}: {
  workspace: Workspace;
  clientId: string;
  onClientChange: (id: string) => void;
  onDocument: (id: string) => void;
  extra?: React.ReactNode;
}) {
  const [currency, setCurrency] = useState(workspace.company.currency),
    [from, setFrom] = useState(''),
    [to, setTo] = useState(today),
    [section, setSection] = useState<ReportSection>('balances');
  const clients = useMemo(() => {
    const map = new Map(workspace.clients.map((c) => [c.id, c.name]));
    for (const d of workspace.documents)
      if (!map.has(d.client.id)) map.set(d.client.id, d.client.name);
    return [...map].sort((a, b) => a[1].localeCompare(b[1]));
  }, [workspace]);
  let report: FinancialReport | null = null,
    error = '';
  try {
    if (!to) throw new Error('Choose a cut-off date.');
    report = buildReport(workspace, {
      currency,
      clientId: clientId || undefined,
      from: from || undefined,
      to,
    });
  } catch (e) {
    error = e instanceof Error ? e.message : 'Check the report filters.';
  }
  const rows = report ? reportRows(report, section) : [];
  return (
    <>
      <SectionTitle
        eyebrow="WORK, PAYMENTS & FOLLOW-UPS"
        title="Follow the money."
        description="A clear record for each client, date range and currency."
        actions={extra}
      />
      <div className="panel report-filters">
        <Field label="Report client">
          <select
            aria-label="Report client"
            value={clientId}
            onChange={(e) => {
              onClientChange(e.target.value);
              if (section === 'expenses') setSection('balances');
            }}
          >
            <option value="">All clients</option>
            {clients.map(([id, name]) => (
              <option key={id} value={id}>
                {name} · {id.slice(-6)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Report currency">
          <select
            aria-label="Report currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as typeof currency)}
          >
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Period from">
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Through / cut-off">
          <input
            type="date"
            value={to}
            max={today()}
            min={from}
            required
            onChange={(e) => setTo(e.target.value)}
          />
        </Field>
        <button
          className="button"
          onClick={() => {
            setFrom('');
            setTo(today());
          }}
        >
          All dates
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {report && (
        <>
          <div className="stats-grid">
            <Stat
              label="Cash received"
              value={money(report.summary.received, currency)}
              detail="Payments dated in the selected period"
              accent
            />
            <Stat
              label="Invoiced"
              value={money(report.summary.invoiced, currency)}
              detail="Issued invoices dated in the period"
            />
            <Stat
              label="Receivables"
              value={money(report.summary.outstanding, currency)}
              detail={`Unpaid at ${to}; includes older invoices`}
            />
            <Stat
              label="Overdue"
              value={money(report.summary.overdue, currency)}
              detail="Unpaid after the invoice due date"
            />
          </div>
          <Downloads report={report} />
          <div className="reports-grid">
            <section className="panel report-panel">
              <h2>Receivables ageing</h2>
              <p className="muted">
                {currency} · at {to}
              </p>
              {report.aging.map((a) => (
                <div className="category-row" key={a.label}>
                  <div>
                    <span>
                      {a.label} · {a.count} invoice(s)
                    </span>
                    <strong>{money(a.amount, currency)}</strong>
                  </div>
                  <div className="meter">
                    <span
                      style={{
                        width: `${report.summary.outstanding ? (a.amount / report.summary.outstanding) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </section>
            <section className="panel report-panel">
              <h2>Needs a follow-up</h2>
              {report.facts.map((f) => (
                <p key={f}>{f}</p>
              ))}
              {report.summary.net !== null && (
                <>
                  <p className="muted">
                    Paid expenses: <strong>{money(report.summary.expenses!, currency)}</strong>
                  </p>
                  <p>
                    Net recorded cash movement:{' '}
                    <strong>{money(report.summary.net, currency)}</strong>
                  </p>
                </>
              )}
              <p className="muted">
                Quotes in period: {money(report.summary.quoted, currency)}. Quotes are excluded from
                receivables.
              </p>
              {report.summary.opening !== null && (
                <p className="muted">
                  Receivables before {from}: {money(report.summary.opening, currency)}
                </p>
              )}
            </section>
          </div>
          <section className="panel">
            <div className="list-toolbar">
              <h2>Report detail</h2>
              <Field label="Report detail">
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value as ReportSection)}
                >
                  <option value="balances">Invoice balances</option>
                  <option value="work">Work scope</option>
                  <option value="payments">Payments</option>
                  {!clientId && <option value="expenses">Expenses</option>}
                </select>
              </Field>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    {rows[0].map((h, i) => (
                      <th key={i}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(1).map((row, i) => (
                    <tr key={i}>
                      {row.map((v, j) => (
                        <td key={j}>
                          {section === 'balances' && j === 0 ? (
                            <button
                              className="text-button"
                              onClick={() => onDocument(report!.balances[i].documentId)}
                            >
                              {v}
                            </button>
                          ) : typeof v === 'number' ? (
                            v.toLocaleString('en-GB', { maximumFractionDigits: 2 })
                          ) : (
                            v
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length <= 1 && (
              <Empty
                title="No records in this selection"
                description="Choose another client, currency or period. Earlier invoices can still appear under invoice balances."
              />
            )}
          </section>
          <div className="report-footnote">
            <p>{report.basis}</p>
            {report.notes.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        </>
      )}
    </>
  );
}
