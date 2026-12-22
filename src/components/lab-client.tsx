'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Printer, RotateCcw, Send } from 'lucide-react';
import {
  conceptNotice,
  labSpecSchema,
  labTemplates,
  validateLabVariant,
  type PublicLab,
  type LabSpec,
} from '@/lib/client-lab';
import { Brand } from './ui';
import { LabChanges, LabPreview, LabSpecControls, LabFormField as Field } from './lab-design';
type Receipt = { id: string; revision: number; created_at: string };

export function LabClient({ initial, token }: { initial: PublicLab; token: string }) {
  const [lab, setLab] = useState(initial);
  const [spec, setSpec] = useState<LabSpec>(initial.design.spec);
  const [name, setName] = useState('');
  const [optionName, setOptionName] = useState('My preferred option');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const [pending, setPending] = useState<PublicLab | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const requestId = useRef<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const dirty =
    JSON.stringify(spec) !== JSON.stringify(lab.design.spec) || message.trim().length > 0;
  useEffect(() => {
    function leave(e: BeforeUnloadEvent) {
      if (dirty && !receipt) e.preventDefault();
    }
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, [dirty, receipt]);
  function changeSpec(next: LabSpec) {
    setSpec(next);
    requestId.current = null;
    setAttempted(false);
  }
  async function loadLatest() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/client-lab/${token}`, { cache: 'no-store' });
      const body = await response.json();
      if (response.status === 404) {
        setUnavailable(true);
        throw new Error(body.error);
      }
      if (!response.ok)
        throw new Error(body.error || 'Could not check the current design. Try again.');
      const next = body.lab as PublicLab;
      if (next.revision === lab.revision) {
        setStale(false);
        setError('You have the current published revision.');
      } else {
        setPending(next);
        setStale(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not check for updates.');
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const validation = validateLabVariant(lab.design, spec);
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setAttempted(true);
    requestId.current ??= crypto.randomUUID();
    let responseKnown = false;
    try {
      const response = await fetch(`/api/client-lab/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: requestId.current,
          revision: lab.revision,
          spec,
          name,
          optionName,
          message,
          website,
        }),
      });
      const body = await response.json();
      responseKnown = true;
      setUncertain(false);
      if (response.status === 409) setStale(true);
      if (response.status === 404) setUnavailable(true);
      if (!response.ok)
        throw new Error(body.error || 'Could not send your option. Your changes are still here.');
      setReceipt(body.receipt);
    } catch (e) {
      setUncertain(!responseKnown);
      setError(
        !responseKnown
          ? 'Connection interrupted. The workshop may have received this option. Retry to recover its receipt before editing.'
          : e instanceof Error
            ? e.message
            : 'Connection interrupted. Your changes are still here. Retry to check receipt; the same request will not be saved twice.',
      );
    } finally {
      setBusy(false);
    }
  }
  function editText(setter: (s: string) => void, value: string) {
    setter(value);
    requestId.current = null;
    setAttempted(false);
  }
  const template = labTemplates.find((t) => t.id === lab.design.template)!;
  return (
    <main className="lab-public">
      <header className="lab-public-header">
        <Brand showStudioLabel={false} />
        <span>
          CLIENT LAB <i /> DESIGN TOGETHER
        </span>
        <button type="button" className="lab-print" onClick={() => window.print()}>
          <Printer size={16} />
          Print design
        </button>
      </header>
      <div className="lab-public-shell">
        <div className="lab-breadcrumb">
          {template.category} <ArrowRight size={13} /> {template.name}
        </div>
        <div className="lab-public-title">
          <div>
            <span className="eyebrow">PREPARED FOR {lab.recipient_name}</span>
            <h1>{lab.design.title}</h1>
            <p>Explore the details. Make it yours. Send your ideas to the workshop.</p>
          </div>
          <span className="lab-revision">
            REVISION {lab.revision.toString().padStart(2, '0')}
            <small>Published concept</small>
          </span>
        </div>
        {lab.design.brief && (
          <div className="lab-brief">
            <strong>From the workshop</strong>
            <p>{lab.design.brief}</p>
          </div>
        )}
        <div className="lab-public-layout">
          <div className="lab-drawing-column">
            <LabPreview design={lab.design} spec={spec} />
            <div className="lab-concept-note">
              <RulerIcon /> <p>{conceptNotice}</p>
            </div>
            <div className="lab-privacy">
              <strong>A private space for your design</strong>
              <p>
                Anyone with this link can view this design and send options. Share it only with
                people involved in your project. Your name is self-reported; sending an option is a
                request for review.
              </p>
              <span>
                Available until {new Date(lab.expires_at).toLocaleDateString('en-GB')}. Unsent
                changes stay in this tab and are lost when it closes.
              </span>
            </div>
          </div>
          <div className="lab-client-sidebar">
            {unavailable ? (
              <section className="lab-panel" role="alert">
                <h2>This link is no longer available</h2>
                <p>
                  Your unsent changes remain visible for reference. Ask the workshop for a new link.
                </p>
              </section>
            ) : (
              <form onSubmit={submit} className="lab-panel lab-client-form">
                <div className="lab-panel-heading">
                  <span className="lab-step">01</span>
                  <div>
                    <h2>Explore your design</h2>
                    <p>Change the options the workshop has opened for you.</p>
                  </div>
                </div>
                <fieldset disabled={busy || !!receipt || uncertain} className="lab-fieldset">
                  <LabSpecControls client design={lab.design} spec={spec} onChange={changeSpec} />
                  <button
                    type="button"
                    className="lab-text-button"
                    onClick={() => {
                      if (
                        !dirty ||
                        window.confirm(
                          'Reset the design options to this published revision? Your notes will stay.',
                        )
                      )
                        changeSpec(lab.design.spec);
                    }}
                  >
                    <RotateCcw size={14} /> Reset design options
                  </button>
                </fieldset>
                <div className="lab-divider" />
                <div className="lab-panel-heading">
                  <span className="lab-step">02</span>
                  <div>
                    <h2>Your ideas, in detail</h2>
                    <p>Ask for additions or explain what matters to you.</p>
                  </div>
                </div>
                <fieldset disabled={busy || !!receipt || uncertain} className="lab-fieldset">
                  <Field label="Your name">
                    <input
                      required
                      autoComplete="name"
                      maxLength={80}
                      value={name}
                      onChange={(e) => editText(setName, e.target.value)}
                    />
                  </Field>
                  <Field label="Name this option">
                    <input
                      required
                      maxLength={100}
                      value={optionName}
                      onChange={(e) => editText(setOptionName, e.target.value)}
                    />
                  </Field>
                  <Field label="Notes and requested additions">
                    <textarea
                      maxLength={3000}
                      rows={4}
                      placeholder="For example: add a top vent, use a different handle, or allow space for a curtain rail…"
                      value={message}
                      onChange={(e) => editText(setMessage, e.target.value)}
                    />
                  </Field>
                  <div className="lab-honeypot" aria-hidden="true">
                    <label>
                      Website
                      <input
                        tabIndex={-1}
                        autoComplete="off"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                      />
                    </label>
                  </div>
                </fieldset>
                <details className="lab-change-details" open>
                  <summary>Your changes from revision {lab.revision}</summary>
                  <LabChanges baseline={lab.design.spec} spec={spec} />
                </details>
                {error && (
                  <div className="lab-alert" role="alert">
                    {error}
                  </div>
                )}
                {stale && !pending && (
                  <button type="button" className="button" disabled={busy} onClick={loadLatest}>
                    Check the newer revision
                  </button>
                )}
                {pending && (
                  <div className="lab-update">
                    <h3>Revision {pending.revision} is available</h3>
                    <p>
                      Your current options and notes are still here. Compare against the new
                      workshop baseline:
                    </p>
                    <LabChanges baseline={pending.design.spec} spec={spec} />
                    <div className="actions">
                      <button
                        type="button"
                        className="button"
                        disabled={!!validateLabVariant(pending.design, spec)}
                        onClick={() => {
                          setLab(pending);
                          setPending(null);
                          setStale(false);
                          setError('');
                          requestId.current = null;
                          setAttempted(false);
                        }}
                      >
                        Keep my options on new revision
                      </button>
                      <button
                        type="button"
                        className="lab-text-button"
                        onClick={() => {
                          if (
                            window.confirm(
                              'Load the new baseline and reset your design options? Your name and notes will stay.',
                            )
                          ) {
                            setLab(pending);
                            setSpec(pending.design.spec);
                            setPending(null);
                            setStale(false);
                            setError('');
                            requestId.current = null;
                            setAttempted(false);
                          }
                        }}
                      >
                        Use new workshop options
                      </button>
                    </div>
                    {validateLabVariant(pending.design, spec) && (
                      <p>
                        Your options exceed the new permissions or limits. Load the workshop
                        options, then adjust them.
                      </p>
                    )}
                  </div>
                )}
                {receipt ? (
                  <div className="lab-success" role="status">
                    <Check size={21} />
                    <div>
                      <h3>Your design option was received</h3>
                      <p>
                        Reference {receipt.id.slice(0, 8).toUpperCase()} · Revision{' '}
                        {receipt.revision}
                      </p>
                      <p>
                        {new Date(receipt.created_at).toLocaleString('en-GB')} · Awaiting workshop
                        review.
                      </p>
                      <button
                        type="button"
                        className="lab-text-button"
                        onClick={() => {
                          setReceipt(null);
                          requestId.current = null;
                          setAttempted(false);
                          setMessage('');
                        }}
                      >
                        Explore another option
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      className="button primary lab-send"
                      disabled={busy || stale || !labSpecSchema.safeParse(spec).success}
                    >
                      <Send size={17} />
                      {busy
                        ? 'Sending…'
                        : attempted
                          ? 'Retry sending this option'
                          : 'Send for review'}
                    </button>
                    <p className="lab-send-note">
                      The workshop reviews your request before confirming price or fabrication.
                      Sending does not place an order.
                    </p>
                  </>
                )}
              </form>
            )}
            <button
              className="lab-text-button lab-check-updates"
              type="button"
              disabled={busy || unavailable || !!receipt || uncertain}
              onClick={loadLatest}
            >
              Check for workshop updates
            </button>
          </div>
        </div>
        <footer className="lab-public-footer">
          <strong>ITZ ENGINEERING</strong>
          <span>Thoughtfully designed. Carefully made.</span>
          <span>CLIENT LAB / CONCEPT EXPLORATION</span>
        </footer>
      </div>
    </main>
  );
}
function RulerIcon() {
  return (
    <span className="lab-note-icon" aria-hidden="true">
      i
    </span>
  );
}
