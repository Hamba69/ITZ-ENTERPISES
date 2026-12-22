'use client';
import { useEffect, useRef, useState } from 'react';
import snapshot from '@/data/reviewer-snapshot.json';
import { reviewerCash, type ReviewerRecord } from '@/lib/reviewer-records';
import { csv, downloadFile } from '@/lib/business';
export function ReviewerRegister() {
  const records = snapshot.records as ReviewerRecord[];
  const [query, setQuery] = useState(''),
    [kind, setKind] = useState('all'),
    [selected, setSelected] = useState<ReviewerRecord | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (selected) dialog.current?.showModal();
    else {
      dialog.current?.close();
      trigger.current?.focus();
    }
  }, [selected]);
  const visible = records.filter(
    (d) =>
      (kind === 'all' || d.kind === kind || (kind === 'historical' && d.source === 'historical')) &&
      `${d.reference} ${d.project}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="site-section" id="documents">
      <div className="site-heading">
        <div>
          <p className="site-kicker">The supporting records</p>
          <h2>
            Every document.
            <br />
            One clear register.
          </h2>
        </div>
        <p>
          {snapshot.figures.documents} workspace documents and{' '}
          {records.length - snapshot.figures.documents} historical quotations. Reviewer copies
          retain the financial scope and omit private client and banking details. The three workspace
          invoices record {reviewerCash(snapshot.figures.currencies[0].recordedPayments)} in
          payments; each document&apos;s recorded status appears in the register.
        </p>
      </div>
      <div className="site-register-controls">
        <label>
          Find a document
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reference or project"
          />
        </label>
        <label>
          Document type
          <select aria-label="Document type" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">All documents</option>
            <option value="invoice">Invoices</option>
            <option value="quotation">Quotations</option>
            <option value="historical">Historical quotations</option>
          </select>
        </label>
        <a className="site-button secondary" href="/api/reviewer-documents/all">
          Download all PDF copies
        </a>
        <button
          className="site-button secondary"
          onClick={() =>
            downloadFile(
              'ITZ-reviewer-register.csv',
              csv([
                [
                  'Reference',
                  'Type',
                  'Project',
                  'Date',
                  'Currency',
                  'Value',
                  'Status',
                  'Source',
                  'Related quotation',
                ],
                ...records.map((d) => [
                  d.reference,
                  d.kind,
                  d.project,
                  d.date || '',
                  d.currency,
                  d.priceComplete ? d.total : '',
                  d.priceComplete ? d.status : 'Unpriced schedule',
                  d.source,
                  d.sourceReference || '',
                ]),
              ]),
              'text/csv',
            )
          }
        >
          Download register CSV
        </button>
      </div>
      <p className="site-result-count" role="status">
        {visible.length} of {records.length} documents · Snapshot {snapshot.asOf}
      </p>
      <div
        className="site-table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Invoice and quotation register"
      >
        <table className="site-table">
          <caption className="site-sr-only">
            All invoices and quotations available as redacted reviewer copies
          </caption>
          <thead>
            <tr>
              <th scope="col">Reference / date</th>
              <th scope="col">Project</th>
              <th scope="col">Value</th>
              <th scope="col">Record basis</th>
              <th scope="col">Access</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>{d.reference}</strong>
                  <small>{d.date || 'Date not supplied'}</small>
                </td>
                <td>
                  {d.project}
                  <small>
                    {d.kind === 'invoice' ? 'Invoice' : 'Quotation'}
                    {d.sourceReference ? ` · From ${d.sourceReference}` : ''}
                  </small>
                </td>
                <td className="site-number">
                  {d.priceComplete ? (
                    reviewerCash(d.total, d.currency)
                  ) : (
                    <span aria-label="Value not entered">—</span>
                  )}
                </td>
                <td>
                  <span className="site-status">
                    {d.priceComplete ? d.status : 'Unpriced schedule'}
                  </span>
                  <small>
                    {d.source === 'historical' ? 'Historical source' : 'Workspace snapshot'}
                  </small>
                </td>
                <td>
                  <button
                    className="site-text-button"
                    onClick={(e) => {
                      trigger.current = e.currentTarget;
                      setSelected(d);
                    }}
                    aria-label={`View ${d.reference}`}
                  >
                    View details
                  </button>
                  <a
                    href={`/api/reviewer-documents/${d.id}`}
                    aria-label={`Download reviewer copy of ${d.reference}`}
                  >
                    PDF copy
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && (
          <p className="site-note">No documents match. Try another project name or reference.</p>
        )}
      </div>
      <p className="site-note">
        The three invoices correspond to quotations already in this register. Their values must not
        be added to quotation values as extra sales. The historical quotations sit outside the
        platform ledger. One workspace schedule has no entered prices; its value is left unanswered.
      </p>
      <dialog
        ref={dialog}
        className="site-document-dialog"
        aria-label="Reviewer document details"
        onCancel={() => setSelected(null)}
      >
        <button className="site-button secondary" onClick={() => setSelected(null)}>
          Close document
        </button>
        {selected && (
          <>
            <p className="site-kicker">{selected.kind} · Reviewer copy</p>
            <h2>{selected.project}</h2>
            <p>
              {selected.reference} · {selected.date || 'Date not supplied'}
            </p>
            <p className="site-note">{selected.basis}</p>
            {selected.items.length > 0 && (
              <div
                className="site-table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Document line items"
              >
                <table className="site-table">
                  <thead>
                    <tr>
                      <th scope="col">Description</th>
                      <th scope="col">Quantity</th>
                      <th scope="col">Unit price</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.items.map((i, n) => (
                      <tr key={n}>
                        <td>
                          {i.description}
                          <small>{i.specification}</small>
                        </td>
                        <td>
                          {i.quantity} {i.unit}
                        </td>
                        <td>
                          {selected.priceComplete ? reviewerCash(i.price, selected.currency) : '—'}
                        </td>
                        <td>
                          {selected.priceComplete ? reviewerCash(i.amount, selected.currency) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="site-document-total">
              Document value:{' '}
              {selected.priceComplete
                ? reviewerCash(selected.total, selected.currency)
                : 'Not entered'}
            </p>
            {selected.kind === 'invoice' && (
              <p>
                Recorded payments: {reviewerCash(selected.paid || 0, selected.currency)} · Recorded
                balance: {reviewerCash(selected.balance || 0, selected.currency)}
              </p>
            )}
            <a className="site-button" href={`/api/reviewer-documents/${selected.id}`}>
              Download this reviewer copy
            </a>
          </>
        )}
      </dialog>
    </section>
  );
}
