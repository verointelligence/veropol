import { lookup } from '@/lib/wiki';
import { clientIp, createLimiter } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const limiter = createLimiter({ limit: 120, windowMs: 60 * 1000 });

export async function GET(request) {
    if (!limiter.check(clientIp(request.headers)).ok) return Response.json({ items: [] }, { status: 429 });
    return Response.json({ items: await lookup(new URL(request.url).searchParams.get('q')) });
}
