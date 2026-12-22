import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyWorkspace, newDocument, type Invoice, type Workspace } from '../src/lib/business';
import { addClientProfiles, profileCandidates } from '../src/lib/client-profiles';
import { buildReport, reportCsv } from '../src/lib/reports';
import { createReportPdf } from '../src/lib/report-pdf';
import { newLabDesign } from '../src/lib/client-lab';
import {
  buildMetalwork,
  metalworkToObj,
  metalworkViews,
  projectMetalwork,
} from '../src/lib/metalwork-geometry';
import { createDesignPdf } from '../src/lib/design-pdf';

function invoice(id: string, client = 'a', currency: Invoice['currency'] = 'UGX'): Invoice {
  return {
    ...newDocument(emptyWorkspace()),
    id,
    number: `I-${id}`,
    status: 'issued',
    client: {
      id: client,
      name: client === 'a' ? 'All fix' : 'Other client',
      email: '',
      phone: '',
      address: '',
      tin: '',
    },
    currency,
    issueDate: '2026-10-01',
    dueDate: '2026-10-31',
    items: [
      {
        id: 'line',
        description: 'Steel gate',
        measurement: '3600 x 2100 mm',
        quantity: 1,
        unit: 'pcs',
        price: 1000,
      },
    ],
    payments: [],
  };
}
function workspace(): Workspace {
  const w = emptyWorkspace();
  const old = invoice('old');
  old.payments = [
    { id: 'p1', date: '2026-11-05', amount: 250, method: 'Cash', reference: 'R1' },
    { id: 'p2', date: '2026-12-01', amount: 150, method: 'Cash', reference: '' },
  ];
  const current = invoice('current');
  current.issueDate = '2026-11-20';
  current.dueDate = '2026-12-20';
  const other = invoice('other', 'b');
  other.payments = [
    { id: 'private', date: '2026-11-05', amount: 300, method: 'Bank', reference: 'OTHER-PRIVATE' },
  ];
  const usd = invoice('usd', 'a', 'USD');
  usd.items[0].price = 0.3;
  usd.payments = [
    { id: 'u1', date: '2026-11-03', amount: 0.1, method: 'Bank', reference: '' },
    { id: 'u2', date: '2026-11-04', amount: 0.2, method: 'Bank', reference: '' },
  ];
  const quote = { ...invoice('quote'), kind: 'quotation' as const, issueDate: '2026-11-01' };
  w.documents = [
    old,
    current,
    other,
    usd,
    quote,
    { ...invoice('draft'), status: 'draft' },
    { ...invoice('void'), status: 'void' },
  ];
  w.expenses = [
    {
      id: 'e1',
      date: '2026-11-04',
      description: 'Workshop supplies',
      vendor: 'Supplier',
      category: 'Materials',
      amount: 100,
      currency: 'UGX',
      reference: 'E1',
    },
  ];
  return w;
}

