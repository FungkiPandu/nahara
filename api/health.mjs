export async function GET() {
  return Response.json({
    ok: true,
    app: 'nahara',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
}
