import crypto from 'node:crypto';

const SUBJECTS = {
    login: code => 'Your VERO code: ' + code,
    email_change: code => 'Confirm your new VERO email: ' + code
};

const INTROS = {
    login: 'Use this code to sign in to VERO.',
    email_change: 'Use this code to confirm this email address for your VERO account.'
};

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function buildMessage(code, purpose) {
    const intro = INTROS[purpose] || INTROS.login;
    const subject = (SUBJECTS[purpose] || SUBJECTS.login)(code);
    const text = intro + '\n\n' + code + '\n\nThe code expires in 10 minutes. If you did not request it, ignore this email. VERO will never ask you for this code.';
    const html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#121214">'
        + '<p style="font-size:15px;margin:0 0 16px">' + escapeHtml(intro) + '</p>'
        + '<p style="font-size:34px;font-weight:700;letter-spacing:8px;margin:0 0 16px">' + escapeHtml(code) + '</p>'
        + '<p style="font-size:13px;color:#5E5A57;margin:0">The code expires in 10 minutes. If you did not request it, ignore this email. VERO will never ask you for this code.</p>'
        + '</div>';
    return { subject, text, html };
}

export function buildNotice(subject, text) {
    const html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#121214">'
        + '<pre style="font-family:inherit;font-size:14px;line-height:1.6;white-space:pre-wrap;margin:0">' + escapeHtml(text) + '</pre>'
        + '</div>';
    return { subject, text, html };
}

function tidy(value) {
    return String(value || '').trim().replace(/^["']+|["']+$/g, '').trim();
}

function firstEnv(env, names) {
    for (const name of names) {
        const value = tidy(env[name]);
        if (value) return value;
    }
    return '';
}

function gmailConfig(env) {
    const clientId = firstEnv(env, ['GMAIL_CLIENT_ID', 'GOOGLE_CLIENT_ID']);
    const clientSecret = firstEnv(env, ['GMAIL_CLIENT_SECRET', 'GOOGLE_CLIENT_SECRET']);
    const refreshToken = firstEnv(env, ['GMAIL_REFRESH_TOKEN', 'GOOGLE_REFRESH_TOKEN']);
    return clientId && clientSecret && refreshToken ? { clientId, clientSecret, refreshToken } : null;
}

function oneLine(value) {
    return String(value).replace(/[\r\n]+/g, ' ').trim();
}

function chunk(base64) {
    return (base64.match(/.{1,76}/g) || ['']).join('\r\n');
}

export function buildRaw({ from, to, subject, text, html }) {
    const boundary = 'vero_' + crypto.randomBytes(12).toString('hex');
    const head = [];
    if (from) head.push('From: ' + oneLine(from));
    head.push('To: ' + oneLine(to));
    head.push('Reply-To: VERO <veropol@proton.me>');
    head.push('Subject: =?UTF-8?B?' + Buffer.from(oneLine(subject), 'utf8').toString('base64') + '?=');
    head.push('MIME-Version: 1.0');
    head.push('Content-Type: multipart/alternative; boundary="' + boundary + '"');
    const part = (type, body) => '--' + boundary + '\r\nContent-Type: ' + type + '; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n' + chunk(Buffer.from(body, 'utf8').toString('base64')) + '\r\n';
    return head.join('\r\n') + '\r\n\r\n' + part('text/plain', text) + part('text/html', html) + '--' + boundary + '--\r\n';
}

async function report(label, response) {
    let detail = '';
    if (response && typeof response.text === 'function') detail = await response.text().catch(() => '');
    console.error('[mail]', label, response && response.status, String(detail).replace(/\s+/g, ' ').slice(0, 200));
}

function createGmailSender(config, fetchImpl, fromHeader) {
    let cached = { token: '', expiresAt: 0 };

    async function accessToken() {
        if (cached.token && Date.now() < cached.expiresAt) return cached.token;
        const response = await fetchImpl('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: config.clientId,
                client_secret: config.clientSecret,
                refresh_token: config.refreshToken,
                grant_type: 'refresh_token'
            }).toString(),
            signal: AbortSignal.timeout(12000)
        });
        if (!response.ok) {
            await report('gmail token', response);
            return '';
        }
        const data = await response.json();
        if (!data || typeof data.access_token !== 'string') return '';
        const seconds = Math.max(120, Number(data.expires_in) || 3600);
        cached = { token: data.access_token, expiresAt: Date.now() + seconds * 1000 - 60000 };
        return cached.token;
    }

    async function send({ to, subject, text, html }) {
        const token = await accessToken();
        if (!token) return { ok: false, reason: 'gmail_token' };
        const raw = Buffer.from(buildRaw({ from: fromHeader, to, subject, text, html }), 'utf8').toString('base64url');
        const response = await fetchImpl('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ raw }),
            signal: AbortSignal.timeout(15000)
        });
        if (response.status === 401) cached = { token: '', expiresAt: 0 };
        if (!response.ok) {
            await report('gmail send', response);
            return { ok: false, reason: 'provider_' + response.status };
        }
        return { ok: true };
    }

    return { send };
}

export function createMailer({ env = process.env, fetchImpl = fetch } = {}) {
    const from = String(env.MAIL_FROM || '').trim();
    const match = from.match(/^(?:(.*?)\s*)?<([^<>@\s]+@[^<>@\s]+)>$/) || from.match(/^()([^<>@\s]+@[^<>@\s]+)$/);
    const sender = match ? { name: (match[1] || 'VERO').replace(/^"|"$/g, '') || 'VERO', email: match[2] } : null;
    const gmail = gmailConfig(env);
    const onGoogle = sender && /@(gmail|googlemail)\.com$/i.test(sender.email);
    const fromHeader = onGoogle ? sender.name.replace(/[^\w .-]/g, '').trim() + ' <' + sender.email + '>' : '';
    const gmailSender = gmail ? createGmailSender(gmail, fetchImpl, fromHeader) : null;

    async function deliver({ to, subject, text, html }) {
        try {
            if (gmailSender) return await gmailSender.send({ to, subject, text, html });
            if (!sender) {
                console.error('[mail] not configured: set the GMAIL_* variables and MAIL_FROM');
                return { ok: false, reason: 'not_configured' };
            }
            let response;
            let provider = '';
            if (env.BREVO_API_KEY) {
                provider = 'brevo';
                response = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
                    method: 'POST',
                    headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
                    body: JSON.stringify({ sender, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
                    signal: AbortSignal.timeout(12000)
                });
            } else if (env.RESEND_API_KEY) {
                provider = 'resend';
                response = await fetchImpl('https://api.resend.com/emails', {
                    method: 'POST',
                    headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ from: sender.name + ' <' + sender.email + '>', to: [to], subject, html, text }),
                    signal: AbortSignal.timeout(12000)
                });
            } else {
                console.error('[mail] not configured: no mail provider credentials found');
                return { ok: false, reason: 'not_configured' };
            }
            if (response.ok) return { ok: true };
            await report(provider, response);
            return { ok: false, reason: 'provider_' + response.status };
        } catch (e) {
            console.error('[mail] request failed', String(e && e.message ? e.message : e).slice(0, 120));
            return { ok: false, reason: 'request_failed' };
        }
    }

    async function sendCode(to, code, purpose) {
        const message = buildMessage(code, purpose);
        return deliver({ to, subject: message.subject, text: message.text, html: message.html });
    }

    async function sendNotice(to, subject, text) {
        const message = buildNotice(subject, text);
        return deliver({ to, subject: message.subject, text: message.text, html: message.html });
    }

    return { sendCode, sendNotice };
}
