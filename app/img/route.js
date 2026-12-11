import connect from '@/lib/db';
import Report from '@/models/Report';
import { getEngine } from '@/lib/news/engine';
import { getImageService, pickWidth } from '@/lib/img';
import { clientIp, createLimiter } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const limiter = createLimiter({ limit: 600, windowMs: 60 * 1000 });
const known = new Map();

const plain = status => new Response(null, { status });

async function allowed(u, url) {
    if (url.hostname === 'upload.wikimedia.org' || url.hostname === 'commons.wikimedia.org') return true;
    if (getEngine().imageAllowed(u)) return true;
    if ((known.get(u) || 0) > Date.now()) return true;
    if (!(await connect())) return false;
    const found = await Report.exists({ image: u }).catch(() => null);
    if (!found) return false;
    if (known.size > 2000) known.clear();
    known.set(u, Date.now() + 30 * 60 * 1000);
    return true;
}

export async function GET(request) {
    if (!limiter.check(clientIp(request.headers)).ok) return plain(429);
    const params = new URL(request.url).searchParams;
    const u = String(params.get('u') || '').slice(0, 1500);
    let url;
    try {
        url = new URL(u);
    } catch {
        return plain(400);
    }
    if (!/^https?:$/.test(url.protocol)) return plain(400);
    if (!(await allowed(u, url))) return plain(403);
    const result = await getImageService().serve(u, pickWidth(params.get('w')));
    if (!result.ok) return plain(502);
    return new Response(result.buf, {
        headers: {
            'Content-Type': result.type,
            'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400, immutable',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox"
        }
    });
}
