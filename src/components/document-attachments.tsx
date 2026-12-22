'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Paperclip, Upload } from 'lucide-react';
import { ATTACHMENT_LIMIT, type Attachment } from '@/lib/attachments';
export function DocumentAttachments({
  documentId,
  token,
  invoice = true,
}: {
  documentId: string;
  token?: string;
  invoice?: boolean;
}) {
  const [items, setItems] = useState<Attachment[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const headers = useCallback(
    (): Record<string, string> => (token ? { 'x-client-token': token } : {}),
    [token],
  );
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await fetch(`/api/attachments?document=${encodeURIComponent(documentId)}`, {
        headers: headers(),
        cache: 'no-store',
      });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error);
      setItems(b.attachments);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load attachments.');
    } finally {
      setLoading(false);
    }
  }, [documentId, headers]);
  useEffect(() => {
    void load();
  }, [load]);
  async function download(item: Attachment) {
    setError('');
    try {
      const r = await fetch(`/api/attachments/${item.id}`, {
        headers: headers(),
        cache: 'no-store',
      });
      if (!r.ok) throw new Error('File unavailable. Refresh the page and retry.');
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = item.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Download failed.');
    }
  }
  async function review(item: Attachment, status: Attachment['status'], note: string) {
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/attachments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status, note }),
      });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error);
      await load();
      setNotice('Review saved. Recorded payments are unchanged.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Review failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="attachment-panel" aria-label="Supporting documents">
      <div className="attachment-heading">
        <Paperclip size={23} />
        <div>
          <h2>{invoice ? 'Payment evidence & documents' : 'Supporting documents'}</h2>
          <p>
            Upload an external receipt or project document. Payment evidence is reviewed separately
            from recorded payments.
          </p>
        </div>
      </div>
      <form
        className="attachment-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setError('');
          setNotice('');
          const form = e.currentTarget;
          const data = new FormData(form);
          const file = data.get('file');
          if (!(file instanceof File) || !file.size || file.size > ATTACHMENT_LIMIT) {
            setError('Choose a file up to 3 MB.');
            return;
          }
          data.set('document', documentId);
          setBusy(true);
          try {
            const r = await fetch('/api/attachments', {
              method: 'POST',
              headers: headers(),
              body: data,
            });
            const b = await r.json();
            if (!r.ok) throw new Error(b.error);
            form.reset();
            await load();
            setNotice(
              'Document uploaded and awaiting review. The invoice balance has not changed.',
            );
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : 'Upload failed. Your file selection has been kept for retry.',
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          File
          <input
            ref={fileInput}
            type="file"
            name="file"
            required
            accept="application/pdf,image/jpeg,image/png,image/webp"
            disabled={busy}
          />
          <small>PDF, JPG, PNG or WebP · Maximum 3 MB</small>
        </label>
        <label>
          Document type
          <select
            name="kind"
            defaultValue={invoice ? 'payment_proof' : 'external_document'}
            disabled={busy}
          >
            {invoice && <option value="payment_proof">Payment receipt / proof</option>}
            <option value="external_document">Other supporting document</option>
          </select>
        </label>
        {!token && (
          <label>
            Who can see it?
            <select name="visibility" defaultValue="internal" disabled={busy}>
              <option value="internal">Administrators only</option>
              <option value="client">Administrators and this client</option>
            </select>
          </label>
        )}
        <button className="button primary" disabled={busy || loading}>
          <Upload size={16} />
          {busy ? 'Working…' : 'Upload document'}
        </button>
      </form>
      {error && (
        <div className="attachment-error" role="alert">
          <p>{error}</p>
          <button type="button" className="button" onClick={load} disabled={busy}>
            Refresh documents
          </button>
        </div>
      )}
      {notice && (
        <p className="attachment-notice" role="status">
          {notice}
        </p>
      )}
      {loading && <p role="status">Loading documents…</p>}
      {!loading && !error && !items.length && (
        <p className="attachment-empty">
          No supporting documents yet. Add a receipt or file to keep it with this project.
        </p>
      )}
      <ul className="attachment-list">
        {items.map((item) => (
          <li key={item.id}>
            <div>
              <strong>{item.filename}</strong>
              <p>
                {item.kind === 'payment_proof' ? 'Payment evidence' : 'Supporting document'} ·{' '}
                {Math.ceil(item.bytes / 1024)} KB ·{' '}
                {item.uploaded_by === 'client' ? 'Client upload' : 'Team upload'}
              </p>
              <small>
                {new Date(item.created_at).toLocaleDateString('en-GB', {
                  timeZone: 'Africa/Nairobi',
                })}{' '}
                ·{' '}
                {item.status === 'reviewed'
                  ? 'Reviewed'
                  : item.status === 'rejected'
                    ? 'Rejected'
                    : 'Awaiting review'}
                {!token &&
                  ` · ${item.visibility === 'internal' ? 'Admin only' : 'Shared with client'}`}
              </small>
              {item.review_note && <p>Review note: {item.review_note}</p>}
            </div>
            <button className="button" onClick={() => download(item)}>
              <Download size={16} />
              Download
            </button>
            {!token && (
              <form
                className="attachment-review"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void review(item, f.get('status') as Attachment['status'], String(f.get('note')));
                }}
              >
                <label>
                  Review status
                  <select name="status" defaultValue={item.status}>
                    <option value="pending">Awaiting review</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </label>
                <label>
                  Review note
                  <input
                    name="note"
                    maxLength={500}
                    defaultValue={item.review_note}
                    placeholder="Optional note visible with the document"
                  />
                </label>
                <button className="button" disabled={busy}>
                  Save review
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      <p className="attachment-footnote">
        An uploaded file is supporting evidence. Only the team’s separate payment entry updates the
        balance. Downloads may contain untrusted content; open files only from a source you
        recognise.
      </p>
    </section>
  );
}
