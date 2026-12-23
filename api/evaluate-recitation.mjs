import { evaluateRecitationPayload } from '../server/evaluateCore.mjs';

export async function POST(request) {
  try {
    const body = await request.json();
    const result = await evaluateRecitationPayload(body);
    return Response.json(result.body, { status: result.statusCode });
  } catch (error) {
    console.error('[Nahara] Invalid JSON body in /api/evaluate-recitation:', error);
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }
}
