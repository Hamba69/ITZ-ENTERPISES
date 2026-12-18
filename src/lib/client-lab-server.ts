import 'server-only';
import { anonymousClient, hashToken, validToken } from './client-link-server';
import { labDesignSchema, type PublicLab } from './client-lab';
export async function getPublicLab(token: string): Promise<PublicLab | null> {
  if (!validToken(token)) return null;
  try {
    const { data, error } = await anonymousClient().rpc('itz_get_lab', {
      p_hash: hashToken(token),
    });
    if (error || !data || !labDesignSchema.safeParse(data.design).success) return null;
    return data as PublicLab;
  } catch {
    return null;
  }
}
