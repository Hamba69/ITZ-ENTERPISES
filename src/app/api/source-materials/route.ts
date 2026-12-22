import { authorizeAdmin } from '@/lib/auth/admin';
import { reply } from '@/lib/client-request';
import { sourceMaterials } from '@/lib/source-materials';
import { completedProjects, completionConfirmation } from '@/lib/completed-projects';
import { addDays } from '@/lib/business';
export async function GET() {
  const auth = await authorizeAdmin();
  if (!auth.ok) return reply({ error: auth.message }, auth.status);
  return reply({
    sources: sourceMaterials.map(({ sha256: _hash, ...source }) => source),
    projects: completedProjects.map((p) => ({
      ...p,
      paymentDate: p.quotationDate ? addDays(p.quotationDate, 3) : null,
    })),
    confirmation: completionConfirmation,
  });
}
