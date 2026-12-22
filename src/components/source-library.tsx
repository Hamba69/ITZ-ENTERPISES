'use client';
import { useEffect, useState } from 'react';
import { Download, FolderOpen, Search } from 'lucide-react';
import { importCompletedJob, type CompletedJob } from '@/lib/completed-job-import';
import { money, type Workspace } from '@/lib/business';
import { PrivateSourcePreview } from './private-source-preview';
import { WorkspaceDocumentRegister } from './workspace-document-register';
import { BrandAssetsPanel } from './brand-assets-panel';
type Source = {
  id: string;
  filename: string;
  title: string;
  summary: string;
  kind: string;
  category: string;
  bytes: number;
  publicDerivative: string | null;
  pages?: number | null;
};
export function SourceLibrary({
  workspace,
  onSave,
  onOpenDocument,
}: {
  workspace: Workspace;
  onSave: (next: Workspace) => Promise<boolean>;
  onOpenDocument: (id: string) => void;
}) {
  const [projects, setProjects] = useState<CompletedJob[]>([]),
    [posting, setPosting] = useState(''),
    [message, setMessage] = useState('');
  const [view, setView] = useState<'jobs' | 'documents' | 'media' | 'sources' | 'brand'>('jobs');
  const [sources, setSources] = useState<Source[]>([]),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState('All sources');
  async function load() {
    setLoading(true);
    setError('');
    try {
      const r = await fetch('/api/source-materials', { cache: 'no-store' });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error || 'Could not load sources.');
      setSources(b.sources);
      setProjects(b.projects || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load sources.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const visible = sources.filter(
    (s) =>
      (view !== 'media' || ['jpeg', 'mp4'].includes(s.kind)) &&
      (category === 'All sources' || s.category === category) &&
      `${s.title} ${s.filename} ${s.summary}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="source-library">
      <div className="section-heading">
        <div>
          <span className="eyebrow">SUPPLIED MATERIAL / PRIVATE ARCHIVE</span>
          <h1>Source library</h1>
          <p>Original documents and workshop media, organised for the business.</p>
        </div>
        <FolderOpen size={30} />
      </div>
      <div className="source-summary">
        <strong>46 originals preserved</strong>
        <span>
          5 quotations · 2 distinct design studies · 36 photographs · 1 video · 1 private insurance
          record
        </span>
        <p>
          All five quotation jobs are completed and paid, confirmed by the owner on 22 December
          2026. Payment channels: bank / mobile money; allocations and transaction references were
          not supplied. The owner confirmed the gazebo settled total of UGX 12,058,200.
        </p>
      </div>
      <nav className="source-view-tabs" aria-label="Source library sections">
        {[
          ['jobs', 'Completed jobs'],
          ['documents', 'Invoices & quotations'],
          ['media', 'Images & video'],
          ['sources', 'All source files'],
          ['brand', 'Brand assets'],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-pressed={view === value}
            onClick={() => {
              setView(value as typeof view);
              setCategory('All sources');
              setQuery('');
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {view === 'documents' && (
        <WorkspaceDocumentRegister workspace={workspace} onOpen={onOpenDocument} />
      )}
      {view === 'brand' && <BrandAssetsPanel />}
      {view === 'jobs' && loading && <p role="status">Loading completed-job records…</p>}
      {view === 'jobs' && (
        <section className="completed-register">
          <h2>Completed & paid projects</h2>
          <p>
            Five records curated from the supplied quotations and your confirmation. Payment dates
            follow your three-day rule where the quotation is dated. Posting prepares a new invoice
            dated today with the historical payment; existing records are checked for duplicates
            first.
          </p>
          {message && <p role="status">{message}</p>}
          <div className="source-grid">
            {projects.map((job) => {
              const posted = workspace.documents.some((d) =>
                d.notes.includes(`ITZ-ARCHIVE:${job.id}`),
              );
              return (
                <article key={job.id} className="source-card completed-card">
                  <span className="badge paid">Completed · Paid</span>
                  <h3>{job.title}</h3>
                  <strong>{money(job.quotedAmount, 'UGX')}</strong>
                  <p>
                    {job.client || 'Client name not supplied'}
                    {job.location ? ` - ${job.location}` : ''}
                  </p>
                  <p>Payment date: {job.paymentDate || 'Not supplied (undated quotation)'}</p>
                  <small>{job.reference}</small>
                  <p>{job.scope}</p>
                  <div className="actions">
                    <button
                      className="button"
                      onClick={async () => {
                        try {
                          const { exportCompletionRecord } = await import('@/lib/completion-pdf');
                          await exportCompletionRecord(job);
                        } catch {
                          setError('Could not create the PDF. Please retry.');
                        }
                      }}
                    >
                      <Download size={16} />
                      Completion & payment PDF
                    </button>
                    <a className="button" href={`/api/source-materials/${job.source}`}>
                      Original quotation
                    </a>
                  </div>
                  {job.paymentDate && job.client ? (
                    <button
                      className="button primary"
                      disabled={!!posting || posted}
                      onClick={async () => {
                        setError('');
                        setMessage('');
                        setPosting(job.id);
                        try {
                          const next = importCompletedJob(workspace, job);
                          if (await onSave(next))
                            setMessage(
                              `${job.title} posted to invoices with the owner-confirmed payment.`,
                            );
                        } catch (e) {
                          setError(
                            e instanceof Error ? e.message : 'Could not prepare the invoice.',
                          );
                        } finally {
                          setPosting('');
                        }
                      }}
                    >
                      {posted
                        ? 'Posted to workspace'
                        : posting === job.id
                          ? 'Saving...'
                          : 'Post paid invoice to workspace'}
                    </button>
                  ) : (
                    <small>
                      Kept in the completed register. A payment date
                      {!job.client ? ' and client name' : ''} is needed before posting to the
                      financial ledger.
                    </small>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
      {(view === 'sources' || view === 'media') && (
        <>
          <div className="source-controls">
            <label>
              <Search size={17} />
              <span className="sr-only">Search source library</span>
              <input
                aria-label="Search source library"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles, filenames or notes"
              />
            </label>
            <select
              aria-label="Source category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {['All sources', ...new Set(sources.map((s) => s.category))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          {loading && <p role="status">Loading private sources…</p>}
          {error && (
            <div role="alert">
              <p>{error}</p>
              <button className="button" onClick={load}>
                Retry
              </button>
            </div>
          )}
          <p className="muted" role="status">
            {!loading && !error && `${visible.length} sources shown`}
          </p>
          <div className="source-grid">
            {visible.map((s) => (
              <article key={s.id} className="source-card">
                <PrivateSourcePreview id={s.id} title={s.title} kind={s.kind} />
                <span className="badge">{s.category}</span>
                <h2>{s.title}</h2>
                <p>{s.summary}</p>
                <small>
                  {s.filename} · {Math.round(s.bytes / 1024)} KB
                  {s.pages ? ` · ${s.pages} pages` : ''}
                </small>
                {s.publicDerivative && (
                  <p className="source-public-note">
                    An optimised image is included in the public asset collection.
                  </p>
                )}
                <a className="button" href={`/api/source-materials/${s.id}`}>
                  <Download size={16} />
                  Download original
                </a>
              </article>
            ))}
          </div>
          {!loading && !error && !visible.length && (
            <p>No sources match. Try another search or category.</p>
          )}
        </>
      )}
      {view !== 'sources' && view !== 'media' && error && <p role="alert">{error}</p>}
    </section>
  );
}
