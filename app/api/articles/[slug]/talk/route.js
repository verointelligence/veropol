import connect from '@/lib/db';
import Article from '@/models/Article';
import Comment from '@/models/Comment';
import Proposal from '@/models/Proposal';
import { adminSet, guard, json, limits, requireUser, shapeSelf } from '@/lib/auth/instance';
import { readJson } from '@/lib/auth/http';
import { authorsById } from '@/lib/auth/public';
import { countLinks, isArticleSlug, validateArticle } from '@/lib/articles-core';
import { createLimiter } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const posts = createLimiter({ limit: 20, windowMs: 10 * 60 * 1000 });
const no = (reason, status) => json({ ok: false, reason }, status);

async function article(params) {
    const { slug } = await params;
    return isArticleSlug(slug) && (await connect()) ? Article.findOne({ slug, status: 'published' }).lean() : null;
}

export async function GET(request, { params }) {
    const doc = await article(params);
    if (!doc) return no('not_found', 404);
    const session = await requireUser(request);
    const me = session.response ? '' : session.user.id;
    const [comments, proposals] = await Promise.all([
        Comment.find({ slug: doc.slug }).sort({ createdAt: -1 }).limit(100).lean(),
        me === doc.authorId ? Proposal.find({ slug: doc.slug }).sort({ createdAt: -1 }).limit(20).lean() : []
    ]);
    const who = await authorsById([...proposals, ...comments].map(x => x.authorId));
    const admin = Boolean(me) && adminSet().has(session.user.email);
    const shape = x => ({ id: String(x._id), text: x.text, body: x.body, at: x.createdAt, author: who.get(x.authorId) || null, mine: Boolean(me) && (x.authorId === me || doc.authorId === me || admin) });
    return json({ ok: true, signedIn: Boolean(me), owner: me === doc.authorId, comments: comments.map(shape), proposals: proposals.map(shape) });
}

export async function POST(request, { params }) {
    const blocked = await guard(request, limits.mutate);
    if (blocked) return blocked;
    const session = await requireUser(request);
    if (session.response) return session.response;
    const me = session.user.id;
    if (!posts.check(me).ok) return no('rate_limited', 429);
    const doc = await article(params);
    const body = await readJson(request, 40000);
    if (!doc || !body) return no('bad_request', 400);
    const id = /^[a-f0-9]{24}$/.test(String(body.id)) ? String(body.id) : null;
    if (body.action === 'comment') {
        const text = String(body.text || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e]/g, '').trim();
        if (text.length < 2 || text.length > 500 || countLinks(text) > 1) return no('comment', 422);
        await Comment.create({ slug: doc.slug, authorId: me, text });
    } else if (body.action === 'delete' && id) {
        const admin = adminSet().has(session.user.email);
        await Comment.deleteOne(doc.authorId === me || admin ? { _id: id, slug: doc.slug } : { _id: id, slug: doc.slug, authorId: me });
    } else if (body.action === 'propose') {
        if (!shapeSelf(session.user).isAdult) return no('adult_only', 403);
        const checked = validateArticle({ ...doc, body: body.text });
        if (!checked.ok) return no(checked.reason, 422);
        await Proposal.updateOne({ slug: doc.slug, authorId: me }, { $set: { body: checked.value.body, base: String(doc.updatedAt || ''), createdAt: new Date() } }, { upsert: true });
    } else if ((body.action === 'accept' || body.action === 'reject') && id && doc.authorId === me) {
        const proposal = await Proposal.findOne({ _id: id, slug: doc.slug }).lean();
        if (!proposal) return no('not_found', 404);
        if (body.action === 'accept') {
            if (proposal.base !== String(doc.updatedAt || '')) return no('stale', 409);
            await Article.updateOne({ slug: doc.slug }, { $set: { body: proposal.body, updatedAt: new Date() }, $addToSet: { contributors: proposal.authorId } });
        }
        await Proposal.deleteOne({ _id: id });
    } else return no('bad_request', 400);
    return json({ ok: true });
}
