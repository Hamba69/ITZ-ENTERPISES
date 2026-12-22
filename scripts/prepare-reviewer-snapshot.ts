// Explicit offline publication step: read a privately captured workspace, produce a reviewed allowlist.
// Usage: npx tsx scripts/prepare-reviewer-snapshot.ts <private-query-json> <as-of-date>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { workspaceSchema } from '../src/lib/business';
import {
  projectReviewerRecords,
  reviewerFigures,
  type ReviewerRecord,
} from '../src/lib/reviewer-records';
const [input, date] = process.argv.slice(2);
if (!input || !/^\d{4}-\d{2}-\d{2}$/.test(date || ''))
  throw new Error('Private input path and ISO snapshot date required.');
const rows = JSON.parse(readFileSync(input, 'utf8').replace(/^\uFEFF/, '')).rows;
if (rows.length !== 1) throw new Error('Expected one workspace.');
const workspace = workspaceSchema.parse(rows[0].workspace.data);
const records = projectReviewerRecords(workspace);
// Historical source figures are separate from the platform ledger. Do not invent issue/payment dates.
const historic: ReviewerRecord[] = [
  {
    id: 'historical-gazebo',
    reference: 'Historical gazebo quotation',
    kind: 'quotation',
    project: 'Gazebo fabrication, 21 × 21 ft',
    date: null,
    currency: 'UGX',
    status: 'Paid / completed (owner confirmed)',
    source: 'historical',
    sourceReference: null,
    priceComplete: true,
    subtotal: null,
    discount: null,
    tax: null,
    total: 12058200,
    paid: null,
    balance: null,
    basis:
      'Source-derived summary of the supplied unnumbered quotation. Owner confirmed the printed settled total; no issue date supplied. A fresh itemised reconstruction is not asserted.',
    items: [],
    payments: [],
  },
  {
    id: 'historical-doors-windows',
    reference: 'Historical door/window quotation',
    kind: 'quotation',
    project: 'Door and window package',
    date: null,
    currency: 'UGX',
    status: 'Paid / completed (owner confirmed)',
    source: 'historical',
    sourceReference: null,
    priceComplete: true,
    subtotal: 3380000,
    discount: 0,
    tax: 0,
    total: 3380000,
    paid: null,
    balance: null,
    basis:
      'Source-derived copy of the supplied unnumbered quotation. Owner confirms completion and payment. Issue and payment dates not supplied.',
    items: [
      {
        description: 'Doors',
        specification: '',
        quantity: 3,
        unit: 'pcs',
        price: 500000,
        amount: 1500000,
      },
      {
        description: 'Large windows',
        specification: '',
        quantity: 3,
        unit: 'pcs',
        price: 380000,
        amount: 1140000,
      },
      {
        description: 'Bathroom windows',
        specification: '',
        quantity: 2,
        unit: 'pcs',
        price: 270000,
        amount: 540000,
      },
      {
        description: 'Transport',
        specification: '',
        quantity: 1,
        unit: 'job',
        price: 200000,
        amount: 200000,
      },
    ],
    payments: [],
  },
];
const output = {
  asOf: date,
  workspaceVersion: rows[0].workspace.version,
  figures: reviewerFigures(records),
  records: [...records, ...historic],
};
// Prevent known source identities/contact details from crossing into public data.
const serialised = JSON.stringify(output);
for (const d of workspace.documents) {
  for (const value of [
    d.client.name,
    d.client.email,
    d.client.phone,
    d.client.address,
    d.client.tin,
  ]) {
    if (value.trim().length >= 5 && serialised.toLowerCase().includes(value.trim().toLowerCase()))
      throw new Error('Potential private text in reviewer projection; review before publication.');
  }
}
mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/reviewer-snapshot.json', JSON.stringify(output, null, 2) + '\n');
console.log(
  JSON.stringify(
    {
      asOf: date,
      ...output.figures,
      historicalCopies: historic.length,
      totalCopies: output.records.length,
    },
    null,
    2,
  ),
);