test('report document totals exclude later payments but retain payments before the period', () => {
  const w = emptyWorkspace();
  const d = invoice('cutoff', 'a', 'GBP');
  d.issueDate = '2026-10-01';
  d.items[0].price = 100;
  d.payments = [
    { id: 'before', date: '2026-10-01', amount: 20, method: 'Cash', reference: '' },
    { id: 'on-cutoff', date: '2026-10-31', amount: 30, method: 'Cash', reference: '' },
    { id: 'after', date: '2026-11-01', amount: 50, method: 'Cash', reference: '' },
  ];
  w.documents = [d];
  const all = buildReport(w, { currency: 'GBP', to: '2026-10-31' });
  expectCutoff(all);
  const period = buildReport(w, { currency: 'GBP', from: '2026-10-15', to: '2026-10-31' });
  assert.equal(period.summary.received, 30);
  assert.equal(period.balances[0].paid, 50);
  assert.equal(period.summary.outstanding, 50);
  function expectCutoff(report: ReturnType<typeof buildReport>) {
    assert.equal(report.documents[0].paid, 50);
    assert.equal(report.documents[0].balance, 50);
    assert.equal(report.balances[0].paid, report.documents[0].paid);
    assert.equal(report.balances[0].balance, report.documents[0].balance);
  }
});
test('requested profiles are name-only, preserve existing records and add idempotently', () => {
  const w = emptyWorkspace(),
    candidates = profileCandidates(w).candidates;
  assert.deepEqual(
    candidates.map((c) => c.client.name),
    ['All fix', 'Mr Jesse'],
  );
  assert.ok(candidates.every((c) => !c.client.email && !c.client.phone));
  const next = addClientProfiles(
    w,
    candidates.map((c) => c.client.id),
  );
  assert.equal(next.clients.length, 2);
  assert.deepEqual(
    addClientProfiles(
      next,
      candidates.map((c) => c.client.id),
    ),
    next,
  );
  assert.equal(w.clients.length, 0);
});
test('profile recovery preserves IDs, flags conflicting names and never rewrites invoices', () => {
  const w = emptyWorkspace(),
    doc = invoice('one');
  w.documents = [doc];
  const next = addClientProfiles(w, [doc.client.id]);
  assert.deepEqual(next.clients, [doc.client]);
  assert.equal(next.documents, w.documents);
  w.documents.push({ ...invoice('two'), client: { ...doc.client, name: 'Different recipient' } });
  assert.equal(profileCandidates(w).conflicts.length, 1);
  assert.ok(!profileCandidates(w).candidates.some((c) => c.client.id === doc.client.id));
});
test('client report separates issue/payment dates and uses all earlier invoices for cut-off balances', () => {
  const r = buildReport(workspace(), {
    currency: 'UGX',
    clientId: 'a',
    from: '2026-11-01',
    to: '2026-11-30',
  });
  assert.equal(r.summary.invoiced, 1000);
  assert.equal(r.summary.quoted, 1000);
  assert.equal(r.summary.received, 250);
  assert.equal(r.summary.outstanding, 1750);
  assert.equal(r.summary.opening, 1000);
  assert.equal(r.summary.overdue, 750);
  assert.equal(r.summary.expenses, null);
  assert.equal(r.expenses.length, 0);
  assert.deepEqual(
    r.payments.map((p) => p.id),
    ['p1'],
  );
  assert.equal(
    r.aging.reduce((n, a) => n + a.amount, 0),
    r.summary.outstanding,
  );
  assert.ok(!JSON.stringify(r).includes('OTHER-PRIVATE'));
});
test('currency totals retain exact cents and business cash deducts expenses only in scope', () => {
  const usd = buildReport(workspace(), { currency: 'USD', clientId: 'a', to: '2026-11-30' });
  assert.equal(usd.summary.received, 0.3);
  assert.equal(usd.summary.outstanding, 0);
  const all = buildReport(workspace(), { currency: 'UGX', from: '2026-11-01', to: '2026-11-30' });
  assert.equal(all.summary.received, 550);
  assert.equal(all.summary.net, 450);
});
test('same-name clients stay isolated by ID and date boundaries are inclusive', () => {
  const w = workspace();
  w.documents.find((d) => d.id === 'other')!.client.name = 'All fix';
  const r = buildReport(w, {
    currency: 'UGX',
    clientId: 'a',
    from: '2026-11-05',
    to: '2026-11-05',
  });
  assert.equal(r.payments.length, 1);
  assert.equal(r.summary.received, 250);
  assert.ok(!reportCsv(r, 'payments').includes('OTHER-PRIVATE'));
});
test('invalid report dates and duplicate payment records fail explicitly', () => {
  assert.throws(() =>
    buildReport(workspace(), { currency: 'UGX', from: '2026-12-01', to: '2026-11-01' }),
  );
  assert.throws(() => buildReport(workspace(), { currency: 'UGX', to: '2026-02-30' }));
  const w = workspace();
  w.documents[0].payments.push(w.documents[0].payments[0]);
  assert.throws(() => buildReport(w, { currency: 'UGX' }), /Duplicate payment/);
});
test('report CSV guards formulas, and paginated PDF excludes another client and internal audit', () => {
  const w = workspace();
  w.documents[0].payments[0].reference = '  =HYPERLINK("https://example.test")';
  const r = buildReport(w, { currency: 'UGX', clientId: 'a', to: '2026-11-30' });
  assert.match(reportCsv(r, 'payments'), /'  =HYPERLINK/);
  const pdf = createReportPdf(r);
  assert.ok(pdf.getNumberOfPages() > 1);
  const output = pdf.output();
  assert.match(output, /ITZ/);
  assert.ok(!output.includes('OTHER-PRIVATE'));
  assert.match(output, /Steel gate/);
});
test('all concept templates have finite closed meshes and valid indexed OBJ faces', () => {
  for (const template of [
    'sliding-window',
    'casement-window',
    'hinged-door',
    'double-gate',
    'sliding-gate',
    'screen',
  ] as const) {
    const d = newLabDesign(template);
    const model = buildMetalwork(d.spec, template, 75);
    assert.ok(model.vertices.length > 0);
    assert.ok(model.vertices.flat().every(Number.isFinite));
    assert.ok(
      model.faces.every(
        (f) =>
          f.indices.length === 4 && f.indices.every((i) => i >= 0 && i < model.vertices.length),
      ),
    );
    assert.equal(
      metalworkToObj(model)
        .split('\n')
        .filter((l) => l.startsWith('v ')).length,
      model.vertices.length,
    );
    for (const view of Object.values(metalworkViews)) {
      const p = projectMetalwork(model, view);
      assert.ok(p.polygons.length > 0);
      assert.ok(p.polygons.every((f) => f.points.flat().every(Number.isFinite)));
    }
  }
});
test('opening moves real geometry; screen stays fixed and extreme inputs remain bounded', () => {
  const d = newLabDesign('hinged-door');
  assert.notDeepEqual(
    buildMetalwork(d.spec, d.template, 0).vertices,
    buildMetalwork(d.spec, d.template, 100).vertices,
  );
  assert.deepEqual(
    buildMetalwork(d.spec, 'screen', 0).vertices,
    buildMetalwork(d.spec, 'screen', 100).vertices,
  );
  const model = buildMetalwork(
    { ...d.spec, width: NaN, height: Infinity, panels: 1e10, mesh: true, pattern: 'grid' },
    d.template,
    NaN,
  );
  assert.ok(model.vertices.flat().every(Number.isFinite));
  assert.ok(model.faces.length < 5000);
});
test('design PDF contains four geometry views and the current specification', () => {
  const d = newLabDesign();
  const pdf = createDesignPdf(d, { ...d.spec, width: 1650 }, 50);
  assert.equal(pdf.getNumberOfPages(), 5);
  assert.match(pdf.output(), /1650/);
  assert.match(pdf.output(), /PLAN VIEW/);
  assert.match(pdf.output(), /Current concept option/);
});
