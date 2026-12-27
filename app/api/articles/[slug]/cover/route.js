import sharp from 'sharp';
import connect from '@/lib/db';
import Article from '@/models/Article';
import { adminSet, guard, json, limits, requireUser } from '@/lib/auth/instance';
import { readCapped } from '@/lib/avatar';
import { isArticleSlug } from '@/lib/articles-core';
import { createLimiter } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const uploads = createLimiter({ limit: 10, windowMs: 60 * 60 * 1000 });

export async function GET(request, { params }) {
    const { slug } = await params;
    if (!isArticleSlug(slug) || !(await connect())) return new Response(null, { status: 404 });
    const doc = await Article.findOne({ slug, status: 'published' }).select('+cover').catch(() => null);
    if (!doc || !doc.cover) return new Response(null, { status: 404 });
    return new Response(Buffer.from(doc.cover), {
        headers: {
            'Content-Type': 'image/webp',
            'Cache-Control': 'public, max-age=86400',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox"
        }
    });
}

export async function POST(request, { params }) {
    const { slug } = await params;
    const blocked = await guard(request, limits.mutate);
    if (blocked) return blocked;
    const session = await requireUser(request);
    if (session.response) return session.response;
    if (!uploads.check(session.user.id).ok) return json({ ok: false, reason: 'rate_limited' }, 429);
    const doc = isArticleSlug(slug) ? await Article.findOne({ slug }).select('authorId').lean() : null;
    if (!doc) return json({ ok: false, reason: 'not_found' }, 404);
    if (doc.authorId !== session.user.id && !adminSet().has(session.user.email)) return json({ ok: false, reason: 'forbidden' }, 403);
    const raw = await readCapped(request);
    if (!raw || !raw.length) return json({ ok: false, reason: 'avatar_size' }, 413);
    try {
        const image = sharp(raw, { limitInputPixels: 40000000 });
        const meta = await image.metadata();
        if (!['jpeg', 'png', 'webp', 'gif'].includes(meta.format)) return json({ ok: false, reason: 'avatar_type' }, 422);
        const cover = await image.rotate().resize(1600, 900, { fit: 'cover' }).webp({ quality: 78 }).toBuffer();
        await Article.updateOne({ slug }, { $set: { cover, coverVersion: Date.now() } });
    } catch {
        return json({ ok: false, reason: 'avatar_type' }, 422);
    }
    return json({ ok: true });
}
