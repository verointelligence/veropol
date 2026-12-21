import connect from '@/lib/db';
import User from '@/models/User';
import { guard, json, limits, requireUser, shapeSelf } from '@/lib/auth/instance';
import { processAvatar, readCapped } from '@/lib/avatar';
import { createLimiter } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const uploads = createLimiter({ limit: 8, windowMs: 60 * 60 * 1000 });

export async function POST(request) {
    const blocked = await guard(request, limits.mutate);
    if (blocked) return blocked;
    const session = await requireUser(request);
    if (session.response) return session.response;
    const gate = uploads.check(session.user.id);
    if (!gate.ok) return json({ ok: false, reason: 'rate_limited', retryAfterSeconds: Math.max(1, Math.ceil(Number(gate.retryAfter) || 60)) }, 429);
    const raw = await readCapped(request);
    if (!raw) return json({ ok: false, reason: 'avatar_size' }, 413);
    const result = await processAvatar(raw);
    if (!result.ok) return json({ ok: false, reason: result.reason }, result.reason === 'avatar_unavailable' ? 503 : 422);
    if (!(await connect())) return json({ ok: false, reason: 'unavailable' }, 503);
    const version = Date.now();
    await User.updateOne({ _id: session.user.id }, { $set: { avatar: result.buf, avatarVersion: version } });
    return json({ ok: true, user: shapeSelf({ ...session.user, avatarVersion: version }) });
}

export async function DELETE(request) {
    const blocked = await guard(request, limits.mutate);
    if (blocked) return blocked;
    const session = await requireUser(request);
    if (session.response) return session.response;
    if (!(await connect())) return json({ ok: false, reason: 'unavailable' }, 503);
    await User.updateOne({ _id: session.user.id }, { $unset: { avatar: 1, avatarVersion: 1 } });
    return json({ ok: true, user: shapeSelf({ ...session.user, avatarVersion: 0 }) });
}
