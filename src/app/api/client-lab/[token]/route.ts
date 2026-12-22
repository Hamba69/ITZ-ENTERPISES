import { NextRequest } from 'next/server';
import { labSubmissionSchema } from '@/lib/client-lab';
import { getPublicLab } from '@/lib/client-lab-server';
import { anonymousClient, hashToken, validToken } from '@/lib/client-link-server';
import { readClientRequest, reply } from '@/lib/client-request';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ token: string }> };
export async function GET(_request: NextRequest, { params }: Context) {
  const { token } = await params;
  const data = await getPublicLab(token);
  return data
    ? reply({ lab: data })
    : reply(
        { error: 'This design link is unavailable. Ask the workshop for a current link.' },
        404,
      );
}
export async function POST(request: NextRequest, { params }: Context) {
  const { token } = await params;
  if (!validToken(token)) return reply({ error: 'This design link is unavailable.' }, 404);
  try {
    const body = labSubmissionSchema.parse(await readClientRequest(request, 12000));
    const { data, error } = await anonymousClient().rpc('itz_submit_lab', {
      p_hash: hashToken(token),
      p_request: body.requestId,
      p_revision: body.revision,
      p_spec: body.spec,
      p_name: body.name,
      p_option: body.optionName,
      p_message: body.message,
    });
    if (error) {
      if (error.code === '40001')
        return reply(
          {
            error:
              'The workshop published a newer revision. Your changes are still here. Load the new revision and check your options before sending.',
          },
          409,
        );
      if (error.code === 'P0002')
        return reply(
          { error: 'This design link is unavailable. Ask the workshop for a current link.' },
          404,
        );
      if (error.code === '54000')
        return reply(
          {
            error:
              'Please wait before sending another option. If this continues, contact the workshop.',
          },
          429,
        );
      return reply(
        { error: 'Could not send this option. Check the workshop limits and try again.' },
        400,
      );
    }
    return reply({ receipt: data });
  } catch {
    return reply({ error: 'Check your name, option name and design, then try again.' }, 400);
  }
}
