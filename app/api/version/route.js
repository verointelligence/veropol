export function GET() {
  const raw = process.env.RENDER_GIT_COMMIT || "";
  const commit = /^[0-9a-f]{7,40}$/i.test(raw) ? raw.slice(0, 7).toLowerCase() : "unknown";
  return Response.json(
    { commit },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}
