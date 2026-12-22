import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { emptyWorkspace, newDocument } from '../src/lib/business';
import {
  projectReviewerRecords,
  reviewerFigures,
  confirmedJobValue,
  ownerReviewConfirmation,
  type ReviewerRecord,
} from '../src/lib/reviewer-records';
import snapshot from '../src/data/reviewer-snapshot.json';
import gallery from '../src/data/gallery-images.json';
import sources from '../src/lib/source-catalogue.json';
import assets from '../src/data/brand-assets.json';
import { buildReviewerPdf } from '../src/lib/reviewer-pdf';

test('reviewer projection omits private identity, banking, notes and payment references', () => {
  const w = emptyWorkspace();
  const d = newDocument(w);
  d.number = 'I-ITZ-2026-001';
  d.kind = 'invoice';
  d.status = 'issued';
  d.client = {
    id: 'PRIVATE_ID',
    name: 'PRIVATE_CLIENT',
    email: 'private@example.test',
    phone: 'PRIVATE_PHONE',
    address: 'PRIVATE_ADDRESS',
    tin: 'PRIVATE_TAX',
  };
  d.company.paymentDetails = 'PRIVATE_BANK';
  d.notes = 'PRIVATE_NOTES';
  d.project = 'PRIVATE_PROJECT';
  d.items = [
    {
      id: 'PRIVATE_ITEM_ID',
      description: 'Steel fabrication',
      measurement: '40 x 40 mm',
      quantity: 1,
      unit: 'job',
      price: 1000,
    },
  ];
  d.payments = [
    {
      id: 'PRIVATE_PAYMENT_ID',
      amount: 1000,
      date: '2026-12-17',
      method: 'PRIVATE_METHOD',
      reference: 'PRIVATE_REFERENCE',
    },
  ];
  w.documents = [d];
  const result = projectReviewerRecords(w);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE_|private@example/);
  assert.equal(result[0].total, 1000);
  assert.equal(result[0].paid, 1000);
  assert.equal(result[0].sourceReference, 'Q-ITZ-2026-015');
  d.number = 'UNREVIEWED';
  assert.throws(() => projectReviewerRecords(w), /Unreviewed/);
});
test('reviewer snapshot reconciles all current documents without adding quotation and invoice values', () => {
  const f = reviewerFigures(snapshot.records as ReviewerRecord[]);
  assert.deepEqual(f, snapshot.figures);
  assert.equal(f.documents, 20);
  assert.equal(f.invoices, 3);
  assert.equal(f.quotations, 17);
  assert.equal(snapshot.records.length, 22);
  assert.equal(confirmedJobValue, 30637920);
  assert.deepEqual(ownerReviewConfirmation, {
    asOf: '2026-12-22',
    minimumCompletedWorkUgx: 100_000_000,
    minimumWorkspaceJobsCompletedPercent: 85,
  });
  assert.deepEqual(f.currencies[0], {
    currency: 'UGX',
    invoiceValue: 15199720,
    recordedPayments: 15199720,
    invoiceBalance: 0,
    quotationValue: 55008720,
    pricedQuotations: 16,
    unpricedQuotations: 1,
  });
  assert.equal(new Set(snapshot.records.map((d) => d.id)).size, 22);
  assert.equal(
    snapshot.records.filter((d) => d.source === 'historical').every((d) => d.date === null),
    true,
  );
  const modified = structuredClone(snapshot.records) as ReviewerRecord[];
  modified.find((d) => d.kind === 'invoice')!.status = 'Void';
  assert.equal(reviewerFigures(modified).currencies[0].invoiceValue, 12161720);
});
test('reviewer PDF pack includes all references and is generated only from public records', () => {
  const pdf = buildReviewerPdf(snapshot.records as ReviewerRecord[], snapshot.asOf);
  assert.ok(pdf.getNumberOfPages() >= 22);
  const raw = pdf.output();
  for (const record of snapshot.records) assert.ok(raw.includes(record.reference));
  assert.doesNotMatch(raw, /PRIVATE_BANK|PRIVATE_NOTES|PRIVATE_PHONE/);
});
test('all supplied images have private previews and every public image has an approved source', async () => {
  const photos = sources.filter((s) => s.kind === 'jpeg');
  assert.equal(photos.length, 36);
  for (const photo of photos)
    assert.ok(
      (await stat(new URL('../source-materials/previews/' + photo.id + '.webp', import.meta.url)))
        .size > 0,
    );
  assert.equal(gallery.length, 22);
  for (const image of gallery) {
    const source = sources.find((s) => s.id === image.id)!;
    assert.ok(source);
    assert.notEqual(source.category, 'Reference');
    assert.ok((await stat(new URL('../public' + image.image, import.meta.url))).size > 0);
  }
  assert.equal(assets.length, 13);
  for (const asset of assets)
    assert.deepEqual(
      await readFile(new URL('../public' + asset.png, import.meta.url)),
      await readFile(new URL('../' + asset.source, import.meta.url)),
    );
});
