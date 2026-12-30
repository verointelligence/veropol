import connect from '@/lib/db';
import User from '@/models/User';
import Article from '@/models/Article';
import Session from '@/models/Session';
import Comment from '@/models/Comment';
import Proposal from '@/models/Proposal';
import Follow from '@/models/Follow';
import Notification from '@/models/Notification';
import { adminSet, guard, json, limits, requireUser } from '@/lib/auth/instance';
import { readJson } from '@/lib/auth/http';
import { isArticleSlug } from '@/lib/articles-core';

export const dynamic = 'force-dynamic';

const SIZE = 20;
const BADGE_KEYS = ['verified', 'expert', 'editor'];

async function requireOwner(request) {
    const session = await requireUser(request);
    if (session.response) return session;
    if (session.user.username !== 'verointels' || !adminSet().has(session.user.email)) return { response: json({ ok: false, reason: 'not_found' }, 404) };
    return session;
}

export async function GET(request) {
    const session = await requireOwner(request);
    if (session.response) return session.response;
    if (!(await connect())) return json({ ok: false, reason: 'unavailable' }, 503);
    const params = new URL(request.url).searchParams;
    const q = String(params.get('q') || '').slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const page = Math.min(Math.max(parseInt(params.get('page'), 10) || 1, 1), 1000);
    const articles = params.get('tab') === 'articles';
    const Model = articles ? Article : User;
    const filter = q ? { $or: (articles ? ['title'] : ['username', 'email']).map(key => ({ [key]: new RegExp(q, 'i') })) } : {};
    const fields = articles ? 'slug title createdAt' : 'username displayName email badges banned avatarVersion';
    const [items, total] = await Promise.all([
        Model.find(filter).sort({ createdAt: -1 }).skip((page - 1) * SIZE).limit(SIZE).select(fields).lean(),
        Model.countDocuments(filter)
    ]);
    return json({ ok: true, items: items.map(item => ({ ...item, _id: String(item._id) })), total, pages: Math.max(1, Math.ceil(total / SIZE)) });
}

export async function POST(request) {
    const blocked = await guard(request, limits.mutate);
    if (blocked) return blocked;
    const session = await requireOwner(request);
    if (session.response) return session.response;
    const body = await readJson(request);
    if (!body) return json({ ok: false, reason: 'bad_request' }, 400);
    if (body.action === 'delete_article' && isArticleSlug(body.slug)) {
        await Promise.all([Article.deleteOne({ slug: body.slug }), Comment.deleteMany({ slug: body.slug }), Proposal.deleteMany({ slug: body.slug })]);
        return json({ ok: true });
    }
    const id = String(body.id || '');
    if (!/^[a-f0-9]{24}$/.test(id) || id === session.user.id) return json({ ok: false, reason: 'forbidden' }, 403);
    const target = await User.findById(id).select('email badges banned').lean();
    if (!target) return json({ ok: false, reason: 'not_found' }, 404);
    if (body.action === 'badge' && BADGE_KEYS.includes(body.badge)) {
        const has = (target.badges || []).includes(body.badge);
        await User.updateOne({ _id: id }, has ? { $pull: { badges: body.badge } } : { $addToSet: { badges: body.badge }, $set: { ['badgeDates.' + body.badge]: new Date() } });
        return json({ ok: true });
    }
    if (adminSet().has(target.email)) return json({ ok: false, reason: 'forbidden' }, 403);
    if (body.action === 'ban') {
        await User.updateOne({ _id: id }, { $set: { banned: !target.banned } });
        await Session.deleteMany({ userId: id });
        return json({ ok: true });
    }
    if (body.action === 'delete_user') {
        await Promise.all([Session.deleteMany({ userId: id }), Article.deleteMany({ authorId: id })]);
        await Promise.all([Follow.deleteMany({ $or: [{ from: id }, { to: id }] }), Notification.deleteMany({ $or: [{ userId: id }, { actorId: id }] })]);
        await Promise.all([Comment.deleteMany({ authorId: id }), Proposal.deleteMany({ authorId: id })]);
        await User.deleteOne({ _id: id });
        return json({ ok: true });
    }
    return json({ ok: false, reason: 'bad_request' }, 400);
}
