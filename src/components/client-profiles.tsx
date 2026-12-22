'use client';
import { useState } from 'react';
import { ArrowUpRight, Download, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  formatDate,
  money,
  statusOf,
  totals,
  type Client,
  type Invoice,
  type Workspace,
} from '@/lib/business';
import { addClientProfiles, profileCandidates } from '@/lib/client-profiles';
import { Empty, Modal } from './ui';

export function ClientProfiles({
  workspace,
  query,
  onSave,
  onEdit,
  onInvoice,
  onReport,
  onDesign,
  onDocument,
}: {
  workspace: Workspace;
  query: string;
  onSave: (w: Workspace) => Promise<boolean>;
  onEdit: (c: Client) => void;
  onInvoice: (c: Client) => void;
  onReport: (id: string) => void;
  onDesign: (c: Client) => void;
  onDocument: (doc: Invoice) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selected = workspace.clients.find((c) => c.id === selectedId);
  const { candidates, conflicts } = profileCandidates(workspace);
  const clients = workspace.clients.filter((c) =>
    `${c.name} ${c.email} ${c.phone} ${c.address}`.toLowerCase().includes(query.toLowerCase()),
  );
  async function add(ids: string[]) {
    setBusy(true);
    setError('');
    try {
      if (!(await onSave(addClientProfiles(workspace, ids))))
        setError(
          'Profiles were not saved. Retry after resolving the workspace connection or version conflict.',
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {candidates.length > 0 && (
        <section className="profile-setup" aria-label="Client profile setup">
          <div>
            <p className="eyebrow">READY TO ORGANISE</p>
            <h3>Set up your client profiles</h3>
            <p>
              Review these names and saved document details, then add them to your shared client
              book.
            </p>
          </div>
          <div className="profile-candidates">
            {candidates.map(({ client, source }) => (
              <div key={client.id}>
                <span>
                  <strong>{client.name}</strong>
                  <small>{source}</small>
                </span>
                <button className="button" disabled={busy} onClick={() => void add([client.id])}>
                  <Plus size={14} /> Add {client.name}
                </button>
              </div>
            ))}
          </div>
          {candidates.length > 1 && (
            <button
              className="button primary"
              disabled={busy}
              onClick={() => void add(candidates.map((c) => c.client.id))}
            >
              {busy ? 'Saving…' : 'Add all listed profiles'}
            </button>
          )}
        </section>
      )}
      {conflicts.map((text) => (
        <p className="error profile-message" key={text}>
          {text}
        </p>
      ))}
      {error && (
        <p className="error profile-message" role="alert">
          {error}
        </p>
      )}
      <div className="client-grid">
        {clients.map((c) => {
          const docs = workspace.documents.filter((d) => d.client.id === c.id);
          return (
            <article className="client-card" key={c.id}>
              <div className="client-head">
                <span className="client-avatar">{c.name.slice(0, 2).toUpperCase()}</span>
                <button
                  className="icon-button"
                  aria-label={`Edit ${c.name}`}
                  onClick={() => onEdit(c)}
                >
                  <Pencil size={16} />
                </button>
              </div>
              <h3>
                <button className="profile-name" onClick={() => setSelectedId(c.id)}>
                  {c.name}
                  <ArrowUpRight size={16} />
                </button>
              </h3>
              <p>{c.email || 'No email added'}</p>
              <p>{c.phone || 'No phone added'}</p>
              <p className="muted preserve">{c.address || 'No address added'}</p>
              <div className="client-foot">
                <span>{docs.length} documents</span>
                <button className="text-button" onClick={() => setSelectedId(c.id)}>
                  Open profile
                </button>
                <button className="text-button" onClick={() => onInvoice(c)}>
                  Create invoice <ArrowUpRight size={14} />
                </button>
                <button
                  className="icon-button danger"
                  aria-label={`Delete ${c.name}`}
                  disabled={busy}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        'Remove this client from your book? Existing documents and design links are retained. Revoke design links separately in Client Lab.',
                      )
                    )
                      return;
                    setBusy(true);
                    try {
                      await onSave({
                        ...workspace,
                        clients: workspace.clients.filter((x) => x.id !== c.id),
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          );
        })}
        {!clients.length && (
          <Empty
            title="No saved clients here yet"
            description="Add a suggested profile, add a client, or adjust your search."
          />
        )}
      </div>
      {selected && (
        <Modal title={selected.name} wide onClose={() => setSelectedId(null)}>
          <div className="modal-body profile-detail">
            <p className="muted preserve">
              {[
                selected.email,
                selected.phone,
                selected.address,
                selected.tin && `TIN ${selected.tin}`,
              ]
                .filter(Boolean)
                .join(' · ') || 'Contact details have not been supplied.'}
            </p>
            <div className="actions">
              <button
                className="button"
                onClick={() => {
                  setSelectedId(null);
                  onEdit(selected);
                }}
              >
                Edit profile
              </button>
              <button
                className="button primary"
                onClick={() => {
                  setSelectedId(null);
                  onDesign(selected);
                }}
              >
                Create a design space
              </button>
              <button
                className="button"
                onClick={() => {
                  setSelectedId(null);
                  onReport(selected.id);
                }}
              >
                <Download size={16} /> Work & payment reports
              </button>
            </div>
            <p className="muted">
              Documents below belong to this client ID. Share each issued document or published
              design through its private link.
            </p>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Document / project</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Total</th>
                    <th>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {workspace.documents
                    .filter((d) => d.client.id === selected.id)
                    .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
                    .map((d) => (
                      <tr key={d.id}>
                        <td>
                          <button
                            className="text-button"
                            onClick={() => {
                              setSelectedId(null);
                              onDocument(d);
                            }}
                          >
                            {d.number}
                          </button>
                          <small className="profile-block">
                            {d.project || d.items[0]?.description}
                          </small>
                        </td>
                        <td>{formatDate(d.issueDate)}</td>
                        <td>{statusOf(d)}</td>
                        <td>{money(totals(d).total, d.currency)}</td>
                        <td>
                          {d.kind === 'invoice' && d.status === 'issued'
                            ? money(totals(d).balance, d.currency)
                            : '—'}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {!workspace.documents.some((d) => d.client.id === selected.id) && (
              <Empty
                title="Ready for the first project"
                description="Create a design, quotation or invoice for this client."
              />
            )}
            <div className="actions">
              <button
                className="button"
                onClick={() => {
                  setSelectedId(null);
                  onInvoice(selected);
                }}
              >
                Create invoice
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
