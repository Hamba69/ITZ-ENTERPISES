import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyWorkspace, newDocument, totals } from '../src/lib/business';
import { importCompletedJob, type CompletedJob } from '../src/lib/completed-job-import';
const job: CompletedJob = {
  id: 'storage',
  title: 'Storage compartments',
  client: 'Owner-confirmed client',
  location: 'Matuga',
  source: 'source-008',
  reference: 'Q-ITZ-2026-014',
  quotationDate: '2026-12-14',
  quotedAmount: 1373000,
  scope: 'Steel and timber storage',
  notes: 'Owner confirmed',
  paymentDate: '2026-12-17',
};
test('reconstructed paid job preserves provenance, dates, exact amount and idempotence', () => {
  const w = importCompletedJob(emptyWorkspace(), job);
  const d = w.documents[0];
  assert.equal(d.kind, 'invoice');
  assert.equal(d.status, 'issued');
  assert.equal(totals(d).balance, 0);
  assert.equal(d.payments[0].date, '2026-12-17');
  assert.equal(d.payments[0].reference, '');
  assert.match(d.notes, /newly prepared record/);
  assert.match(d.notes, /Q-ITZ-2026-014/);
  assert.equal(importCompletedJob(w, job), w);
});
test('undated jobs stay out of dated cashflow and existing likely invoices stop duplicate import', () => {
  assert.throws(
    () => importCompletedJob(emptyWorkspace(), { ...job, paymentDate: null }),
    /payment date/,
  );
  const w = importCompletedJob(emptyWorkspace(), job);
  w.documents[0].notes = 'Existing invoice';
  assert.throws(() => importCompletedJob(w, job), /already exists/);
  const original = emptyWorkspace();
  const q = newDocument(original, 'quotation');
  q.number = job.reference;
  q.items = [
    {
      id: 'one',
      description: 'Different source value',
      measurement: '',
      quantity: 1,
      unit: 'job',
      price: 10,
    },
  ];
  q.client = { id: 'client', name: 'Client', email: '', phone: '', address: '', tin: '' };
  original.documents = [q];
  assert.throws(() => importCompletedJob(original, job), /differs/);
});
