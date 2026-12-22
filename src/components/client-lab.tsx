'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  FlaskConical,
  Link2,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  conceptNotice,
  labDesignSchema,
  labFieldLabels,
  labFields,
  labTemplates,
  newLabDesign,
  type LabDesign,
  type LabRecord,
  type LabRevision,
  type LabSubmission,
} from '@/lib/client-lab';
import { LabChanges, LabPreview, LabSpecControls, LabFormField as Field } from './lab-design';
import { Empty, Modal, SectionTitle } from './ui';
import { announceSharedChange, useSharedRefresh } from '@/lib/shared-refresh';

export function ClientLab({
  clients,
  initialRecipient = '',
  onDirtyChange,
}: {
  clients: { id: string; name: string }[];
  initialRecipient?: string;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [labs, setLabs] = useState<LabRecord[]>([]);
  const [selected, setSelected] = useState<LabRecord | null>(null);
  const [draft, setDraft] = useState<LabDesign>(newLabDesign);
  const [notes, setNotes] = useState('');
  const [submissions, setSubmissions] = useState<LabSubmission[]>([]);
  const [revisions, setRevisions] = useState<LabRevision[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshError, setRefreshError] = useState('');
  const [notice, setNotice] = useState('');
  const [createOpen, setCreateOpen] = useState(!!initialRecipient);
  const [recipient, setRecipient] = useState(initialRecipient);
  const [template, setTemplate] = useState<LabDesign['template']>('sliding-window');
  const [archived, setArchived] = useState(false);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [review, setReview] = useState<LabSubmission | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewStatus, setReviewStatus] = useState<LabSubmission['status']>('reviewed');
  const [remoteChanged, setRemoteChanged] = useState(false);
  const tags = useRef(new Map<string, string>());
  const requestSequence = useRef(0);
  const dirty =
    !!selected &&
    (JSON.stringify(draft) !== JSON.stringify(selected.draft) || notes !== selected.internal_notes);
  const current = useRef({ selected, dirty, busy, review, createOpen, archived });
  current.current = { selected, dirty, busy, review, createOpen, archived };
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    function leave(e: BeforeUnloadEvent) {
      if (dirty) e.preventDefault();
    }
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, [dirty]);
  async function load(
    id?: string,
    includeArchived = archived,
    background = false,
    signal?: AbortSignal,
  ) {
    const sequence = ++requestSequence.current;
    const query = new URLSearchParams();
    if (id) query.set('id', id);
    if (includeArchived) query.set('archived', '1');
    const key = query.toString();
    const tag = tags.current.get(key);
    const response = await fetch(`/api/client-lab?${query}`, {
      cache: 'no-store',
      signal,
      headers: background && tag ? { 'If-None-Match': tag } : {},
    });
    if (response.status === 304) {
      if (!signal?.aborted) setRefreshError('');
      return;
    }
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Could not load Client Lab.');
    if (signal?.aborted || sequence !== requestSequence.current) return;
    setRefreshError('');
    const updatedTag = response.headers.get('etag');
    if (updatedTag) tags.current.set(key, updatedTag);
    setLabs(body.labs);
    setSubmissions(body.submissions);
    setRevisions(body.revisions || []);
    const next = id ? body.selected || (body.labs as LabRecord[]).find((l) => l.id === id) : null;
    if (
      background &&
      (current.current.selected?.id !== id ||
        current.current.dirty ||
        current.current.review ||
        current.current.createOpen ||
        current.current.busy)
    ) {
      tags.current.delete(key);
      if (id && (!next || next.version !== current.current.selected?.version))
        setRemoteChanged(true);
      return;
    }
    setRemoteChanged(false);
    setSelected(next || null);
    if (next) {
      setDraft(next.draft);
      setNotes(next.internal_notes);
    }
  }
  useEffect(() => {
    load()
      .catch((e) => setRefreshError(e.message))
      .finally(() => setLoading(false));
  }, []); // initial cloud fetch; actions explicitly refresh
  useSharedRefresh(!loading, async (signal) => {
    if (current.current.busy) return;
    try {
      await load(current.current.selected?.id, current.current.archived, true, signal);
    } catch (e) {
      if (!signal.aborted)
        setRefreshError(e instanceof Error ? e.message : 'Could not refresh shared Lab data.');
    }
  });
  async function act(payload: Record<string, unknown>, success: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/client-lab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'The action could not be saved.');
      await load(payload.action === 'archive' ? undefined : body.id);
      announceSharedChange();
      setNotice(success);
      return true;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Connection interrupted. Your draft is still here. Reload the saved version to check whether the action completed.',
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  function mayLeave() {
    return !dirty || window.confirm('Discard unsaved Lab changes and leave this draft?');
  }
  async function choose(lab: LabRecord) {
    if (!mayLeave()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await load(lab.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open the design.');
    } finally {
      setBusy(false);
    }
  }
  async function copyLink() {
    if (!selected?.raw_token) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/lab/${selected.raw_token}`);
      setNotice('Private design link copied. Share it with the intended recipient.');
    } catch {
      setError('Clipboard access is unavailable. Select and copy the link below.');
    }
  }
  const publishedDirty =
    !!selected?.published && JSON.stringify(selected.published) !== JSON.stringify(draft);
  const shareActive =
    !!selected?.raw_token &&
    !selected.revoked_at &&
    !selected.archived_at &&
    !!selected.expires_at &&
    new Date(selected.expires_at).getTime() > Date.now();
  const target = selected ? { id: selected.id, version: selected.version } : {};
  return (
    <div className="client-lab-admin">
      <SectionTitle
        eyebrow="COLLABORATE BEFORE YOU FABRICATE"
        title="Client Lab"
        description="Give every idea a place to take shape. Prepare a concept, invite the client, and review their options."
        actions={
          <button
            className="button primary"
            disabled={busy}
            onClick={() => {
              if (mayLeave()) setCreateOpen(true);
            }}
          >
            <Plus size={17} />
            New design
          </button>
        }
      />
      {error && (
        <div className="lab-alert" role="alert">
          {error}
          <button
            type="button"
            className="lab-text-button"
            disabled={busy}
            onClick={async () => {
              if (!mayLeave()) return;
              setBusy(true);
              try {
                await load(selected?.id);
                setError('');
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not reload Client Lab.');
              } finally {
                setBusy(false);
              }
            }}
          >
            <RefreshCw size={14} />
            Reload saved Lab data
          </button>
        </div>
      )}
      {refreshError && (
        <div className="lab-alert" role="status">
          Shared Lab updates are delayed. {refreshError} Existing drafts are kept while the
          connection recovers.
        </div>
      )}
      {notice && (
        <div className="lab-notice" role="status">
          <Check size={17} />
          {notice}
        </div>
      )}
      {remoteChanged && (
        <div className="lab-alert" role="status">
          Another administrator updated this design. Your draft or review has been kept. Reload the
          saved version before saving a change.
          <button
            type="button"
            className="lab-text-button"
            disabled={busy || !!review}
            onClick={async () => {
              if (!mayLeave()) return;
              setBusy(true);
              try {
                await load(selected?.id);
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not reload.');
              } finally {
                setBusy(false);
              }
            }}
          >
            Reload saved version
          </button>
        </div>
      )}
      {loading ? (
        <div className="lab-panel" role="status">
          Opening the shared Client Lab…
        </div>
      ) : (
        <>
          {!selected ? (
            <>
              <section className="lab-admin-hero">
                <div>
                  <span className="eyebrow">FROM A FIRST IDEA TO A SHARED DIRECTION</span>
                  <h2>
                    Let the client
                    <br />
                    see the possibilities.
                  </h2>
                  <p>
                    Start with a window, door, gate or custom panel. Set the details the workshop
                    knows, then open up the choices the client can explore.
                  </p>
                  <div className="lab-workflow">
                    <span>
                      01 <b>Prepare</b>
                    </span>
                    <span>
                      02 <b>Share</b>
                    </span>
                    <span>
                      03 <b>Review</b>
                    </span>
                  </div>
                </div>
                <div className="lab-hero-model">
                  <LabPreview design={newLabDesign()} label="Example sliding window concept" />
                </div>
              </section>
              <div className="lab-list-heading">
                <h2>
                  Your design spaces <span>{labs.length}</span>
                </h2>
                <label className="lab-checkbox">
                  <input
                    type="checkbox"
                    checked={archived}
                    disabled={busy}
                    onChange={async (e) => {
                      const v = e.target.checked;
                      setArchived(v);
                      setBusy(true);
                      try {
                        await load(undefined, v);
                      } catch (e) {
                        setError(e instanceof Error ? e.message : 'Could not load designs.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                  Include archived
                </label>
              </div>
              {labs.length ? (
                <div className="lab-project-grid">
                  {labs.map((l) => (
                    <button
                      type="button"
                      className="lab-project-card"
                      key={l.id}
                      disabled={busy}
                      onClick={() => choose(l)}
                    >
                      <div className="lab-card-icon">
                        <FlaskConical size={22} />
                        <span
                          className={`lab-status ${l.archived_at ? 'archived' : l.published ? 'published' : ''}`}
                        >
                          {l.archived_at
                            ? 'Archived'
                            : l.published
                              ? `Revision ${l.revision}`
                              : 'Working draft'}
                        </span>
                      </div>
                      <span className="lab-muted">
                        {labTemplates.find((t) => t.id === l.draft.template)?.name}
                      </span>
                      <h3>{l.draft.title}</h3>
                      <p>For {l.recipient_name}</p>
                      <footer>
                        <span>
                          {l.draft.spec.width} × {l.draft.spec.height} mm
                        </span>
                        <span>Open design →</span>
                      </footer>
                    </button>
                  ))}
                </div>
              ) : (
                <Empty
                  title="Your next project starts here"
                  description="Create a design space for a client. Nothing is public until you publish a revision and create its private link."
                  action={
                    <button className="button" onClick={() => setCreateOpen(true)}>
                      Create your first design
                    </button>
                  }
                />
              )}
            </>
          ) : (
            <>
              <div className="lab-editor-heading">
                <button
                  className="lab-text-button"
                  disabled={busy}
                  onClick={() => {
                    if (mayLeave()) {
                      setSelected(null);
                      setNotice('');
                      setError('');
                    }
                  }}
                >
                  <ArrowLeft size={16} />
                  All design spaces
                </button>
                <span>
                  For <b>{selected.recipient_name}</b> ·{' '}
                  {selected.published ? `Published revision ${selected.revision}` : 'Not published'}
                  {selected.archived_at ? ' · Archived' : ''}
                </span>
              </div>
              <div className="lab-admin-layout">
                <div className="lab-drawing-column">
                  <LabPreview design={draft} />
                  <p className="lab-concept-note">{conceptNotice}</p>
                  <section className="lab-panel lab-sharing">
                    <div className="lab-panel-heading">
                      <Link2 size={21} />
                      <div>
                        <h2>Private client link</h2>
                        <p>
                          {shareActive
                            ? 'The link shows your published revision.'
                            : 'Publish a revision, then create a link for this client.'}
                        </p>
                      </div>
                    </div>
                    {selected.published && (
                      <>
                        <p className="lab-muted">
                          {selected.revoked_at
                            ? 'Link revoked.'
                            : selected.raw_token && !shareActive
                              ? 'Link expired or archived.'
                              : selected.raw_token
                                ? `Available until ${new Date(selected.expires_at!).toLocaleDateString('en-GB')}.`
                                : 'No link created yet.'}
                        </p>
                        <div className="actions">
                          <Field label="Link lifetime">
                            <select
                              value={days}
                              disabled={busy || !!selected.archived_at}
                              onChange={(e) => setDays(Number(e.target.value) as 7 | 30 | 90)}
                            >
                              <option value={7}>7 days</option>
                              <option value={30}>30 days</option>
                              <option value={90}>90 days</option>
                            </select>
                          </Field>
                          <button
                            className="button"
                            disabled={busy || dirty || !!selected.archived_at}
                            onClick={() => {
                              if (
                                selected.raw_token &&
                                !window.confirm(
                                  'Replace the private link? The previous URL will stop working.',
                                )
                              )
                                return;
                              void act(
                                { action: 'share', ...target, days },
                                'Private link created. Copy it to share with the intended recipient.',
                              );
                            }}
                          >
                            {selected.raw_token ? 'Replace private link' : 'Create private link'}
                          </button>
                        </div>
                        {shareActive && (
                          <>
                            <input
                              aria-label="Private client design URL"
                              className="lab-link-input"
                              readOnly
                              value={
                                typeof window !== 'undefined'
                                  ? `${window.location.origin}/lab/${selected.raw_token}`
                                  : ''
                              }
                              onFocus={(e) => e.target.select()}
                            />
                            <div className="actions">
                              <button className="button" onClick={copyLink}>
                                <Copy size={15} />
                                Copy link
                              </button>
                              <a
                                className="button"
                                href={`/lab/${selected.raw_token}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <ExternalLink size={15} />
                                Open client view
                              </a>
                              <button
                                className="lab-text-button danger"
                                disabled={busy || dirty}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      'Revoke this link? It will stop accepting views and submissions.',
                                    )
                                  )
                                    void act(
                                      { action: 'revoke', ...target },
                                      'Client link revoked.',
                                    );
                                }}
                              >
                                Revoke
                              </button>
                            </div>
                          </>
                        )}
                      </>
                    )}
                    <p className="lab-small">
                      <ShieldCheck size={14} />
                      Anyone with the URL can view this one design and submit options. The recipient
                      is fixed for this space; create a new space for another client. Internal notes
                      and other submissions stay private.
                    </p>
                  </section>
                </div>
                <form
                  className="lab-panel lab-admin-editor"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const parsed = labDesignSchema.safeParse(draft);
                    if (!parsed.success) {
                      setError(parsed.error.issues[0]?.message || 'Check design limits.');
                      return;
                    }
                    await act(
                      { action: 'save', ...target, design: parsed.data, notes },
                      'Working draft saved. Publish when ready to update the client view.',
                    );
                  }}
                >
                  <div className="lab-panel-heading">
                    <span className="lab-step">01</span>
                    <div>
                      <h2>Working draft</h2>
                      <p>
                        {dirty
                          ? 'Unsaved changes'
                          : publishedDirty
                            ? 'Saved draft differs from published revision'
                            : 'Your workshop design specification'}
                      </p>
                    </div>
                    <span className="lab-status">
                      {labTemplates.find((t) => t.id === draft.template)?.name}
                    </span>
                  </div>
                  <fieldset className="lab-fieldset" disabled={busy || !!selected.archived_at}>
                    <Field label="Design title">
                      <input
                        required
                        maxLength={120}
                        value={draft.title}
                        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                      />
                    </Field>
                    <Field
                      label="Client brief / workshop message"
                      hint="Visible to anyone holding this design link."
                    >
                      <textarea
                        maxLength={3000}
                        value={draft.brief}
                        onChange={(e) => setDraft({ ...draft, brief: e.target.value })}
                      />
                    </Field>
                    <LabSpecControls
                      design={draft}
                      spec={draft.spec}
                      onChange={(spec) => setDraft({ ...draft, spec })}
                    />
                    <details className="lab-permissions" open>
                      <summary>What the client can change</summary>
                      <p className="lab-muted">
                        Untick an option to keep it fixed. Limits apply to the overall frame size.
                      </p>
                      <div className="lab-permission-grid">
                        {labFields.map((k) => (
                          <label key={k}>
                            <input
                              type="checkbox"
                              checked={draft.rules.editable.includes(k)}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  rules: {
                                    ...draft.rules,
                                    editable: e.target.checked
                                      ? [...draft.rules.editable, k]
                                      : draft.rules.editable.filter((f) => f !== k),
                                  },
                                })
                              }
                            />
                            {labFieldLabels[k]}
                          </label>
                        ))}
                      </div>
                      <div className="form-grid">
                        {(['minWidth', 'maxWidth', 'minHeight', 'maxHeight'] as const).map((k) => (
                          <Field
                            key={k}
                            label={
                              {
                                minWidth: 'Minimum width (mm)',
                                maxWidth: 'Maximum width (mm)',
                                minHeight: 'Minimum height (mm)',
                                maxHeight: 'Maximum height (mm)',
                              }[k]
                            }
                          >
                            <input
                              type="number"
                              required
                              min={200}
                              max={k.includes('Width') ? 12000 : 6000}
                              value={draft.rules[k]}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  rules: { ...draft.rules, [k]: Number(e.target.value) },
                                })
                              }
                            />
                          </Field>
                        ))}
                      </div>
                    </details>
                    <Field
                      label="Internal workshop notes"
                      hint="Only administrators can see these. Not included in the client page."
                    >
                      <textarea
                        maxLength={3000}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </Field>
                    <div className="lab-save-actions">
                      <button className="button" disabled={!dirty}>
                        <Save size={16} />
                        Save draft
                      </button>
                      <button
                        type="button"
                        className="button primary"
                        disabled={dirty || (!publishedDirty && !!selected.published)}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Publish revision ${selected.revision + 1}? Anyone with an active link will see this version. Previous client submissions keep their original baseline.`,
                            )
                          )
                            void act(
                              { action: 'publish', ...target },
                              'Revision published. Create or copy the private link to share it.',
                            );
                        }}
                      >
                        <Send size={16} />
                        Publish revision {selected.revision + 1}
                      </button>
                    </div>
                    {dirty && (
                      <small className="lab-muted">
                        Save the draft before publishing or changing link settings.
                      </small>
                    )}
                  </fieldset>
                </form>
              </div>
              {!!revisions.length && (
                <details className="lab-panel lab-history">
                  <summary>
                    Published history · {revisions.length}{' '}
                    {revisions.length === 1 ? 'revision' : 'revisions'}
                  </summary>
                  <p className="lab-muted">
                    Each publication is preserved. Loading a previous revision changes only your
                    working draft.
                  </p>
                  {revisions.map((r) => (
                    <div key={r.revision}>
                      <span>
                        <b>Revision {r.revision}</b> · {r.design.title}
                        <small>
                          {new Date(r.created_at).toLocaleString('en-GB')} · {r.design.spec.width} ×{' '}
                          {r.design.spec.height} mm
                        </small>
                      </span>
                      <button
                        className="lab-text-button"
                        disabled={busy || !!selected.archived_at}
                        onClick={() => {
                          if (mayLeave()) {
                            setDraft(r.design);
                            setNotice(
                              `Revision ${r.revision} loaded into your working draft. Save and publish to share it again.`,
                            );
                          }
                        }}
                      >
                        Use revision as draft
                      </button>
                    </div>
                  ))}
                </details>
              )}
              <section className="lab-review-section">
                <div className="lab-list-heading">
                  <div>
                    <span className="eyebrow">THE CLIENT'S IDEAS</span>
                    <h2>
                      Options for review{' '}
                      <span>{submissions.filter((s) => s.status === 'new').length} new</span>
                    </h2>
                  </div>
                  <button
                    className="button"
                    disabled={busy || dirty}
                    onClick={() => choose(selected)}
                  >
                    <RefreshCw size={15} />
                    Refresh submissions
                  </button>
                </div>
                {!submissions.length ? (
                  <Empty
                    title="The conversation starts with a design"
                    description="Client options and notes will appear here after they send them. No order or quotation is created automatically."
                  />
                ) : (
                  <div className="lab-submission-list">
                    {submissions.map((s) => (
                      <article key={s.id} className="lab-panel lab-submission">
                        <div>
                          <span
                            className={`lab-status ${s.status === 'shortlisted' ? 'published' : ''}`}
                          >
                            {s.status}
                          </span>
                          <h3>{s.option_name}</h3>
                          <p>
                            {s.name}{' '}
                            <span className="lab-muted">
                              (name supplied by visitor) · Revision {s.revision} ·{' '}
                              {new Date(s.created_at).toLocaleString('en-GB')}
                            </span>
                          </p>
                          {s.message && <p className="lab-submission-message">{s.message}</p>}
                          <LabChanges baseline={s.baseline.spec} spec={s.spec} />
                          {s.review_note && (
                            <p className="lab-review-note">
                              <b>Internal review:</b> {s.review_note}
                            </p>
                          )}
                        </div>
                        <div className="actions">
                          <button
                            className="button"
                            disabled={busy}
                            onClick={() => {
                              setReview(s);
                              setReviewNote(s.review_note);
                              setReviewStatus(s.status === 'new' ? 'reviewed' : s.status);
                            }}
                          >
                            Inspect & review
                          </button>
                          <button
                            className="button"
                            disabled={busy || !!selected.archived_at}
                            onClick={() => {
                              if (!mayLeave()) return;
                              setDraft({
                                ...s.baseline,
                                spec: s.spec,
                                rules: {
                                  ...s.baseline.rules,
                                  minWidth: Math.min(s.baseline.rules.minWidth, s.spec.width),
                                  maxWidth: Math.max(s.baseline.rules.maxWidth, s.spec.width),
                                  minHeight: Math.min(s.baseline.rules.minHeight, s.spec.height),
                                  maxHeight: Math.max(s.baseline.rules.maxHeight, s.spec.height),
                                },
                              });
                              setNotice(
                                `“${s.option_name}” loaded into the working draft from revision ${s.revision}. Save and publish to share it.`,
                              );
                            }}
                          >
                            Use as draft
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
              {!selected.archived_at && (
                <div className="lab-archive">
                  <p>
                    Finished exploring? Archive this space to withdraw its link and keep the design
                    and review history.
                  </p>
                  <button
                    className="lab-text-button danger"
                    disabled={busy || dirty}
                    onClick={() => {
                      if (
                        window.confirm(
                          'Archive this design space? Its private link will stop working. Design and submission records will be retained.',
                        )
                      )
                        void act(
                          { action: 'archive', ...target },
                          'Design archived and private link withdrawn.',
                        );
                    }}
                  >
                    <Archive size={16} />
                    Archive design space
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
      {createOpen && (
        <Modal
          title="New design space"
          wide
          onClose={() => {
            if (!busy) setCreateOpen(false);
          }}
        >
          <form
            className="lab-create-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await act(
                  { action: 'create', recipient, design: newLabDesign(template) },
                  'Design space created. Prepare your draft, then publish it.',
                )
              ) {
                setCreateOpen(false);
                setRecipient('');
              }
            }}
          >
            <p className="lab-muted">
              Choose a starting point. You can adjust the details before sharing.
            </p>
            <div className="lab-template-grid" role="radiogroup" aria-label="Design starting point">
              {labTemplates.map((t) => (
                <label className={`lab-template ${template === t.id ? 'selected' : ''}`} key={t.id}>
                  <input
                    type="radio"
                    name="lab-template"
                    value={t.id}
                    checked={template === t.id}
                    onChange={() => setTemplate(t.id)}
                  />
                  <span>
                    <small>{t.category}</small>
                    <strong>{t.name}</strong>
                    <p>{t.description}</p>
                  </span>
                </label>
              ))}
            </div>
            <Field
              label="Client / intended recipient"
              hint="Fixed once created. Use a separate space for each client."
            >
              <input
                required
                maxLength={120}
                list="lab-client-names"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Choose a client or enter a name"
              />
              <datalist id="lab-client-names">
                {clients.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </Field>
            {error && (
              <p role="alert" className="lab-alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </button>
              <button className="button primary" disabled={busy || !recipient.trim()}>
                <Plus size={16} />
                {busy ? 'Creating…' : 'Create design space'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {review && (
        <Modal
          title={`Review: ${review.option_name}`}
          wide
          onClose={() => {
            if (!busy) setReview(null);
          }}
        >
          <div className="lab-review-modal">
            <LabPreview
              design={review.baseline}
              spec={review.spec}
              label="Submitted client option"
            />
            <p className="lab-muted">
              Submitted by {review.name} against revision {review.revision}. Its original design
              snapshot is preserved.
            </p>
            <LabChanges baseline={review.baseline.spec} spec={review.spec} />
            {review.message && <p className="lab-submission-message">{review.message}</p>}
            <Field label="Review status">
              <select
                value={reviewStatus}
                disabled={busy}
                onChange={(e) => setReviewStatus(e.target.value as LabSubmission['status'])}
              >
                <option value="new">New</option>
                <option value="reviewed">Reviewed</option>
                <option value="shortlisted">Shortlisted</option>
              </select>
            </Field>
            <Field
              label="Internal review note"
              hint="Not sent to the client. Publish a new revision to share an updated design."
            >
              <textarea
                disabled={busy}
                maxLength={3000}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
              />
            </Field>
            {dirty && (
              <p className="lab-muted">Save your working draft before recording a review.</p>
            )}
            {error && (
              <p className="lab-alert" role="alert">
                {error}
              </p>
            )}
            <button
              className="button primary"
              disabled={busy || dirty}
              onClick={async () => {
                if (
                  await act(
                    {
                      action: 'review',
                      ...target,
                      submission: review.id,
                      status: reviewStatus,
                      note: reviewNote,
                    },
                    'Internal review saved.',
                  )
                )
                  setReview(null);
              }}
            >
              <Check size={16} />
              Save review
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
