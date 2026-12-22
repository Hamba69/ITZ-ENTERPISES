import { newDocument, totals, uid, workspaceSchema, type Workspace } from './business';
export type CompletedJob = {
  id: string;
  title: string;
  client: string;
  location: string;
  source: string;
  reference: string;
  quotationDate: string;
  quotedAmount: number;
  scope: string;
  notes: string;
  paymentDate: string | null;
};
export function importCompletedJob(current: Workspace, job: CompletedJob): Workspace {
  if (!job.paymentDate || !job.client)
    throw new Error(
      'A payment date and client identity are required before posting to the financial ledger. This job remains in the completed register.',
    );
  const marker = `ITZ-ARCHIVE:${job.id}`;
  if (current.documents.some((d) => d.notes.includes(marker))) return current;
  const source = current.documents.find(
    (d) => d.kind === 'quotation' && d.number === job.reference,
  );
  if (source && totals(source).total !== job.quotedAmount)
    throw new Error(
      'The existing quotation total differs from the owner-confirmed amount. Reconcile it before importing.',
    );
  const client = source?.client ||
    current.clients.find((c) => c.name.toLowerCase() === job.client.toLowerCase()) || {
      id: uid(),
      name: job.client,
      email: '',
      phone: '',
      address: job.location,
      tin: '',
    };
  if (
    current.documents.some(
      (d) =>
        d.kind === 'invoice' &&
        d.status !== 'void' &&
        d.client.name.toLowerCase() === client.name.toLowerCase() &&
        totals(d).total === job.quotedAmount,
    )
  )
    throw new Error(
      'An invoice with this client and amount already exists. Open that invoice and reconcile it to avoid counting the same job twice.',
    );
  const invoice = newDocument(current, 'invoice');
  Object.assign(invoice, {
    status: 'issued',
    client,
    currency: 'UGX',
    project: job.title,
    items: source?.items || [
      {
        id: uid(),
        description: job.title + ' — completed scope',
        measurement: job.scope,
        quantity: 1,
        unit: 'job',
        price: job.quotedAmount,
      },
    ],
    discount: source?.discount || 0,
    tax: source?.tax || 0,
    notes: `${marker}\nReconstructed on ${invoice.issueDate} from ${job.reference}, dated ${job.quotationDate}. Completion and full payment confirmed by the owner on 22 December 2026. Payment date follows the owner's instruction: three days after the source quotation. This is a newly prepared record, not the original invoice.\n${job.notes}`,
    terms:
      'Paid in full, as confirmed by the business owner. Bank / mobile money; allocation and transaction reference not supplied.',
    payments: [
      {
        id: uid(),
        amount: job.quotedAmount,
        date: job.paymentDate,
        method: 'Bank / mobile money (allocation unavailable)',
        reference: '',
      },
    ],
  });
  return workspaceSchema.parse({
    ...current,
    clients: current.clients.some((c) => c.id === client.id)
      ? current.clients
      : [...current.clients, client],
    documents: [...current.documents, invoice],
  });
}
