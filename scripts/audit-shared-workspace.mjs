// Read-only, credential-free report. Uses a server-only key; never import into application code.
import nextEnv from '@next/env';
import { createClient } from '@supabase/supabase-js';
nextEnv.loadEnvConfig(process.cwd());
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERCICE_ROLE_KEY;
if (!key || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
  console.error(
    'Shared audit needs the existing server-only Supabase key and project URL. No values were logged.',
  );
  process.exit(1);
}
const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
try {
  const users = [];
  for (let page = 1; ; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw new Error('Auth inventory unavailable');
    users.push(...data.users);
    if (data.users.length < 100) break;
  }
  const business = users.find(
    (u) => u.email?.toLowerCase() === process.env.BUSINESS_ADMIN_EMAIL?.toLowerCase(),
  );
  const technical = users.find(
    (u) => u.email?.toLowerCase() === process.env.TECH_ADMIN_EMAIL?.toLowerCase(),
  );
  const ownerLabel = (id) =>
    !id
      ? 'unassigned'
      : id === business?.id
        ? 'business'
        : id === technical?.id
          ? 'technical'
          : 'other';
  const accounts = [
    ['business', business],
    ['technical', technical],
  ].map(([role, u]) => ({
    role,
    exists: !!u,
    sharedAdmin: u?.app_metadata?.itz_workspace_access === 'shared_admin',
    workspaceOwner: ownerLabel(u?.app_metadata?.itz_workspace_owner_id),
  }));
  const report = {
    readOnly: true,
    accounts,
    sharedMappingReady:
      !!business &&
      !!technical &&
      business.id !== technical.id &&
      accounts.every((a) => a.sharedAdmin && a.workspaceOwner === 'business'),
    workspaces: [],
    tables: [],
    limits: [
      'Counts do not prove browser behaviour or recover records that exist only on an old device or external backup.',
      'Client Lab, receipts, comments, galleries and media are separate from the financial workspace JSON.',
    ],
  };
  const { data: workspaces, error } = await client
    .from('itz_workspaces')
    .select('owner_id,version,data');
  if (error) throw new Error('Workspace inventory unavailable');
  report.workspaces = (workspaces || []).map((w) => ({
    owner: ownerLabel(w.owner_id),
    version: w.version,
    documents: w.data?.documents?.length || 0,
    invoices: w.data?.documents?.filter((d) => d.kind === 'invoice').length || 0,
    quotations: w.data?.documents?.filter((d) => d.kind === 'quotation').length || 0,
    clients: w.data?.clients?.length || 0,
    products: w.data?.products?.length || 0,
    expenses: w.data?.expenses?.length || 0,
    documentClientSnapshots: w.data?.documents?.filter((d) => d.client?.name).length || 0,
  }));
  for (const table of [
    'itz_shared_workspaces',
    'itz_client_links',
    'itz_client_comments',
    'itz_galleries',
    'itz_gallery_media',
    'itz_receipts',
    'itz_lab_designs',
    'itz_lab_submissions',
    'itz_lab_revisions',
    'itz_workspace_changes',
  ]) {
    const column =
      table === 'itz_shared_workspaces' || table === 'itz_workspace_changes'
        ? 'owner_id'
        : table === 'itz_lab_revisions'
          ? 'lab_id'
          : 'id';
    const { count, error, status } = await client
      .from(table)
      .select(column, { count: 'exact' })
      .limit(1);
    const available = !error && status >= 200 && status < 300 && count !== null;
    report.tables.push({
      table,
      rows: count,
      available,
      ...(!available
        ? { errorCode: error?.code || (status >= 400 ? `HTTP_${status}` : 'COUNT_UNAVAILABLE') }
        : {}),
    });
  }
  console.log(JSON.stringify(report, null, 2));
  if (!report.sharedMappingReady || report.tables.some((t) => !t.available)) process.exitCode = 1;
} catch {
  console.error(
    'Shared workspace audit could not complete. No credential values or business contents were logged.',
  );
  process.exitCode = 1;
}
