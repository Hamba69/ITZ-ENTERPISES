'use client';
import { useEffect, useRef, useId, type ReactNode } from 'react';
import { X, FileText } from 'lucide-react';
export function Brand({
  compact = false,
  showStudioLabel = true,
}: {
  compact?: boolean;
  showStudioLabel?: boolean;
}) {
  return (
    <div className="brand">
      <img
        className={showStudioLabel ? 'brand-helmet' : 'brand-print-emblem'}
        src={showStudioLabel ? '/brand/logo/helmet.webp' : '/brand/logo/emblem-mono-navy.webp'}
        width={showStudioLabel ? 44 : 74}
        height={showStudioLabel ? 44 : 38}
        alt={compact ? 'ITZ Engineering' : ''}
      />
      {!compact && (
        <div>
          <strong>ITZ ENGINEERING</strong>
          {showStudioLabel && <small>BUSINESS STUDIO</small>}
        </div>
      )}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      el?.close();
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={headingId}
      className={wide ? 'modal wide' : 'modal'}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-heading">
        <h2 id={headingId}>{title}</h2>
        <button className="icon-button" aria-label="Close dialog" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <FileText size={26} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function SectionTitle({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="section-title">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}
export function Stat({
  label,
  value,
  detail,
  accent = false,
  tone,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  accent?: boolean;
  tone?: 'default' | 'accent' | 'alert';
  icon?: ReactNode;
}) {
  const cls =
    tone === 'alert'
      ? 'stat alert-tone'
      : accent || tone === 'accent'
        ? 'stat accent'
        : 'stat';
  return (
    <div className={cls}>
      <div className="stat-label">
        <span>{label}</span>
        {icon && (
          <span className="stat-icon-chip" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
