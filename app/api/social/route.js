import connect from '@/lib/db';
import User from '@/models/User';
import Follow from '@/models/Follow';
import Notification from '@/models/Notification';
import { guard, json, limits, requireUser } from '@/lib/auth/instance';
import { readJson } from '@/lib/auth/http';
import { createLimiter } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const actions = createLimiter({ limit: 60, windowMs: 10 * 60 * 1000 });
const no = (reason, status) => json({ ok: false, reason }, status);

function find(username) {
    const name = String(username || '').toLowerCase();
    return /^[a-z0-9_]{3,20}$/.test(name) ? User.findOne({ username: name, banned: { $ne: true } }).select('username private').lean() : null;
}

async function people(ids) {
    const docs = await User.find({ _id: { $in: ids }, banned: { $ne: true } }).select('username displayName avatarVersion').lean();
    return new Map(docs.map(d => [String(d._id), { username: d.username, displayName: d.displayName, avatarVersion: d.avatarVersion || 0 }]));
}

const notify = (userId, actorId, type) => Notification.updateOne({ userId, actorId, type }, { $set: { read: false, createdAt: new Date() } }, { upsert: true });

export async function GET(request) {
    if (!(await connect())) return no('unavailable', 503);
    const params = new URL(request.url).searchParams;
    const view = params.get('view');
    const session = await requireUser(request);
    const me = session.response ? '' : session.user.id;
    if (view === 'count' || view === 'inbox') {
        if (!me) return session.response;
        if (view === 'count') return json({ ok: true, unread: await Notification.countDocuments({ userId: me, read: false }) });
        const list = await Notification.find({ userId: me }).sort({ createdAt: -1 }).limit(40).lean();
        const who = await people(list.map(n => n.actorId));
        await Notification.updateMany({ userId: me, read: false }, { $set: { read: true } });
        return json({ ok: true, items: list.filter(n => who.has(n.actorId)).map(n => ({ type: n.type, read: n.read, at: n.createdAt, ...who.get(n.actorId) })) });
    }
    const target = await find(params.get('u'));
    if (!target) return no('not_found', 404);
    const id = String(target._id);
    const link = me ? await Follow.findOne({ from: me, to: id }).lean() : null;
    if (view === 'state') return json({ ok: true, self: me === id, status: link ? link.status : 'none' });
    if (target.private && me !== id && !(link && link.status === 'accepted')) return no('private', 403);
    const followers = params.get('kind') !== 'following';
    const rows = await Follow.find({ [followers ? 'to' : 'from']: id, status: 'accepted' }).sort({ createdAt: -1 }).limit(100).lean();
    const who = await people(rows.map(r => (followers ? r.from : r.to)));
    return json({ ok: true, items: [...who.values()] });
}

export async function POST(request) {
    const blocked = await guard(request, limits.mutate);
    if (blocked) return blocked;
    const session = await requireUser(request);
    if (session.response) return session.response;
    const me = session.user.id;
    if (!actions.check(me).ok) return no('rate_limited', 429);
    const body = await readJson(request);
    if (!body) return no('bad_request', 400);
    if (body.action === 'privacy') {
        const isPrivate = body.private === true;
        await User.updateOne({ _id: me }, { $set: { private: isPrivate } });
        if (!isPrivate) await Follow.updateMany({ to: me, status: 'pending' }, { $set: { status: 'accepted' } });
        return json({ ok: true, private: isPrivate });
    }
    const target = await find(body.username);
    if (!target || String(target._id) === me) return no('not_found', 404);
    const id = String(target._id);
    if (body.action === 'follow') {
        const status = target.private ? 'pending' : 'accepted';
        const made = await Follow.updateOne({ from: me, to: id }, { $setOnInsert: { status, createdAt: new Date() } }, { upsert: true });
        if (made.upsertedCount) await notify(id, me, target.private ? 'request' : 'follow');
    } else if (body.action === 'unfollow') {
        await Promise.all([Follow.deleteOne({ from: me, to: id }), Notification.deleteMany({ userId: id, actorId: me })]);
    } else if (body.action === 'accept') {
        const done = await Follow.updateOne({ from: id, to: me, status: 'pending' }, { $set: { status: 'accepted' } });
        if (done.modifiedCount) await Promise.all([notify(id, me, 'accepted'), Notification.deleteOne({ userId: me, actorId: id, type: 'request' })]);
    } else if (body.action === 'decline') {
        await Promise.all([Follow.deleteOne({ from: id, to: me, status: 'pending' }), Notification.deleteOne({ userId: me, actorId: id, type: 'request' })]);
    } else return no('bad_request', 400);
    return json({ ok: true });
}
