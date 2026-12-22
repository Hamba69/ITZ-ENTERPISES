'use client';
import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Clock,
  Cloud,
  Copy,
  Download,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Package,
  Plus,
  Printer,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Server,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
  Palette,
  Upload,
  Pencil,
  FlaskConical,
} from 'lucide-react';
import {
  addDays,
  auditDocumentChange,
  csv,
  currencies,
  downloadFile,
  emptyWorkspace,
  formatDate,
  money,
  newDocument,
  nextNumber,
  statusOf,
  templates,
  today,
  totals,
  uid,
  workspaceSchema,
  type Currency,
  type DocumentAuditEntry,
  type Invoice,
  type Workspace,
} from '@/lib/business';
import { createClient } from '@/lib/supabase/client';
import { Brand, Empty, Field, Modal, SectionTitle, Stat } from './ui';
import { ThemeSwitcher } from './theme-switcher';
import { DocumentView } from './document-view';
import { ClientLinkDialog, emptyLinks, linkAction, type LinkState } from './client-link-manager';
import { DocumentEditor } from './document-editor';
import { CompanyForm, RecordModal, type RecordForm } from './record-forms';
import { ClientLab } from './client-lab';
import { ClientProfiles } from './client-profiles';
import { ReportCentre } from './report-centre';
import { SourceLibrary } from './source-library';
import { DocumentAttachments } from './document-attachments';
import { announceSharedChange, useSharedRefresh } from '@/lib/shared-refresh';

type Page =
  | 'Overview'
  | 'Invoices'
  | 'Quotations'
  | 'Clients'
  | 'Item library'
  | 'Expenses'
  | 'Reports'
  | 'Source library'
  | 'Templates'
  | 'Client Lab'
  | 'Settings'
  | 'Infrastructure';
