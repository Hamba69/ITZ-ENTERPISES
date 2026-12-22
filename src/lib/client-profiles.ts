import { clientSchema, type Client, type Workspace } from './business';

export const requestedClients = ['All fix', 'Mr Jesse'] as const;
export const clientNameKey = (name: string) =>
  name
    .trim()
    .toLocaleLowerCase('en-GB')
    .replace(/[^\p{L}\p{N}]/gu, '');
export type ProfileCandidate = { client: Client; source: string };

/** Recovery retains the document's exact ID. Names never grant access or merge records. */
export function profileCandidates(workspace: Workspace) {
  const candidates: ProfileCandidate[] = [];
  const conflicts: string[] = [];
  const existing = new Set(workspace.clients.map((c) => c.id));
  const groups = new Map<string, typeof workspace.documents>();
  for (const doc of workspace.documents) {
    if (!existing.has(doc.client.id))
      groups.set(doc.client.id, [...(groups.get(doc.client.id) || []), doc]);
  }
  for (const [id, documents] of groups) {
    if (new Set(documents.map((d) => clientNameKey(d.client.name))).size > 1) {
      conflicts.push(
        `Client ID ${id} has conflicting names in ${documents.map((d) => d.number).join(', ')}. Review those documents before restoring its profile.`,
      );
      continue;
    }
    const latest = [...documents].sort(
      (a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id),
    )[0];
    const parsed = clientSchema.safeParse(latest.client);
    if (parsed.success)
      candidates.push({ client: parsed.data, source: `Saved document ${latest.number}` });
  }
  const knownNames = new Set(
    [...workspace.clients, ...workspace.documents.map((d) => d.client)].map((c) =>
      clientNameKey(c.name),
    ),
  );
  for (const name of requestedClients) {
    if (knownNames.has(clientNameKey(name))) continue;
    const id = `itz-requested-${clientNameKey(name)}`;
    if (existing.has(id) || groups.has(id)) {
      conflicts.push(
        `The reserved starter ID for ${name} is already used. Add this client manually.`,
      );
      continue;
    }
    candidates.push({
      client: { id, name, email: '', phone: '', address: '', tin: '' },
      source: 'Requested client — name only; contact details not supplied',
    });
  }
  return { candidates, conflicts };
}

export function addClientProfiles(workspace: Workspace, ids: string[]): Workspace {
  const selected = new Set(ids);
  const additions = profileCandidates(workspace)
    .candidates.filter((c) => selected.has(c.client.id))
    .map((c) => c.client);
  return { ...workspace, clients: [...workspace.clients, ...additions] };
}
