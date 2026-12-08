import crypto from 'node:crypto';
import connect from '@/lib/db';
import Feedback from '@/models/Feedback';
import { createMailer } from '@/lib/mail';
import { json, readJson, sameOrigin } from '@/lib/auth/http';
import { clientIp, createLimiter } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const TOPICS = {
    bug: 'Something is broken',
    report: 'Report or news issue',
    source: 'Suggest a source',
    idea: 'Feature idea',
    account: 'Account or sign in',
    other: 'Something else'
};

const HOUR = 60 * 60 * 1000;
const hourly = createLimiter({ limit: 5, windowMs: HOUR });
const burst = createLimiter({ limit: 2, windowMs: 60 * 1000 });
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

function digest(value) {
    return crypto.createHmac('sha256', process.env.AUTH_SECRET || 'vero-feedback').update(String(value)).digest('hex').slice(0, 32);
}

function recipients() {
    const raw = String(process.env.FEEDBACK_TO || process.env.ADMIN_EMAILS || '');
    return raw.split(/[,;\s]+/).map(v => v.trim()).filter(v => EMAIL_RE.test(v)).slice(0, 3);
}

async function notify(entry) {
    const list = recipients();
    if (!list.length) return;
    const mailer = createMailer();
    const lines = [
        'Topic: ' + TOPICS[entry.topic],
        'Contact: ' + (entry.contact || 'none given'),
        'Page: ' + (entry.page || 'unknown'),
        'Received: ' + new Date().toISOString(),
        '',
        entry.message
    ];
    for (const to of list) {
        await mailer.sendNotice(to, 'VERO feedback: ' + TOPICS[entry.topic], lines.join('\n'));
    }
}

function limited(result) {
    const seconds = Math.max(1, Math.ceil(Number(result.retryAfter) || 60));
    return json({ ok: false, reason: 'rate_limited', retryAfterSeconds: seconds }, 429, [], { 'Retry-After': String(seconds) });
}

export async function POST(request) {
    if (!sameOrigin(request)) return json({ ok: false, reason: 'forbidden' }, 403);
    const ip = clientIp(request.headers);
    const quick = burst.check(ip);
    if (!quick.ok) return limited(quick);
    const slow = hourly.check(ip);
    if (!slow.ok) return limited(slow);

    const body = await readJson(request, 8192);
    if (!body || typeof body !== 'object') return json({ ok: false, reason: 'bad_request' }, 400);

    if (typeof body.website === 'string' && body.website.trim()) return json({ ok: true });
    const elapsed = Number(body.elapsed);
    if (!Number.isFinite(elapsed) || elapsed < 2500) return json({ ok: true });

    const topic = typeof body.topic === 'string' ? body.topic : '';
    if (!Object.prototype.hasOwnProperty.call(TOPICS, topic)) return json({ ok: false, reason: 'feedback_topic' }, 422);

    const message = typeof body.message === 'string'
        ? body.message.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\n{4,}/g, '\n\n\n').trim()
        : '';
    if (message.length < 10 || message.length > 2000) return json({ ok: false, reason: 'feedback_message' }, 422);
    if ((message.match(/https?:\/\/|www\./gi) || []).length > 2) return json({ ok: false, reason: 'feedback_links' }, 422);

    const contact = typeof body.contact === 'string' ? body.contact.trim().toLowerCase() : '';
    if (contact && (contact.length > 254 || !EMAIL_RE.test(contact))) return json({ ok: false, reason: 'feedback_contact' }, 422);

    const page = typeof body.page === 'string' && /^\/[\w\-./?=&%]{0,199}$/.test(body.page) ? body.page : '';

    if (!(await connect())) return json({ ok: false, reason: 'unavailable' }, 503);

    const ipHash = digest(ip);
    const messageHash = digest(message);
    const recent = await Feedback.findOne({ ipHash, messageHash, createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) } }).select('_id').lean();
    if (recent) return json({ ok: true });

    const entry = { topic, message, contact, page, ipHash, messageHash };
    await Feedback.create(entry);
    notify(entry).catch(() => null);
    return json({ ok: true });
}