const navGroups = [
  {
    caption: 'DAILY WORK',
    items: [
      { label: 'Overview', icon: LayoutDashboard },
      { label: 'Invoices', icon: FileText },
      { label: 'Quotations', icon: BookOpen },
      { label: 'Clients', icon: Users },
    ],
  },
  {
    caption: 'FINANCE & ASSETS',
    items: [
      { label: 'Item library', icon: Package },
      { label: 'Expenses', icon: Wallet },
      { label: 'Reports', icon: BarChart3 },
      { label: 'Source library', icon: Upload },
    ],
  },
  {
    caption: 'DESIGN & STUDIO',
    items: [
      { label: 'Templates', icon: Palette },
      { label: 'Client Lab', icon: FlaskConical },
    ],
  },
] as const;
const localKey = 'itz-studio-local-v1';
const auditFieldLabels: Record<string, string> = {
  number: 'Document number',
  kind: 'Document type',
  status: 'Status',
  client: 'Client details',
  company: 'Company details',
  project: 'Project / reference',
  issueDate: 'Issue date',
  dueDate: 'Due date / validity',
  currency: 'Currency',
  items: 'Line items',
  discount: 'Discount',
  tax: 'Tax',
  payments: 'Payments',
  notes: 'Notes',
  terms: 'Terms',
  template: 'Template',
  font: 'Typography',
  measurements: 'Measurement schedules',
  measurementPosition: 'Measurement placement',
  createdAt: 'Created date',
};
export function Studio() {
  const [w, setW] = useState<Workspace>(emptyWorkspace);
  const [ready, setReady] = useState(false);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [clientLinks, setClientLinks] = useState<LinkState>(emptyLinks);
  const [clientLinkDocument, setClientLinkDocument] = useState<Invoice | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const linksTag = useRef('');
  const linksRequest = useRef(0);
  async function refreshClientLinks(signal?: AbortSignal) {
    const sequence = ++linksRequest.current;
    const res = await fetch('/api/client-links', {
      cache: 'no-store',
      signal,
      headers: linksTag.current ? { 'If-None-Match': linksTag.current } : {},
    });
    if (res.status === 304) return;
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    if (signal?.aborted || sequence !== linksRequest.current) return;
    linksTag.current = res.headers.get('etag') || '';
    setClientLinks(body);
  }
  useEffect(() => {
    if (!cloudLoaded) {
      linksRequest.current++;
      setClientLinks(emptyLinks);
      linksTag.current = '';
      setClientLinkDocument(null);
      return;
    }
    void refreshClientLinks().catch((e) => setNotice({ text: e.message, error: true }));
  }, [cloudLoaded]);
  async function openClientLink(doc: Invoice) {
    const existing = clientLinks.links.find((l) => l.document_id === doc.id);
    if (existing) {
      setClientLinkDocument(doc);
      return;
    }
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    setLinkBusy(true);
    try {
      const result = await linkAction({ action: 'create', document: doc.id });
      const res = await fetch('/api/client-links', { cache: 'no-store' });
      const state: LinkState = await res.json();
      if (!res.ok) throw new Error('Could not load client link.');
      setClientLinks(state);
      setClientLinkDocument(doc);
      const link = state.links.find((l) => l.document_id === doc.id);
      if (tab && link) tab.location.href = `/c/${link.raw_token}`;
      if (result.warning) notify(result.warning, true);
    } catch (e) {
      tab?.close();
      notify(e instanceof Error ? e.message : 'Could not create link.', true);
    } finally {
      setLinkBusy(false);
    }
  }
  const [version, setVersion] = useState(0);
  const versionRef = useRef(0);
  const draftVersion = useRef<number | null>(null);
  const readEpoch = useRef(0);
  const [pendingRemote, setPendingRemote] = useState<{ data: Workspace; version: number } | null>(
    null,
  );
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const [syncError, setSyncError] = useState('');
  const [companyDirty, setCompanyDirtyState] = useState(false);
  const [offline, setOffline] = useState(false);
  const [user, setUser] = useState('');
  const [role, setRole] = useState<'business_admin' | 'technical_admin' | null>(null);
  const [page, setPage] = useState<Page>('Overview');
  const [labDirty, setLabDirty] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [currency, setCurrency] = useState<Currency>('UGX');
  const [editor, setEditorState] = useState<Invoice | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [reportClient, setReportClient] = useState('');
  const [designRecipient, setDesignRecipient] = useState('');
  const [recordForm, setRecordFormState] = useState<RecordForm | null>(null);
  const [authOpen, setAuthOpen] = useState(true);
  const [authMode, setAuthMode] = useState<'signin' | 'reset' | 'update'>('signin');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [mobile, setMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [payment, setPaymentState] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const importRef = useRef<HTMLInputElement>(null);
  const importMode = useRef<'merge' | 'replace'>('merge');
  const [help, setHelp] = useState(false);
  const recoveryFlow = useRef(false);
  const selectedDoc = w.documents.find((d) => d.id === selected);
  const protectEdits = !!editor || !!recordForm || payment || companyDirty;
  const protectedRef = useRef(protectEdits);
  protectedRef.current = protectEdits;
  function captureDraftVersion() {
    if (!protectedRef.current || draftVersion.current === null)
      draftVersion.current = versionRef.current;
    protectedRef.current = true;
  }
  function setEditor(value: Invoice | null) {
    if (value) captureDraftVersion();
    setEditorState(value);
  }
  function setRecordForm(value: RecordForm | null) {
    if (value) captureDraftVersion();
    setRecordFormState(value);
  }
  function setPayment(value: boolean) {
    if (value) captureDraftVersion();
    setPaymentState(value);
  }
  function setCompanyDirty(value: boolean) {
    if (value) captureDraftVersion();
    setCompanyDirtyState(value);
  }
  const notify = (text: string, error = false) => setNotice({ text, error });
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  function applySnapshot(snapshot: { data: Workspace; version: number }) {
    versionRef.current = snapshot.version;
    setW(snapshot.data);
    setVersion(snapshot.version);
    setPendingRemote(null);
  }
  useEffect(() => {
    if (!protectEdits && !saving) {
      draftVersion.current = null;
      if (pendingRemote) applySnapshot(pendingRemote);
    }
  }, [protectEdits, saving, pendingRemote]);
  useSharedRefresh(cloudLoaded && !authOpen, async (signal) => {
    if (savingRef.current) return;
    const epoch = readEpoch.current;
    try {
      const response = await fetch('/api/workspace', {
        cache: 'no-store',
        signal,
        headers: { 'If-None-Match': `"workspace-${versionRef.current}"` },
      });
      if (signal.aborted || epoch !== readEpoch.current) return;
      if (response.status === 304) {
        setLastSynced(new Date().toISOString());
        setSyncError('');
      } else {
        const body = await response.json();
        if (signal.aborted || epoch !== readEpoch.current) return;
        if (response.status === 401 || response.status === 403) {
          setCloudLoaded(false);
          promptAdminSignIn(body.error);
          return;
        }
        if (!response.ok) throw new Error(body.error || 'Could not check for shared updates.');
        if (!Number.isSafeInteger(body.version) || body.version < 0)
          throw new Error('The shared workspace response is invalid.');
        const data = body.data ? workspaceSchema.parse(body.data) : emptyWorkspace();
        setLastSynced(new Date().toISOString());
        setSyncError('');
        if (
          body.version !== versionRef.current &&
          !(body.version > 0 && body.version < versionRef.current)
        ) {
          const snapshot = { data, version: body.version };
          if (protectedRef.current) setPendingRemote(snapshot);
          else applySnapshot(snapshot);
        }
      }
      await refreshClientLinks(signal);
    } catch (e) {
      if (!signal.aborted)
        setSyncError(e instanceof Error ? e.message : 'Could not refresh shared data.');
    }
  });
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('recovery')) {
      recoveryFlow.current = true;
      setAuthMode('update');
      setAuthOpen(true);
    } else if (params.has('confirmed')) {
      setAuthMode('signin');
      setAuthOpen(true);
      setAuthError('Email confirmed. Sign in to open your workspace.');
    } else if (params.has('auth_error')) {
      setAuthOpen(true);
      setAuthError('This sign-in link is expired or invalid. Request a new link.');
    }
    if (params.has('recovery') || params.has('confirmed') || params.has('auth_error'))
      window.history.replaceState({}, '', window.location.pathname);
    const client = createClient();
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('update');
        setAuthOpen(true);
      } else if (event === 'SIGNED_OUT') {
        setRole(null);
        setUser('');
        setCloudLoaded(false);
        setW(emptyWorkspace());
        setVersion(0);
        versionRef.current = 0;
        readEpoch.current++;
        setPendingRemote(null);
        draftVersion.current = null;
        setPayment(false);
        setLastSynced(null);
        setSyncError('');
        setCompanyDirty(false);
        setEditor(null);
        setSelected(null);
        setRecordForm(null);
        setAuthMode('signin');
        setAuthError('Sign in with an authorized admin account to continue.');
        setAuthOpen(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch('/api/auth/profile', { cache: 'no-store' });
        const profile = await response.json();
        if (!active) return;
        if (!response.ok) {
          setAuthOpen(true);
          setAuthError(profile.error || 'Sign in with an authorized admin account to continue.');
          return;
        }
        setRole(profile.role);
        setUser(profile.email || '');
        if (!recoveryFlow.current) {
          setAuthError('');
          await openCloud();
        }
      } catch {
        if (!active) return;
        setAuthOpen(true);
        setAuthError('Could not verify the administrator account. Please retry.');
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.error ? 15000 : 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const fn = (e: BeforeUnloadEvent) => {
      if (protectEdits || saving) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', fn);
    return () => window.removeEventListener('beforeunload', fn);
  }, [protectEdits, saving]);
  const go = (p: Page) => {
    if (savingRef.current) return;
    if (editor && !window.confirm('Leave the editor and discard unsaved changes?')) return;
    if (
      p !== page &&
      companyDirty &&
      !window.confirm('Leave settings and discard unsaved business details?')
    )
      return;
    if (
      page === 'Client Lab' &&
      p !== page &&
      labDirty &&
      !window.confirm('Leave Client Lab and discard unsaved design changes?')
    )
      return;
    setEditor(null);
    if (p !== page) setCompanyDirty(false);
    setPage(p);
    if (p !== 'Client Lab') setDesignRecipient('');
    setQuery('');
    setFilter('all');
    setMobile(false);
  };
  async function commit(next: Workspace) {
    let receiptWarning: string | undefined;
    if (savingRef.current) return false;
    if (!cloudLoaded) {
      notify('Open the cloud workspace before saving.', true);
      return false;
    }
    const parsed = workspaceSchema.safeParse(next);
    if (!parsed.success) {
      notify(parsed.error.issues[0].message, true);
      return false;
    }
    savingRef.current = true;
    readEpoch.current++;
    setSaving(true);
    try {
      if (cloudLoaded) {
        const res = await fetch('/api/workspace', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: parsed.data,
            version: draftVersion.current ?? versionRef.current,
          }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setVersion(body.version);
        versionRef.current = body.version;
        if (draftVersion.current !== null) draftVersion.current = body.version;
        receiptWarning = body.receiptWarning;
        void refreshClientLinks().catch(() => {});
      }
      setW(parsed.data);
      setPendingRemote(null);
      setLastSynced(new Date().toISOString());
      setSyncError('');
      announceSharedChange();
      notify(receiptWarning || 'Saved to the shared cloud workspace.', !!receiptWarning);
      return true;
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Save failed. Please try again.', true);
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  function promptAdminSignIn(message?: string) {
    setAuthMode('signin');
    setAuthError(message || 'Sign in with an authorized admin account to continue.');
    setAuthOpen(true);
  }
  async function openCloud() {
    readEpoch.current++;
    try {
      const res = await fetch('/api/workspace', { cache: 'no-store' });
      const body = await res.json();
      if (res.status === 401) {
        setCloudLoaded(false);
        promptAdminSignIn(body.error);
        return;
      }
      if (!res.ok) throw new Error(body.error || 'Could not load the cloud workspace.');
      setW(body.data ? workspaceSchema.parse(body.data) : emptyWorkspace());
      setVersion(body.version);
      versionRef.current = body.version;
      setPendingRemote(null);
      setLastSynced(new Date().toISOString());
      setSyncError('');
      setCloudLoaded(true);
      setAuthOpen(false);
      setAuthError('');
      window.history.replaceState({}, '', window.location.pathname);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not open cloud workspace.';
      setCloudLoaded(false);
      setAuthOpen(true);
      setAuthError(message);
    }
  }
  async function importLegacyDeviceData() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const raw = localStorage.getItem(localKey);
      if (!raw) {
        notify('No legacy records were found on this device.');
        return;
      }
      const data = workspaceSchema.parse(JSON.parse(raw));
      const res = await fetch('/api/workspace/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Could not import legacy records.');
      await openCloud();
      announceSharedChange();
      notify(
        body.receiptWarning || 'Legacy records imported. The original device backup is preserved.',
        !!body.receiptWarning,
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not import legacy records.', true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  async function mergeBackup(data: Workspace) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    readEpoch.current++;
    try {
      const response = await fetch('/api/workspace/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Could not merge this backup.');
      await openCloud();
      announceSharedChange();
      notify(
        body.receiptWarning ||
          'Backup merged into the shared workspace. Existing records were preserved.',
        !!body.receiptWarning,
      );
    } catch (e) {
      notify(
        e instanceof Error ? e.message : 'Could not merge the backup. Nothing was replaced.',
        true,
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  const start = (kind: Invoice['kind'] = 'invoice', template?: Invoice['template']) => {
    if (savingRef.current) return;
    if (companyDirty && !window.confirm('Leave settings and discard unsaved business details?')) return;
    if (labDirty && !window.confirm('Leave Client Lab and discard unsaved design changes?')) return;
    setCompanyDirty(false);
    setEditor({ ...newDocument(w, kind), ...(template ? { template } : {}) });
  };
  async function saveDocument(d: Invoice) {
    const existing = w.documents.find((x) => x.id === d.id);
    const savedDocument = existing ? auditDocumentChange(existing, d, user || 'Administrator') : d;
    return commit({
      ...w,
      documents: w.documents.some((x) => x.id === d.id)
        ? w.documents.map((x) => (x.id === d.id ? savedDocument : x))
        : [savedDocument, ...w.documents],
    });
  }
  function duplicate(d: Invoice, convert = false) {
    const kind = convert ? 'invoice' : d.kind;
    setSelected(null);
    setEditor({
      ...structuredClone(d),
      id: uid(),
      number: nextNumber(w, kind),
      kind,
      status: 'draft',
      issueDate: today(),
      dueDate: addDays(today(), 30),
      payments: [],
      auditTrail: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }
  async function pdf(d: Invoice) {
    try {
      const { exportPdf } = await import('@/lib/pdf');
      exportPdf(d);
    } catch {
      notify('PDF could not be generated. Please retry or use Print.', true);
    }
  }
  function exportCsv() {
    const docs = w.documents.filter((d) => d.currency === currency);
    downloadFile(
      'itz-documents-' + today() + '.csv',
      csv([
        [
          'Number',
          'Type',
          'Client',
          'Issue date',
          'Due date',
          'Status',
          'Currency',
          'Subtotal',
          'Discount',
          'Tax',
          'Total',
          'Paid',
          'Balance',
        ],
        ...docs.map((d) => {
          const t = totals(d);
          return [
            d.number,
            d.kind,
            d.client.name,
            d.issueDate,
            d.dueDate,
            statusOf(d),
            d.currency,
            t.subtotal,
            t.discount,
            t.tax,
            t.total,
            t.paid,
            t.balance,
          ];
        }),
      ]),
      'text/csv;charset=utf-8',
    );
  }
  const invoices = w.documents.filter(
    (d) => d.kind === 'invoice' && d.status === 'issued' && d.currency === currency,
  );
  const received = invoices.reduce((a, d) => a + totals(d).paid, 0);
  const outstanding = invoices.reduce((a, d) => a + totals(d).balance, 0);
  const overdue = invoices.filter((d) => statusOf(d) === 'overdue');
  const expenses = w.expenses
    .filter((e) => e.currency === currency)
    .reduce((a, e) => a + e.amount, 0);
  const currentDate = today();
  const agingBands = [
    { label: 'Not due yet', tone: 'current', value: 0 },
    { label: '1–30 days late', tone: 'recent', value: 0 },
    { label: '31–60 days late', tone: 'late', value: 0 },
    { label: 'Over 60 days late', tone: 'old', value: 0 },
  ];
  for (const invoice of invoices) {
    const balance = totals(invoice).balance;
    if (balance <= 0) continue;
    const daysLate = Math.floor(
      (Date.parse(currentDate) - Date.parse(invoice.dueDate)) / 86_400_000,
    );
    const band = daysLate <= 0 ? 0 : daysLate <= 30 ? 1 : daysLate <= 60 ? 2 : 3;
    agingBands[band].value += balance;
  }
  const followUps = invoices
    .filter((d) => totals(d).balance > 0 && d.dueDate <= addDays(currentDate, 7))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);
  const openInvoiceCount = invoices.filter((d) => totals(d).balance > 0).length;
  const filtered = w.documents
    .filter(
      (d) =>
        d.kind === (page === 'Quotations' ? 'quotation' : 'invoice') &&
        (filter === 'all' || statusOf(d) === filter) &&
        `${d.number} ${d.client.name} ${d.project}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort(
      (a, b) => b.issueDate.localeCompare(a.issueDate) || b.createdAt.localeCompare(a.createdAt),
    );
  const currencySelect = (
    <select
      className="compact-select"
      aria-label="Reporting currency"
      value={currency}
      onChange={(e) => setCurrency(e.target.value as Currency)}
    >
      {currencies.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </select>
  );
  const documentTable = (docs: Invoice[], compact = false) => (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Document / client</th>
            {!compact && <th>Project</th>}
            <th>Due date</th>
            <th>Status</th>
            <th className="number">Amount</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => (
            <tr key={d.id}>
              <td>
                <button className="table-link" onClick={() => setSelected(d.id)}>
                  {d.number}
                  {cloudLoaded && clientLinks.links.some((l) => l.document_id === d.id) && (
                    <small className="badge">
                      Client link
                      {clientLinks.links.find((l) => l.document_id === d.id)?.unread
                        ? ` · ${clientLinks.links.find((l) => l.document_id === d.id)?.unread} unread`
                        : ''}
                    </small>
                  )}
                </button>
                <small>{d.client.name}</small>
              </td>
              {!compact && <td>{d.project || '—'}</td>}
              <td>{formatDate(d.dueDate)}</td>
              <td>
                <span className={'badge ' + statusOf(d)}>
                  <span />
                  {statusOf(d)}
                </span>
              </td>
              <td className="number">
                <strong>{money(totals(d).total, d.currency)}</strong>
                <small>
                  {totals(d).paid > 0
                    ? money(totals(d).paid, d.currency) + ' paid'
                    : d.kind === 'quotation'
                      ? 'Estimate'
                      : 'Total amount'}
                </small>
              </td>
              <td>
                <div className="actions">
                  {d.status !== 'void' && (
                    <button
                      className="button small"
                      aria-label={`Edit ${d.number}`}
                      onClick={() => setEditor(d)}
                    >
                      <Pencil size={14} />
                      Edit
                    </button>
                  )}
                  <button
                    className="icon-button"
                    aria-label={`Open ${d.number}`}
                    onClick={() => setSelected(d.id)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  if (!ready)
    return (
      <main className="loading">
        <Brand />
        <p>Opening your workspace…</p>
      </main>
    );
  return (
    <div className={'app-shell ' + (sidebarCollapsed ? 'sidebar-collapsed' : '')}>
      <aside className={'sidebar ' + (mobile ? 'open' : '')} inert={!cloudLoaded || authOpen || saving}>
        <a
          href="#"
          className="brand-link"
          title="ITZ Engineering Business Studio"
          onClick={(e) => {
            e.preventDefault();
            go('Overview');
          }}
        >
          <Brand />
        </a>
        <div className="workspace-label">
          <span className="workspace-avatar">I</span>
          <div>
            <strong>ITZ Metal Works</strong>
            <small>Business workspace</small>
          </div>
          <ShieldCheck size={16} />
        </div>
        <nav aria-label="Workspace navigation">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.caption}>
              <span className="nav-caption">{group.caption}</span>
              {group.items.map(({ label, icon: Icon }) => {
                const count =
                  label === 'Invoices'
                    ? w.documents.filter((d) => d.kind === 'invoice').length
                    : label === 'Quotations'
                      ? w.documents.filter((d) => d.kind === 'quotation').length
                      : 0;
                const hasOverdue =
                  label === 'Invoices' &&
                  w.documents.some((d) => d.kind === 'invoice' && statusOf(d) === 'overdue');
                return (
                  <button
                    key={label}
                    title={label}
                    aria-label={label}
                    className={page === label && !editor ? 'active' : ''}
                    onClick={() => {
                      go(label);
                    }}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                    {count > 0 && (
                      <small className={'nav-badge' + (hasOverdue ? ' warn' : '')}>
                        {count}
                      </small>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
          {role === 'technical_admin' && (
            <div className="nav-group">
              <span className="nav-caption">SYSTEM</span>
              <button
                title="Infrastructure"
                aria-label="Infrastructure"
                className={page === 'Infrastructure' && !editor ? 'active' : ''}
                onClick={() => go('Infrastructure')}
              >
                <Server size={18} />
                <span>Infrastructure</span>
              </button>
            </div>
          )}
        </nav>
        <div className="sidebar-bottom">
          <a className="button sidebar-site-link" href="/">
            Public website <ArrowUpRight size={14} />
          </a>
          <div className="studio-note">
            <span className="little-cross">+</span>
            <strong>
              Made for the work
              <br />
              you’re proud of.
            </strong>
            <p>
              From the workshop
              <br />
              to the final invoice.
            </p>
            <div className="note-lines" />
          </div>
          <button
            title="Settings"
            aria-label="Settings"
            onClick={() => go('Settings')}
            className={page === 'Settings' ? 'active' : ''}
          >
            <Settings size={18} />
            Settings
          </button>
          <button
            title="Workspace guide"
            aria-label="Workspace guide"
            onClick={() => setHelp(true)}
          >
            <CircleHelp size={18} />
            Workspace guide
          </button>
          <div className="sidebar-footer">
            <span className="live-dot" />
            CLOUD WORKSPACE
            <small>v1.0</small>
          </div>
        </div>
      </aside>
      {mobile && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="main-shell" inert={!cloudLoaded || authOpen}>
        <header className="topbar" inert={saving}>
          <div className="breadcrumb">
            <button
              className="icon-button sidebar-toggle"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-pressed={sidebarCollapsed}
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
            </button>
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{editor ? 'Document studio' : page}</strong>
          </div>
          <div className="topbar-right">
            {cloudLoaded && !editor && (
              <button
                type="button"
                className="button primary small topbar-quick-add"
                onClick={() => start('invoice')}
              >
                <Plus size={15} />
                <span>New invoice</span>
              </button>
            )}
            <ThemeSwitcher />
            <span
              className={
                'storage-state ' +
                (saving
                  ? 'saving'
                  : offline
                    ? 'offline'
                    : syncError
                      ? 'delayed'
                      : cloudLoaded
                        ? 'connected'
                        : 'offline')
              }
            >
              <span />
              {saving
                ? 'Saving…'
                : offline
                  ? 'Offline'
                  : syncError
                    ? 'Updates delayed'
                    : cloudLoaded
                      ? 'Cloud connected'
                      : 'Cloud unavailable'}
            </span>
            {role && (
              <div className="admin-account">
                <span>{role === 'technical_admin' ? 'Technical admin' : 'Business admin'}</span>
                <button
                  className="icon-button"
                  aria-label="Sign out"
                  title={`Sign out ${user}`}
                  disabled={!!editor || saving}
                  onClick={async () => {
                    const { error } = await createClient().auth.signOut();
                    if (error) notify(error.message, true);
                  }}
                >
                  <LogOut size={18} />
                </button>
              </div>
            )}
            <div className="avatar" title={user || 'ITZ workspace'}>
              IT
            </div>
          </div>
        </header>
        {cloudLoaded && (offline || syncError || pendingRemote) && (
          <div className="shared-sync-banner" role="status">
            <p>
              {offline
                ? 'Offline. Showing the last loaded shared records. Reconnect to receive updates and save.'
                : pendingRemote
                  ? 'New shared records are available. Your open form is preserved; close it to load the latest data before saving.'
                  : `Shared updates are delayed. ${syncError}`}
            </p>
            {!offline && !protectEdits && (
              <button className="button" onClick={openCloud}>
                Refresh now
              </button>
            )}
          </div>
        )}
        {editor ? (
          <DocumentEditor
            initial={editor}
            workspace={w}
            onSave={saveDocument}
            onClose={() => setEditor(null)}
          />
        ) : (
          <main className="main-content">
            {page === 'Client Lab' && cloudLoaded && !authOpen && (
              <ClientLab
                clients={w.clients}
                initialRecipient={designRecipient}
                onDirtyChange={setLabDirty}
              />
            )}
            {page === 'Overview' && (
              <>
                <SectionTitle
                  eyebrow="THE BUSINESS, AT A GLANCE"
                  title="Good work. Clear numbers."
                  description="A little organisation. A lot more room to build."
                  actions={
                    <>
                      <button className="button" onClick={() => start('quotation')}>
                        New quotation
                      </button>
                      <button className="button primary" onClick={() => start()}>
                        <Plus size={17} />
                        Create invoice
                      </button>
                    </>
                  }
                />
                <div className="overview-hero">
                  <div>
                    <div className="hero-kicker">
                      <span /> YOUR WORKSHOP. YOUR WORKSPACE.
                    </div>
                    <h2>
                      Built with care.
                      <br />
                      Billed with confidence.
                    </h2>
                    <p>
                      Bring every project, payment, drawing and client record into one clear,
                      reliable workspace.
                    </p>
                    <div className="overview-hero-actions">
                      <button className="hero-link" onClick={() => start()}>
                        Let’s make your next invoice <ArrowUpRight size={17} />
                      </button>
                      <button
                        className="hero-link-secondary"
                        onClick={() => setRecordForm({ kind: 'client' })}
                      >
                        <Users size={15} /> Add client
                      </button>
                    </div>
                  </div>
                  <div className="overview-blueprint-stage" aria-hidden="true">
                    <svg
                      className="overview-cad-svg"
                      viewBox="0 0 380 190"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      {/* Outer dimension lines */}
                      <line x1="40" y1="22" x2="340" y2="22" stroke="#8ee5db" strokeOpacity="0.65" strokeWidth="1" />
                      <line x1="40" y1="16" x2="40" y2="30" stroke="#8ee5db" strokeOpacity="0.65" strokeWidth="1" />
                      <line x1="340" y1="16" x2="340" y2="30" stroke="#8ee5db" strokeOpacity="0.65" strokeWidth="1" />
                      <text x="190" y="16" textAnchor="middle" fill="#8ee5db" fontSize="9" fontFamily="monospace" letterSpacing="1.2">
                        3000 MM · STEEL FRAME ELEVATION
                      </text>
                      {/* Main steel frame */}
                      <rect x="40" y="42" width="300" height="114" stroke="#e4ecfb" strokeWidth="2.5" />
                      <rect x="46" y="48" width="288" height="102" stroke="#a6c4f5" strokeOpacity="0.5" strokeWidth="1" />
                      {/* Structural bays */}
                      <line x1="140" y1="42" x2="140" y2="156" stroke="#e4ecfb" strokeWidth="2" />
                      <line x1="240" y1="42" x2="240" y2="156" stroke="#e4ecfb" strokeWidth="2" />
                      {/* Horizontal louvers / glazing mullions */}
                      <line x1="46" y1="74" x2="134" y2="74" stroke="#ffae7a" strokeOpacity="0.7" strokeWidth="1.2" />
                      <line x1="46" y1="98" x2="134" y2="98" stroke="#ffae7a" strokeOpacity="0.7" strokeWidth="1.2" />
                      <line x1="46" y1="122" x2="134" y2="122" stroke="#ffae7a" strokeOpacity="0.7" strokeWidth="1.2" />
                      <line x1="146" y1="74" x2="234" y2="74" stroke="#8ee5db" strokeOpacity="0.6" strokeWidth="1.2" />
                      <line x1="146" y1="98" x2="234" y2="98" stroke="#8ee5db" strokeOpacity="0.6" strokeWidth="1.2" />
                      <line x1="146" y1="122" x2="234" y2="122" stroke="#8ee5db" strokeOpacity="0.6" strokeWidth="1.2" />
                      {/* Diagonal bracing hint */}
                      <line x1="246" y1="48" x2="334" y2="150" stroke="#a6c4f5" strokeOpacity="0.35" strokeDasharray="4 4" />
                      <line x1="334" y1="48" x2="246" y2="150" stroke="#a6c4f5" strokeOpacity="0.35" strokeDasharray="4 4" />
                      {/* Side height dimension */}
                      <line x1="358" y1="42" x2="358" y2="156" stroke="#ffae7a" strokeOpacity="0.75" strokeWidth="1" />
                      <line x1="352" y1="42" x2="364" y2="42" stroke="#ffae7a" strokeOpacity="0.75" strokeWidth="1" />
                      <line x1="352" y1="156" x2="364" y2="156" stroke="#ffae7a" strokeOpacity="0.75" strokeWidth="1" />
                      {/* Title stamp */}
                      <rect x="40" y="166" width="300" height="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.2)" />
                      <text x="50" y="178" fill="#c8d4f0" fontSize="8.5" fontFamily="monospace" letterSpacing="1">
                        ITZ-DWG-01 · STUDIO EDITION
                      </text>
                      <text x="330" y="178" textAnchor="end" fill="#ffae7a" fontSize="8.5" fontFamily="monospace" letterSpacing="1">
                        SCALE 1:25
                      </text>
                    </svg>
                  </div>
                </div>
                <div className="row-heading">
                  <h2>Your financial snapshot</h2>
                  <div className="actions">
                    <span className="muted small-text">All time · currency specific</span>
                    {currencySelect}
                  </div>
                </div>
                <div className="stats-grid">
                  <Stat
                    label="Payments received"
                    value={money(received, currency)}
                    detail="Recorded invoice payments"
                    accent
                    icon={<TrendingUp size={16} />}
                  />
                  <Stat
                    label="Awaiting payment"
                    value={money(outstanding, currency)}
                    detail={`${invoices.filter((d) => totals(d).balance > 0).length} open invoices`}
                    icon={<Clock size={16} />}
                  />
                  <Stat
                    label="Overdue"
                    value={money(
                      overdue.reduce((a, d) => a + totals(d).balance, 0),
                      currency,
                    )}
                    detail={`${overdue.length} invoices need a follow-up`}
                    tone={overdue.length > 0 ? 'alert' : 'default'}
                    icon={<AlertCircle size={16} />}
                  />
                  <Stat
                    label="Expenses paid"
                    value={money(expenses, currency)}
                    detail="Materials, labour & running costs"
                    icon={<Wallet size={16} />}
                  />
                </div>
                <div className="overview-analytics">
                  <section className="panel overview-cash-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>Money in and out</h2>
                        <p>Recorded cash movement · last six months</p>
                      </div>
                      <span className="currency-tag">{currency}</span>
                    </div>
                    <CashChart workspace={w} currency={currency} />
                  </section>
                  <section className="panel receivables-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>Receivables health</h2>
                        <p>Outstanding invoice balances · {currency}</p>
                      </div>
                      <button
                        className="text-button"
                        aria-label="Open invoice list"
                        onClick={() => go('Invoices')}
                      >
                        Invoices <ArrowUpRight size={14} />
                      </button>
                    </div>
                    <div className="receivables-body">
                      <div className="receivables-total">
                        <strong>{money(outstanding, currency)}</strong>
                        <span>
                          {openInvoiceCount} open invoice{openInvoiceCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div
                        className="aging-stack"
                        role="img"
                        aria-label={`Outstanding invoice balances by age: ${agingBands.map((band) => `${band.label}, ${money(band.value, currency)}`).join('; ')}`}
                      >
                        {agingBands.map(
                          (band) =>
                            band.value > 0 && (
                              <span
                                key={band.tone}
                                className={`aging-segment ${band.tone}`}
                                style={{ width: `${(band.value / outstanding) * 100}%` }}
                              />
                            ),
                        )}
                      </div>
                      <ul className="aging-breakdown">
                        {agingBands.map((band) => (
                          <li key={band.tone}>
                            <span>
                              <i className={`aging-dot ${band.tone}`} />
                              {band.label}
                            </span>
                            <strong>{money(band.value, currency)}</strong>
                          </li>
                        ))}
                      </ul>
                      <div className="follow-up-heading">
                        <h3>Priority follow-up</h3>
                        <span>Overdue and due within 7 days</span>
                      </div>
                      {followUps.length ? (
                        <div className="follow-up-list">
                          {followUps.map((invoice) => {
                            const daysUntilDue = Math.round(
                              (Date.parse(invoice.dueDate) - Date.parse(currentDate)) / 86_400_000,
                            );
                            const dueLabel =
                              daysUntilDue < 0
                                ? `${-daysUntilDue} day${daysUntilDue === -1 ? '' : 's'} overdue`
                                : daysUntilDue === 0
                                  ? 'Due today'
                                  : `Due in ${daysUntilDue} days`;
                            return (
                              <button
                                className="follow-up-row"
                                key={invoice.id}
                                onClick={() => setSelected(invoice.id)}
                                aria-label={`Open ${invoice.number}, ${invoice.client.name}, ${dueLabel}, balance ${money(totals(invoice).balance, invoice.currency)}`}
                              >
                                <span className="follow-up-copy">
                                  <strong>{invoice.client.name}</strong>
                                  <small>
                                    {invoice.number} · {dueLabel}
                                  </small>
                                </span>
                                <strong className="follow-up-amount">
                                  {money(totals(invoice).balance, invoice.currency)}
                                </strong>
                                <ChevronRight size={16} />
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="follow-up-empty">
                          No invoice is overdue or due within the next 7 days.
                        </p>
                      )}
                    </div>
                  </section>
                </div>
                <div className="overview-lower">
                  <section className="panel recent-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>Recent documents</h2>
                        <p>The latest from your workspace.</p>
                      </div>
                      <button className="text-button" onClick={() => go('Invoices')}>
                        View all <ArrowUpRight size={15} />
                      </button>
                    </div>
                    {w.documents.length ? (
                      documentTable(
                        [...w.documents]
                          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                          .slice(0, 5),
                        true,
                      )
                    ) : (
                      <Empty
                        title="Your first invoice starts here"
                        description="Add a client, describe the work, and make it official."
                        action={
                          <button className="button primary" onClick={() => start()}>
                            <Plus size={16} />
                            Create an invoice
                          </button>
                        }
                      />
                    )}
                  </section>
                  <section className="panel quick-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>Keep things moving</h2>
                        <p>A good next step.</p>
                      </div>
                    </div>
                    {[
                      {
                        icon: Users,
                        title: 'Build your client book',
                        sub: `${w.clients.length} saved clients`,
                        action: () => setRecordForm({ kind: 'client' }),
                      },
                      {
                        icon: Package,
                        title: 'Stock your item library',
                        sub: 'Reuse prices & specifications',
                        action: () => setRecordForm({ kind: 'product' }),
                      },
                      {
                        icon: Receipt,
                        title: 'Log a business expense',
                        sub: 'Keep the small costs in sight',
                        action: () => setRecordForm({ kind: 'expense' }),
                      },
                    ].map(({ icon: Icon, title, sub, action }) => (
                      <button className="quick-action" key={title} onClick={action}>
                        <span>
                          <Icon size={20} />
                        </span>
                        <div>
                          <strong>{title}</strong>
                          <small>{sub}</small>
                        </div>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </section>
                </div>
              </>
            )}
            {(page === 'Invoices' || page === 'Quotations') && (
              <>
                <SectionTitle
                  eyebrow="FROM GREAT WORK TO GETTING PAID"
                  title={page}
                  description={
                    page === 'Invoices'
                      ? 'Every invoice, from first draft to final payment.'
                      : 'Turn a considered estimate into your next project.'
                  }
                  actions={
                    <button
                      className="button primary"
                      onClick={() => start(page === 'Invoices' ? 'invoice' : 'quotation')}
                    >
                      <Plus size={17} />
                      New {page === 'Invoices' ? 'invoice' : 'quotation'}
                    </button>
                  }
                />
                <div className="panel">
                  <div className="list-toolbar">
                    <div className="filter-tabs">
                      {(page === 'Invoices'
                        ? ['all', 'draft', 'unpaid', 'partial', 'paid', 'overdue', 'void']
                        : ['all', 'draft', 'issued', 'void']
                      ).map((s) => (
                        <button
                          key={s}
                          className={filter === s ? 'active' : ''}
                          onClick={() => setFilter(s)}
                        >
                          {s === 'all' ? 'All documents' : s}
                        </button>
                      ))}
                    </div>
                    <div className="search-box">
                      <Search size={16} />
                      <input
                        aria-label="Search documents"
                        placeholder="Search documents…"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </div>
                  </div>
                  {filtered.length ? (
                    documentTable(filtered)
                  ) : (
                    <Empty
                      title={
                        query || filter !== 'all'
                          ? 'No matching documents'
                          : 'A fresh page for your business'
                      }
                      description={
                        query || filter !== 'all'
                          ? 'Try a different search or status.'
                          : 'Create your first document and keep everything in one place.'
                      }
                      action={
                        !query && filter === 'all' ? (
                          <button
                            className="button primary"
                            onClick={() => start(page === 'Invoices' ? 'invoice' : 'quotation')}
                          >
                            Create {page === 'Invoices' ? 'invoice' : 'quotation'}
                          </button>
                        ) : undefined
                      }
                    />
                  )}
                  <div className="table-footer">
                    {filtered.length} document{filtered.length !== 1 ? 's' : ''}
                    <span>Amounts shown in each document’s currency</span>
                  </div>
                </div>
              </>
            )}
            {(page === 'Clients' || page === 'Item library' || page === 'Expenses') && (
              <>
                <SectionTitle
                  eyebrow={
                    page === 'Clients'
                      ? 'GOOD BUSINESS IS PERSONAL'
                      : page === 'Item library'
                        ? 'YOUR KNOW-HOW, READY TO REUSE'
                        : 'KNOW WHERE IT GOES'
                  }
                  title={page}
                  description={
                    page === 'Clients'
                      ? 'Keep the people behind every project close.'
                      : page === 'Item library'
                        ? 'Materials, services and prices. Ready for the next job.'
                        : 'A simple, honest record of your business spending.'
                  }
                  actions={
                    <button
                      className="button primary"
                      onClick={() =>
                        setRecordForm({
                          kind:
                            page === 'Clients'
                              ? 'client'
                              : page === 'Item library'
                                ? 'product'
                                : 'expense',
                        })
                      }
                    >
                      <Plus size={17} />
                      Add{' '}
                      {page === 'Clients' ? 'client' : page === 'Item library' ? 'item' : 'expense'}
                    </button>
                  }
                />
                <div className="panel">
                  <div className="list-toolbar">
                    <h2>
                      {page === 'Clients'
                        ? 'Your client book'
                        : page === 'Item library'
                          ? 'Products & services'
                          : 'Expense ledger'}
                    </h2>
                    <div className="search-box">
                      <Search size={16} />
                      <input
                        aria-label={`Search ${page.toLowerCase()}`}
                        placeholder="Search…"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </div>
                  </div>
                  {page === 'Clients' ? (
                    <ClientProfiles
                      workspace={w}
                      query={query}
                      onSave={commit}
                      onEdit={(c) => setRecordForm({ kind: 'client', record: c })}
                      onInvoice={(c) => setEditor({ ...newDocument(w), client: { ...c } })}
                      onReport={(id) => {
                        setReportClient(id);
                        go('Reports');
                      }}
                      onDesign={(c) => {
                        setDesignRecipient(c.name);
                        go('Client Lab');
                      }}
                      onDocument={(d) => {
                        go(d.kind === 'invoice' ? 'Invoices' : 'Quotations');
                        setSelected(d.id);
                      }}
                    />
                  ) : (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>{page === 'Item library' ? 'Item / service' : 'Expense'}</th>
                            <th>{page === 'Item library' ? 'Specification' : 'Category / date'}</th>
                            <th className="number">
                              {page === 'Item library' ? 'Unit price' : 'Amount paid'}
                            </th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {page === 'Item library'
                            ? w.products
                                .filter((p) =>
                                  `${p.name} ${p.description}`
                                    .toLowerCase()
                                    .includes(query.toLowerCase()),
                                )
                                .map((p) => (
                                  <tr key={p.id}>
                                    <td>
                                      <strong>{p.name}</strong>
                                      <small>Per {p.unit}</small>
                                    </td>
                                    <td>{p.description || '—'}</td>
                                    <td className="number">{money(p.price, p.currency)}</td>
                                    <td>
                                      <div className="actions">
                                        <button
                                          className="icon-button"
                                          aria-label={`Edit ${p.name}`}
                                          onClick={() =>
                                            setRecordForm({ kind: 'product', record: p })
                                          }
                                        >
                                          <Pencil size={16} />
                                        </button>
                                        <button
                                          className="icon-button danger"
                                          aria-label={`Delete ${p.name}`}
                                          onClick={() => {
                                            if (
                                              window.confirm(
                                                'Remove this library item? Existing invoice lines are preserved.',
                                              )
                                            )
                                              commit({
                                                ...w,
                                                products: w.products.filter((x) => x.id !== p.id),
                                              });
                                          }}
                                        >
                                          <Trash2 size={16} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))
                            : w.expenses
                                .filter((e) =>
                                  `${e.description} ${e.vendor} ${e.category}`
                                    .toLowerCase()
                                    .includes(query.toLowerCase()),
                                )
                                .sort((a, b) => b.date.localeCompare(a.date))
                                .map((e) => (
                                  <tr key={e.id}>
                                    <td>
                                      <strong>{e.description}</strong>
                                      <small>
                                        {e.vendor || 'No supplier'}
                                        {e.reference && ' · ' + e.reference}
                                      </small>
                                    </td>
                                    <td>
                                      {e.category}
                                      <small>{formatDate(e.date)}</small>
                                    </td>
                                    <td className="number">{money(e.amount, e.currency)}</td>
                                    <td>
                                      <div className="actions">
                                        <button
                                          className="icon-button"
                                          aria-label={`Edit ${e.description}`}
                                          onClick={() =>
                                            setRecordForm({ kind: 'expense', record: e })
                                          }
                                        >
                                          <Pencil size={16} />
                                        </button>
                                        <button
                                          className="icon-button danger"
                                          aria-label={`Delete ${e.description}`}
                                          onClick={() => {
                                            if (window.confirm('Delete this expense record?'))
                                              commit({
                                                ...w,
                                                expenses: w.expenses.filter((x) => x.id !== e.id),
                                              });
                                          }}
                                        >
                                          <Trash2 size={16} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                        </tbody>
                      </table>
                      {(page === 'Item library' ? w.products : w.expenses).length === 0 && (
                        <Empty
                          title={
                            page === 'Item library'
                              ? 'Your expertise belongs here'
                              : 'Start with the small things'
                          }
                          description={
                            page === 'Item library'
                              ? 'Save materials and services to add them to invoices in one click.'
                              : 'Record your first paid expense to begin tracking costs.'
                          }
                        />
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
            {page === 'Source library' && <SourceLibrary workspace={w} onSave={commit} onOpenDocument={(id)=>setSelected(id)} />}
            {page === 'Reports' && (
              <ReportCentre
                workspace={w}
                clientId={reportClient}
                onClientChange={setReportClient}
                onDocument={(id) => {
                  go('Invoices');
                  setSelected(id);
                }}
                extra={
                  <button className="button" onClick={exportCsv}>
                    <Download size={16} />
                    Export documents CSV
                  </button>
                }
              />
            )}
            {page === 'Templates' && (
              <>
                <SectionTitle
                  eyebrow="A SIGNATURE FOR YOUR BUSINESS"
                  title="Great work. Beautifully presented."
                  description="Considered layouts for every kind of project. All unmistakably ITZ."
                />
                <div className="template-gallery">
                  {templates.map((t) => (
                    <button
                      className="gallery-card"
                      key={t.id}
                      onClick={() => start('invoice', t.id)}
                    >
                      <div
                        className={'gallery-preview mini-' + t.id}
                        aria-hidden="true"
                        style={{ '--template-color': t.color } as React.CSSProperties}
                      >
                        <div className="gallery-page">
                          <div className="gallery-page-header">
                            <b>ITZ</b>
                            <strong>INVOICE</strong>
                          </div>
                          <div className="gallery-rule" />
                          <div className="gallery-parties">
                            <span>
                              PREPARED FOR
                              <br />
                              <b>Your next client</b>
                              <i />
                              <i />
                            </span>
                            <span>
                              ISSUED
                              <br />
                              <b>With care.</b>
                              <i />
                              <i />
                            </span>
                          </div>
                          <div className="gallery-table">
                            <span>DESCRIPTION</span>
                            <span>QTY</span>
                            <span>AMOUNT</span>
                          </div>
                          {[0, 1, 2].map((n) => (
                            <div key={n} className="gallery-line">
                              <i />
                              <i />
                              <i />
                            </div>
                          ))}
                          <div className="gallery-total">
                            TOTAL <b>UGX 0</b>
                          </div>
                          <div className="gallery-thanks">
                            Thank you for choosing ITZ Engineering.
                          </div>
                        </div>
                      </div>
                      <div className="gallery-caption">
                        <span>
                          {t.name}
                        </span>
                        <ArrowUpRight size={20} />
                      </div>
                      <p>{t.description}</p>
                    </button>
                  ))}
                </div>
                <div className="template-note">
                  <Palette size={23} />
                  <div>
                    <h3>Make the details yours.</h3>
                    <p>
                      Choose modern sans, classic serif or technical mono in the editor. Every
                      template supports itemised pricing, tax, payments and measurement schedules.
                    </p>
                  </div>
                </div>
              </>
            )}
            {page === 'Infrastructure' && role === 'technical_admin' && (
              <InfrastructurePanel email={user} />
            )}
            {page === 'Settings' && (
              <>
                <SectionTitle
                  eyebrow="THE DETAILS THAT MAKE IT YOURS"
                  title="Business settings"
                  description="Your identity, payment instructions and workspace data."
                />
                <div className="settings-grid">
                  <CompanyForm
                    key={version}
                    company={w.company}
                    onSave={(company) => commit({ ...w, company })}
                    onDirtyChange={setCompanyDirty}
                  />
                  <div className="settings-side">
                    <section className="panel">
                      <Cloud size={26} className="blue-icon" />
                      <h2>Shared cloud workspace</h2>
                      <p className="muted">
                        Signed in as {user}. All authorised administrators use the same Supabase
                        workspace on every device.
                      </p>
                      <p className="small-text muted">
                        Saved changes refresh automatically on all online devices. Realtime updates
                        are backed by checks every three seconds and on reconnect. Open forms are
                        preserved when someone else saves.
                      </p>
                      {lastSynced && (
                        <p className="small-text muted">
                          Last checked {new Date(lastSynced).toLocaleTimeString('en-GB')} ·
                          Workspace revision {version}
                        </p>
                      )}
                      <button
                        className="button"
                        onClick={() => {
                          if (
                            companyDirty &&
                            !window.confirm(
                              'Discard unsaved business settings and reload shared records?',
                            )
                          )
                            return;
                          setCompanyDirty(false);
                          void openCloud();
                        }}
                        disabled={saving}
                      >
                        Refresh cloud workspace
                      </button>
                    </section>
                    <section className="panel">
                      <Download size={25} className="blue-icon" />
                      <h2>Backups & portability</h2>
                      <p className="muted">
                        Merge older device or JSON records into this shared workspace without
                        replacing current records. Conflicting versions stop the merge for review.
                        Document links, galleries and Client Lab data stay in their own shared
                        database tables.
                      </p>
                      <div className="stack-actions">
                        <button
                          className="button"
                          onClick={importLegacyDeviceData}
                          disabled={saving}
                        >
                          Import legacy device records
                        </button>
                        <button
                          className="button"
                          onClick={() =>
                            downloadFile(
                              'itz-backup-' + today() + '.json',
                              JSON.stringify(w, null, 2),
                            )
                          }
                        >
                          <Download size={16} />
                          Export workspace backup
                        </button>
                        <button
                          className="button"
                          disabled={saving}
                          onClick={() => {
                            importMode.current = 'merge';
                            importRef.current?.click();
                          }}
                        >
                          <Upload size={16} />
                          Merge JSON backup
                        </button>
                        <button
                          className="button"
                          disabled={saving}
                          onClick={() => {
                            importMode.current = 'replace';
                            importRef.current?.click();
                          }}
                        >
                          <Upload size={16} />
                          Restore JSON backup
                        </button>
                        <button className="button" onClick={exportCsv}>
                          <FileText size={16} />
                          Export documents ({currency})
                        </button>
                        <button
                          className="button"
                          onClick={() =>
                            downloadFile(
                              'itz-expenses-' + today() + '.csv',
                              csv([
                                [
                                  'Date',
                                  'Description',
                                  'Vendor',
                                  'Category',
                                  'Amount',
                                  'Currency',
                                  'Reference',
                                ],
                                ...w.expenses.map((e) => [
                                  e.date,
                                  e.description,
                                  e.vendor,
                                  e.category,
                                  e.amount,
                                  e.currency,
                                  e.reference,
                                ]),
                              ]),
                              'text/csv;charset=utf-8',
                            )
                          }
                        >
                          <Receipt size={16} />
                          Export expenses CSV
                        </button>
                      </div>
                      <input
                        ref={importRef}
                        hidden
                        type="file"
                        accept=".json,application/json"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          if (file.size > 5_000_000) {
                            notify('Backup is larger than 5 MB.', true);
                            return;
                          }
                          try {
                            const next = workspaceSchema.parse(JSON.parse(await file.text()));
                            if (importMode.current === 'merge') {
                              await mergeBackup(next);
                              return;
                            }
                            if (
                              window.confirm(
                                `Replace this shared cloud workspace with ${next.documents.length} documents, ${next.clients.length} clients and ${next.expenses.length} expenses? Export your current backup first.`,
                              )
                            )
                              await commit(next);
                          } catch {
                            notify(
                              'This is not a valid ITZ Studio backup. Nothing was changed.',
                              true,
                            );
                          }
                        }}
                      />
                    </section>
                    <section className="panel">
                      <h2>About this studio</h2>
                      <p className="muted">
                        Crafted for ITZ Engineering and I.T.Z Metal Works Ltd. A focused workspace
                        for quotations, invoicing and everyday business records.
                      </p>
                      <span className="badge issued">Version 1.0</span>
                    </section>
                  </div>
                </div>
              </>
            )}
            <footer className="app-footer">
              <span>
                ITZ ENGINEERING <span className="footer-dot">/</span> BUILT FOR THE BUSINESS OF
                MAKING.
              </span>
              <span>{new Date().getFullYear()} · Business Studio</span>
            </footer>
          </main>
        )}
      </div>
      {notice && (
        <div
          className={'toast ' + (notice.error ? 'toast-error' : '')}
          role={notice.error ? 'alert' : 'status'}
        >
          <span>{notice.error ? <CircleHelp size={18} /> : <Check size={18} />}</span>
          <p>{notice.text}</p>
          <button
            className="icon-button"
            aria-label="Dismiss message"
            onClick={() => setNotice(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {recordForm && (
        <RecordModal
          form={recordForm}
          workspace={w}
          onSave={commit}
          onClose={() => setRecordForm(null)}
        />
      )}
      {selectedDoc && (
        <Modal
          wide
          title={`${selectedDoc.number} · ${selectedDoc.client.name}`}
          onClose={() => {
            if (savingRef.current) return;
            setSelected(null);
            setPayment(false);
          }}
        >
          <div className="document-actions" inert={saving}>
            <span
              title={
                !cloudLoaded
                  ? 'Connect your cloud workspace to share a client link.'
                  : selectedDoc.status === 'draft'
                    ? 'Issue this document before creating a client link.'
                    : undefined
              }
            >
              <button
                className="button"
                disabled={!cloudLoaded || selectedDoc.status === 'draft' || linkBusy}
                onClick={() => openClientLink(selectedDoc)}
              >
                Client link
              </button>
              {(!cloudLoaded || selectedDoc.status === 'draft') && (
                <small>{!cloudLoaded ? 'Cloud mode only' : 'Issue document first'}</small>
              )}
            </span>
            <span className={'badge ' + statusOf(selectedDoc)}>{statusOf(selectedDoc)}</span>
            <div className="actions">
              <button className="button" onClick={() => pdf(selectedDoc)}>
                <Download size={16} />
                Download PDF
              </button>
              <button className="button" onClick={() => window.print()}>
                <Printer size={16} />
                Print
              </button>
              {selectedDoc.client.email && (
                <a
                  className="button"
                  href={`mailto:${encodeURIComponent(selectedDoc.client.email)}?subject=${encodeURIComponent(selectedDoc.number + ' · ' + selectedDoc.company.name)}&body=${encodeURIComponent(`Hello ${selectedDoc.client.name},\n\nPlease find ${selectedDoc.kind} ${selectedDoc.number} for ${money(totals(selectedDoc).total, selectedDoc.currency)}.\n\nDue: ${formatDate(selectedDoc.dueDate)}\n\n${selectedDoc.company.name}\n${selectedDoc.company.phone}\n\n[Attach the downloaded PDF before sending.]`)}`}
                >
                  <Mail size={16} />
                  Email draft
                </a>
              )}
              <button className="button" onClick={() => duplicate(selectedDoc)}>
                <Copy size={16} />
                Duplicate
              </button>
              {selectedDoc.kind === 'quotation' && selectedDoc.status !== 'void' && (
                <button className="button primary" onClick={() => duplicate(selectedDoc, true)}>
                  Convert to invoice
                </button>
              )}
              {selectedDoc.status !== 'void' && (
                <button
                  className="button primary"
                  onClick={() => {
                    setEditor(selectedDoc);
                    setSelected(null);
                  }}
                >
                  {selectedDoc.status === 'draft' ? 'Edit draft' : 'Edit document'}
                </button>
              )}
              {selectedDoc.kind === 'invoice' &&
                selectedDoc.status === 'issued' &&
                totals(selectedDoc).balance > 0 && (
                  <button className="button primary" onClick={() => setPayment(!payment)}>
                    <Plus size={16} />
                    Record payment
                  </button>
                )}
            </div>
          </div>
          {notice?.error && (
            <p className="error" role="alert">
              {notice.text}
            </p>
          )}
          {payment && (
            <form
              className="payment-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const amount = Number(f.get('amount'));
                if (amount <= 0 || amount > totals(selectedDoc).balance) {
                  notify('Payment must be positive and no more than the balance.', true);
                  return;
                }
                if (
                  await saveDocument({
                    ...selectedDoc,
                    payments: [
                      ...selectedDoc.payments,
                      {
                        id: uid(),
                        amount,
                        date: String(f.get('date')),
                        method: String(f.get('method')),
                        reference: String(f.get('reference')),
                      },
                    ],
                    updatedAt: new Date().toISOString(),
                  })
                )
                  setPayment(false);
              }}
            >
              <fieldset className="form-fields" disabled={saving}>
              <h3>Record a received payment</h3>
              <div className="form-grid">
                <Field label={`Amount (${selectedDoc.currency})`}>
                  <input
                    name="amount"
                    type="number"
                    min={['UGX', 'JPY'].includes(selectedDoc.currency) ? 1 : 0.01}
                    max={totals(selectedDoc).balance}
                    step={['UGX', 'JPY'].includes(selectedDoc.currency) ? 1 : 0.01}
                    required
                    defaultValue={totals(selectedDoc).balance}
                  />
                </Field>
                <Field label="Payment date">
                  <input name="date" type="date" max={today()} required defaultValue={today()} />
                </Field>
                <Field label="Payment method">
                  <select name="method">
                    <option>Bank transfer</option>
                    <option>Mobile money</option>
                    <option>Cash</option>
                    <option>Cheque</option>
                    <option>Other</option>
                  </select>
                </Field>
                <Field label="Reference">
                  <input name="reference" placeholder="Transaction or receipt reference" />
                </Field>
              </div>
              <button className="button primary" disabled={saving}>
                Save payment
              </button>
              <p className="muted small-text">
                This records money already received; it does not charge the client.
              </p>
              </fieldset>
            </form>
          )}
          <div className="full-preview print-area">
            <DocumentView doc={selectedDoc} />
          </div>
          {selectedDoc.status !== 'void' && <DocumentAttachments key={selectedDoc.id} documentId={selectedDoc.id} invoice={selectedDoc.kind === 'invoice'} />}
          {selectedDoc.status !== 'draft' && (
            <section className="audit-trail" aria-labelledby="audit-trail-title">
              <div className="audit-trail-heading">
                <div>
                  <h3 id="audit-trail-title">Post-issue audit trail</h3>
                  <p>
                    Each saved change keeps the complete document version from immediately before
                    that change.
                  </p>
                </div>
                <span>
                  {selectedDoc.auditTrail.length}{' '}
                  {selectedDoc.auditTrail.length === 1 ? 'revision' : 'revisions'}
                </span>
              </div>
              {selectedDoc.auditTrail.length ? (
                <ol>
                  {[...selectedDoc.auditTrail].reverse().map((entry: DocumentAuditEntry) => {
                    const timestamp = new Date(entry.changedAt);
                    const dateLabel = Number.isNaN(timestamp.getTime())
                      ? entry.changedAt
                      : new Intl.DateTimeFormat(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(timestamp);
                    return (
                      <li key={entry.id}>
                        <div className="audit-entry-heading">
                          <strong>
                            {entry.action === 'voided' ? 'Document voided' : 'Document edited'}
                          </strong>
                          <time dateTime={entry.changedAt}>
                            {dateLabel} · {entry.actor}
                          </time>
                        </div>
                        <p>
                          Changed:{' '}
                          {entry.changedFields
                            .map((field) => auditFieldLabels[field] ?? field)
                            .join(', ')}
                        </p>
                        <details className="audit-revision">
                          <summary>View previous version</summary>
                          <div className="full-preview audit-preview">
                            <DocumentView doc={entry.previous} />
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="muted">No changes have been saved since this document was issued.</p>
              )}
            </section>
          )}
          <div className="document-management">
            {selectedDoc.status === 'draft' ? (
              <button
                className="button danger"
                onClick={async () => {
                  if (
                    window.confirm('Delete this draft permanently?') &&
                    (await commit({
                      ...w,
                      documents: w.documents.filter((d) => d.id !== selectedDoc.id),
                    }))
                  )
                    setSelected(null);
                }}
              >
                <Trash2 size={16} />
                Delete draft
              </button>
            ) : selectedDoc.status === 'issued' && selectedDoc.payments.length === 0 ? (
              <button
                className="button danger"
                onClick={async () => {
                  if (
                    window.confirm(
                      'Void this document? It will remain in your records and be excluded from reports.',
                    )
                  )
                    await saveDocument({
                      ...selectedDoc,
                      status: 'void',
                      updatedAt: new Date().toISOString(),
                    });
                }}
              >
                Void document
              </button>
            ) : (
              <p className="muted">
                {selectedDoc.status === 'void'
                  ? 'Voided documents remain in your records and cannot be edited.'
                  : 'Issued documents remain in your records. Use Edit document to make an audited revision.'}
              </p>
            )}
            {selectedDoc.payments.length > 0 && (
              <details>
                <summary>Correct a payment record</summary>
                <p className="muted">Remove a mistaken entry, then record the correct payment.</p>
                {selectedDoc.payments.map((p) => (
                  <div className="payment-entry" key={p.id}>
                    <span>
                      {formatDate(p.date)} · {p.method} · {money(p.amount, selectedDoc.currency)}
                    </span>
                    <button
                      className="text-button danger"
                      onClick={() => {
                        if (
                          window.confirm('Remove this payment entry? This does not refund money.')
                        )
                          saveDocument({
                            ...selectedDoc,
                            payments: selectedDoc.payments.filter((x) => x.id !== p.id),
                            updatedAt: new Date().toISOString(),
                          });
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </details>
            )}
          </div>
        </Modal>
      )}
      {clientLinkDocument && cloudLoaded && (
        <ClientLinkDialog
          doc={clientLinkDocument}
          state={clientLinks}
          refresh={refreshClientLinks}
          onClose={() => setClientLinkDocument(null)}
        />
      )}
      {authOpen && (
        <AuthDialog
          authMode={authMode}
          setAuthMode={setAuthMode}
          authError={authError}
          setAuthError={setAuthError}
          authBusy={authBusy}
          setAuthBusy={setAuthBusy}
          role={role}
          cloudLoaded={cloudLoaded}
          onClose={() => {
            if (!role || !cloudLoaded) {
              setAuthError('An authorized administrator sign-in is required.');
              return;
            }
            setAuthOpen(false);
            setAuthError('');
          }}
          onSignedIn={async (profile, email) => {
            setRole(profile.role);
            setUser(profile.email || email);
            setAuthOpen(false);
            setAuthError('');
            setReady(true);
            notify(`Signed in as ${profile.displayName}.`);
            await openCloud();
          }}
          onRetryCloud={openCloud}
        />
      )}
      {help && (
        <Modal title="A little guide to your workspace" onClose={() => setHelp(false)}>
          <div className="modal-body guide">
            <h3>1. Make it yours</h3>
            <p>
              Check your business name, contact details, currency and payment instructions in
              Settings.
            </p>
            <h3>2. Bring the work together</h3>
            <p>
              Save clients and reusable materials or services. Create an invoice or quotation, add
              quantities and prices, then customise its template, typeface and measurement tables.
            </p>
            <h3>3. Review, issue, export</h3>
            <p>
              Save drafts while you work. Issue a document when it is ready. Download a PDF or print
              it. Email draft opens your mail app; attach the PDF before sending.
            </p>
            <h3>4. Keep track of payments</h3>
            <p>
              Record deposits and final payments against issued invoices. Status and balances update
              automatically. Add paid expenses to see net cash movement in Reports.
            </p>
            <h3>5. Keep your records safe</h3>
            <p>
              All records save to one shared Supabase workspace. Sign in on any device to access the
              same records. Export JSON backups or import legacy device records in Settings.
            </p>
            <h3>6. Explore designs with clients</h3>
            <p>
              In Client Lab, prepare a window, door, gate or framed-panel concept. Choose what the
              client can change, save the draft, publish a revision and create a private link.
              Review their options and notes before confirming dimensions, price or fabrication. Lab
              history needs a separate database backup. Revoke or archive links when finished.
            </p>
            <h3>Document integrity</h3>
            <p>
              Issued documents keep their original business and client details. Duplicate to revise
              them; void unpaid documents when necessary. Quotations are excluded from receivables.
              Tax defaults to zero and is set per document.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
type InfrastructureSnapshot = {
  deployment: {
    environment: string;
    url: string;
    region: string;
    commit: string;
    runtime: string;
  };
  services: {
    supabaseAuth: string;
    workspaceDatabase: string;
    workspaceDatabaseDetail: string;
  };
};

function InfrastructurePanel({ email }: { email: string }) {
  const [snapshot, setSnapshot] = useState<InfrastructureSnapshot | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSnapshot(null);
    void (async () => {
      try {
        const response = await fetch('/api/admin/infrastructure', { cache: 'no-store' });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || 'Could not load infrastructure status.');
        if (active) setSnapshot(body);
      } catch (reason) {
        if (active)
          setError(
            reason instanceof Error ? reason.message : 'Could not load infrastructure status.',
          );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  return (
    <>
      <SectionTitle
        eyebrow="TECHNICAL ADMIN"
        title="Running infrastructure"
        description="Live deployment metadata and a server-side check of the Supabase workspace service."
        actions={
          <button
            className="button"
            disabled={loading}
            onClick={() => setRefreshKey((key) => key + 1)}
          >
            {loading ? 'Checking…' : 'Refresh status'}
          </button>
        }
      />
      {error && (
        <p className="error infrastructure-error" role="alert">
          {error}
        </p>
      )}
      <div className="infrastructure-grid">
        <section className="panel infrastructure-card">
          <div className="panel-heading">
            <div>
              <h2>Vercel deployment</h2>
              <p>Server-reported deployment and runtime metadata</p>
            </div>
            <Server size={22} className="blue-icon" />
          </div>
          <dl>
            <div>
              <dt>Environment</dt>
              <dd>{snapshot?.deployment.environment || (loading ? 'Checking…' : 'Unknown')}</dd>
            </div>
            <div>
              <dt>Deployment URL</dt>
              <dd>{snapshot?.deployment.url || 'Not reported'}</dd>
            </div>
            <div>
              <dt>Region</dt>
              <dd>{snapshot?.deployment.region || 'Not reported'}</dd>
            </div>
            <div>
              <dt>Commit</dt>
              <dd>{snapshot?.deployment.commit || 'Not reported'}</dd>
            </div>
            <div>
              <dt>Runtime</dt>
              <dd>{snapshot?.deployment.runtime || 'Not reported'}</dd>
            </div>
            <div>
              <dt>Signed in as</dt>
              <dd>{email}</dd>
            </div>
          </dl>
        </section>
        <section className="panel infrastructure-card">
          <div className="panel-heading">
            <div>
              <h2>Service health</h2>
              <p>Checks are run from an authenticated server request</p>
            </div>
            <ShieldCheck size={22} className="blue-icon" />
          </div>
          <dl>
            <div>
              <dt>Supabase Auth</dt>
              <dd>
                <span className="service-status healthy">
                  {snapshot?.services.supabaseAuth || (loading ? 'Checking…' : 'Unknown')}
                </span>
              </dd>
            </div>
            <div>
              <dt>Workspace database</dt>
              <dd
                className={
                  snapshot?.services.workspaceDatabase === 'Connected'
                    ? 'service-status healthy'
                    : snapshot
                      ? 'service-status degraded'
                      : ''
                }
              >
                {snapshot?.services.workspaceDatabase || (loading ? 'Checking…' : 'Unknown')}
              </dd>
            </div>
          </dl>
          <p className="infrastructure-detail">
            {snapshot?.services.workspaceDatabaseDetail || 'No database check has completed yet.'}
          </p>
        </section>
      </div>
      <p className="infrastructure-footnote">
        Only non-secret platform metadata is displayed here. Keys, environment variable values,
        customer records and server internals are not exposed.
      </p>
    </>
  );
}

function AuthDialog({
  authMode,
  setAuthMode,
  authError,
  setAuthError,
  authBusy,
  setAuthBusy,
  role,
  cloudLoaded,
  onClose,
  onSignedIn,
  onRetryCloud,
}: {
  authMode: 'signin' | 'reset' | 'update';
  setAuthMode: (mode: 'signin' | 'reset' | 'update') => void;
  authError: string;
  setAuthError: (msg: string) => void;
  authBusy: boolean;
  setAuthBusy: (busy: boolean) => void;
  role: 'business_admin' | 'technical_admin' | null;
  cloudLoaded: boolean;
  onClose: () => void;
  onSignedIn: (
    profile: { role: 'business_admin' | 'technical_admin'; email?: string; displayName: string },
    email: string,
  ) => Promise<void>;
  onRetryCloud: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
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

  const title =
    authMode === 'reset'
      ? 'Reset your password'
      : authMode === 'update'
        ? 'Choose a new password'
        : 'Sign in to ITZ Studio';

  return (
    <dialog
      ref={ref}
      aria-labelledby="auth-dialog-heading"
      className="modal auth-modal"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="auth-split">
        <div className="auth-showcase">
          <div className="auth-showcase-brand">
            <img src="/brand/logo/helmet.webp" alt="" width={44} height={44} />
            <div>
              <strong>ITZ ENGINEERING</strong>
              <span>Business Studio</span>
            </div>
          </div>
          <div className="auth-showcase-body">
            <img
              src="/brand/logo/emblem-mono-navy.webp"
              alt=""
              className="auth-showcase-emblem"
              width={170}
              height={88}
            />
            <h3>Measured workmanship, from brief to final receipt.</h3>
            <p>
              Manage itemised quotations, invoices, client links, recorded payments and source
              records inside one shared cloud workspace.
            </p>
          </div>
          <div className="auth-showcase-meta">
            <MapPin size={14} />
            <span>I.T.Z METAL WORKS LTD · BWAISE, KAMPALA</span>
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-panel-header">
            <h2 id="auth-dialog-heading">{title}</h2>
            {role && cloudLoaded && (
              <button className="icon-button" aria-label="Close dialog" onClick={onClose}>
                <X size={18} />
              </button>
            )}
          </div>
          <form
            className="auth-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setAuthBusy(true);
              setAuthError('');
              const f = new FormData(e.currentTarget);
              const email = String(f.get('email') || '');
              const password = String(f.get('password') || '');
              try {
                const client = createClient();
                if (authMode === 'reset') {
                  const { error } = await client.auth.resetPasswordForEmail(email, {
                    redirectTo: window.location.origin + '/auth/callback?recovery=1',
                  });
                  if (error) throw error;
                  setAuthError('If that account exists, a password reset link has been sent.');
                } else if (authMode === 'update') {
                  const { error } = await client.auth.updateUser({ password });
                  if (error) throw error;
                  setAuthMode('signin');
                  setAuthError('Password updated. Sign in to open your workspace.');
                } else {
                  const { error } = await client.auth.signInWithPassword({ email, password });
                  if (error) throw error;
                  const response = await fetch('/api/auth/profile', { cache: 'no-store' });
                  const profile = await response.json();
                  if (!response.ok) {
                    await client.auth.signOut();
                    throw new Error(profile.error || 'This account is not authorized.');
                  }
                  await onSignedIn(profile, email);
                }
              } catch (err) {
                setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
              } finally {
                setAuthBusy(false);
              }
            }}
          >
            <p className="muted">
              Sign in with an administrator account. Only the business and technical admin accounts
              configured for this app can continue.
            </p>
            {authMode !== 'update' && (
              <Field label="Email address">
                <input name="email" type="email" autoComplete="email" required />
              </Field>
            )}
            {authMode !== 'reset' && (
              <Field label="Password">
                <input
                  name="password"
                  type="password"
                  minLength={authMode === 'signin' ? 1 : 12}
                  autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                  required
                />
              </Field>
            )}
            {authError && (
              <p className="auth-message" role="status">
                {authError}
              </p>
            )}
            <button className="button primary" disabled={authBusy}>
              {authBusy
                ? 'Please wait…'
                : authMode === 'signin'
                  ? 'Sign in'
                  : authMode === 'reset'
                    ? 'Send reset link'
                    : 'Update password'}
            </button>
            {role && !cloudLoaded && (
              <button type="button" className="button" disabled={authBusy} onClick={onRetryCloud}>
                Retry cloud connection
              </button>
            )}
            <div className="auth-links">
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setAuthMode(authMode === 'reset' ? 'signin' : 'reset');
                  setAuthError('');
                }}
              >
                {authMode === 'reset' ? 'Back to sign in' : 'Forgot password?'}
              </button>
              <a className="text-button" href="/">
                ← Public website
              </a>
            </div>
          </form>
        </div>
      </div>
    </dialog>
  );
}

function CashChart({ workspace, currency }: { workspace: Workspace; currency: Currency }) {
  const base = new Date(today() + 'T12:00:00Z');
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - 5 + i, 1));
    const key = date.toISOString().slice(0, 7);
    const incoming = workspace.documents
      .filter((d) => d.kind === 'invoice' && d.status === 'issued' && d.currency === currency)
      .flatMap((d) => d.payments)
      .filter((p) => p.date.startsWith(key))
      .reduce((a, p) => a + p.amount, 0);
    const outgoing = workspace.expenses
      .filter((e) => e.currency === currency && e.date.startsWith(key))
      .reduce((a, e) => a + e.amount, 0);
    return {
      key,
      label: date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }),
      incoming,
      outgoing,
    };
  });
  const totalIn = months.reduce((a, m) => a + m.incoming, 0);
  const totalOut = months.reduce((a, m) => a + m.outgoing, 0);
  const net = totalIn - totalOut;
  const max = Math.max(1, ...months.flatMap((m) => [m.incoming, m.outgoing]));
  return (
    <>
      <div
        className="cash-chart"
        role="img"
        aria-label={`Cash received and expenses paid for the last six months in ${currency}`}
      >
        <div className="chart-grid" />
        {months.map((m) => (
          <div className="month-bars" key={m.key}>
            <div className="bar-pair">
              <div
                className="bar incoming"
                style={{ height: Math.max(m.incoming ? 4 : 0, (m.incoming / max) * 100) + '%' }}
                title={`${m.label} received: ${money(m.incoming, currency)}`}
              />
              <div
                className="bar outgoing"
                style={{ height: Math.max(m.outgoing ? 4 : 0, (m.outgoing / max) * 100) + '%' }}
                title={`${m.label} expenses: ${money(m.outgoing, currency)}`}
              />
            </div>
            <span>{m.label}</span>
          </div>
        ))}
      </div>
      <div className="chart-legend">
        <span>
          <i />
          Received ({money(totalIn, currency)})
        </span>
        <span>
          <i />
          Expenses ({money(totalOut, currency)})
        </span>
        <span className={'chart-net-pill ' + (net > 0 ? 'positive' : net < 0 ? 'negative' : '')}>
          Net: {money(net, currency)}
        </span>
      </div>
      <details className="chart-data">
        <summary>View exact figures</summary>
        <table className="data-table">
          <thead>
            <tr>
              <th>Month</th>
              <th className="number">Received</th>
              <th className="number">Expenses</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.key}>
                <td>{m.key}</td>
                <td className="number">{money(m.incoming, currency)}</td>
                <td className="number">{money(m.outgoing, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
