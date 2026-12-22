'use client';
import { useState } from 'react';
import { money, totals, statusOf, type Workspace } from '@/lib/business';
export function WorkspaceDocumentRegister({
  workspace,
  onOpen,
}: {
  workspace: Workspace;
  onOpen: (id: string) => void;
}) {
  const [query, setQuery] = useState(''),
    [kind, setKind] = useState('all');
  const visible = workspace.documents.filter(
    (d) =>
      (kind === 'all' || d.kind === kind) &&
      `${d.number} ${d.project} ${d.client.name}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="workspace-document-register">
      <h2>All invoices & quotations</h2>
      <p>
        Every current workspace document, including original quotations and reconstructed invoices.
        Open a record to view, download or manage its supporting files.
      </p>
      <div className="source-controls">
        <input
          aria-label="Search workspace documents"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Reference, project or client"
        />
        <select
          aria-label="Workspace document type"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="all">All types</option>
          <option value="invoice">Invoices</option>
          <option value="quotation">Quotations</option>
        </select>
      </div>
      <p role="status">
        {visible.length} of {workspace.documents.length} workspace documents
      </p>
      <div className="source-grid">
        {visible.map((d) => (
          <article className="source-card" key={d.id}>
            <span className="badge">
              {d.kind} · {statusOf(d)}
            </span>
            <h3>{d.number}</h3>
            <p>{d.project || d.kind}</p>
            <p>{d.client.name}</p>
            <strong>{money(totals(d).total, d.currency)}</strong>
            <small>Issued {d.issueDate}</small>
            <button className="button" onClick={() => onOpen(d.id)}>
              Open {d.number}
            </button>
          </article>
        ))}
      </div>
      {!visible.length && <p>No documents match this search.</p>}
    </section>
  );
}
