'use client';

import { useEffect, useRef, useState } from 'react';
import { getDeviceKey, hasSessionMarker, publicPost } from '@/lib/client/api';
import { messageFor } from '@/lib/client/messages';
import { maskDate, toIsoDate, yearsOld } from '@/lib/client/dates';
import { useSmartLoader } from '@/lib/client/useSmartLoader';
import VeroLoader from '@/components/VeroLoader';

function safeNext(next) {
    return typeof next === 'string' && /^\/(?!\/)[\w\-./?=&%]{0,200}$/.test(next) ? next : '/account';
}

const COPY = {
    up: { title: 'Create your account', lead: 'Enter your email. We send a one-time code. No password needed.' },
    in: { title: 'Welcome back', lead: 'Enter your email. We send a one-time code. No password needed.' }
};

const NETWORK_ERROR = 'Network problem. Check your connection and try again.';

export default function LoginForm({ next, initialMode = 'up' }) {
    const [mode, setMode] = useState(initialMode === 'in' ? 'in' : 'up');
    const [step, setStep] = useState('email');
    const [dir, setDir] = useState('left');
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [username, setUsername] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [birth, setBirth] = useState('');
    const [ticket, setTicket] = useState('');
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [busy, setBusy] = useState(false);
    const [busyText, setBusyText] = useState('Loading');
    const [wait, setWait] = useState(0);
    const [doneKind, setDoneKind] = useState('signed');
    const showLoader = useSmartLoader(busy);
    const codeRef = useRef(null);

    useEffect(() => {
        if (hasSessionMarker()) window.location.replace(safeNext(next));
    }, [next]);

    useEffect(() => {
        if (wait <= 0) return undefined;
        const id = setTimeout(() => setWait(value => value - 1), 1000);
        return () => clearTimeout(id);
    }, [wait]);

    useEffect(() => {
        if (step === 'code' && codeRef.current) codeRef.current.focus();
    }, [step]);

    useEffect(() => {
        if (step !== 'done') return undefined;
        const id = setTimeout(() => window.location.assign(safeNext(next)), 1700);
        return () => clearTimeout(id);
    }, [step, next]);

    function move(target, direction) {
        setDir(direction);
        setStep(target);
    }

    function changeMode(target) {
        if (target === mode || busy || step === 'done') return;
        setDir(target === 'in' ? 'left' : 'right');
        setMode(target);
        setStep('email');
        setEmail('');
        setCode('');
        setUsername('');
        setDisplayName('');
        setBirth('');
        setTicket('');
        setError('');
        setNotice('');
        setWait(0);
    }

    async function sendCode(event) {
        if (event) event.preventDefault();
        if (busy) return;
        setBusy(true);
        setBusyText('Sending your code');
        setError('');
        setNotice('');
        try {
            const result = await publicPost('/api/auth/code', { email, intent: mode === 'up' ? 'signup' : 'signin' });
            if (result.ok) {
                setCode('');
                setWait(60);
                move('code', 'left');
            } else if (result.data && result.data.reason === 'account_exists') {
                setDir('left');
                setMode('in');
                setStep('email');
                setCode('');
                setNotice('You already have a VERO account. Sign in below.');
            } else {
                if (result.data && result.data.retryAfterSeconds) setWait(result.data.retryAfterSeconds);
                setError(messageFor(result.data));
            }
        } catch {
            setError(NETWORK_ERROR);
        }
        setBusy(false);
    }

    async function verify(event) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setBusyText('Checking your code');
        setError('');
        try {
            const deviceJwk = await getDeviceKey().publicJwk();
            const result = await publicPost('/api/auth/verify', { email, code: code.trim(), deviceJwk });
            if (result.ok && result.data.status === 'signed_in') {
                setDoneKind('signed');
                move('done', 'left');
            } else if (result.ok && result.data.status === 'profile_required') {
                setTicket(result.data.ticket);
                setNotice(mode === 'in' ? 'No account uses this email yet. Finish creating yours.' : '');
                move('profile', 'left');
            } else {
                setError(messageFor(result.data));
            }
        } catch {
            setError(messageFor({ reason: 'device_key' }));
        }
        setBusy(false);
    }

    async function complete(event) {
        event.preventDefault();
        if (busy) return;
        setError('');
        const iso = toIsoDate(birth);
        if (!iso) {
            setError(messageFor({ reason: 'birth_format' }));
            return;
        }
        if (yearsOld(iso) < 13) {
            setError(messageFor({ reason: 'too_young' }));
            return;
        }
        setBusy(true);
        setBusyText('Creating your account');
        try {
            const deviceJwk = await getDeviceKey().publicJwk();
            const result = await publicPost('/api/auth/complete', {
                ticket,
                username,
                displayName: displayName.trim() || undefined,
                birthDate: iso,
                deviceJwk
            });
            if (result.ok) {
                setDoneKind('created');
                move('done', 'left');
            } else {
                if (result.data && result.data.reason === 'ticket') move('email', 'right');
                setError(messageFor(result.data));
            }
        } catch {
            setError(messageFor({ reason: 'device_key' }));
        }
        setBusy(false);
    }

    const copy = COPY[mode];

    return (
        <div className="auth-page">
            <div className="auth-card auth-unified" aria-busy={busy}>
                {step !== 'done' ? (
                    <div className="auth-switch" role="tablist" aria-label="Account" data-active={mode}>
                        <span className="auth-switch-thumb" aria-hidden="true" />
                        <button type="button" role="tab" aria-selected={mode === 'up'} className={mode === 'up' ? 'on' : ''} onClick={() => changeMode('up')}>Sign up</button>
                        <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => changeMode('in')}>Sign in</button>
                    </div>
                ) : null}
                <div className="auth-stage" data-dir={dir}>
                    <div className="auth-pane" key={mode + ':' + step}>
                        {step === 'email' ? (
                            <form onSubmit={sendCode} noValidate>
                                <h1>{copy.title}</h1>
                                <p className="auth-lead">{copy.lead}</p>
                                <label className="field">
                                    <span>Email</span>
                                    <input type="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} autoComplete="email" inputMode="email" placeholder="name@example.com" required />
                                </label>
                                {notice ? <p className="auth-ok" role="status">{notice}</p> : null}
                                {error ? <p className="auth-error" role="alert">{error}</p> : null}
                                <button className="btn-primary auth-submit" type="submit" disabled={busy || wait > 0 || email.trim().length < 6}>{busy ? 'Sending...' : wait > 0 ? 'Wait ' + wait + 's' : 'Send code'}</button>
                            </form>
                        ) : null}
                        {step === 'code' ? (
                            <form onSubmit={verify} noValidate>
                                <h1>Enter your code</h1>
                                <p className="auth-lead">We sent a 6-digit code to <b>{email}</b>. It expires in 10 minutes.</p>
                                <label className="field">
                                    <span>Code</span>
                                    <input ref={codeRef} className={'code-input' + (busy ? ' checking' : code.length === 6 && error ? ' shake' : '')} type="text" value={code} onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); const form = e.target.form; setCode(v); if (v.length === 6 && v !== code && !busy) setTimeout(() => form.requestSubmit(), 120); }} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" required />
                                </label>
                                {error ? <p className="auth-error" role="alert">{error}</p> : null}
                                <button className="btn-primary auth-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Checking...' : 'Continue'}</button>
                                <div className="auth-links">
                                    <button type="button" className="link-btn" onClick={() => { move('email', 'right'); setError(''); }}>Change email</button>
                                    <button type="button" className="link-btn" onClick={sendCode} disabled={busy || wait > 0}>{wait > 0 ? 'Resend in ' + wait + 's' : 'Resend code'}</button>
                                </div>
                            </form>
                        ) : null}
                        {step === 'profile' ? (
                            <form onSubmit={complete} noValidate>
                                <h1>Create your profile</h1>
                                <p className="auth-lead">Your email is verified. Pick a username and finish.</p>
                                {notice ? <p className="auth-ok" role="status">{notice}</p> : null}
                                <label className="field">
                                    <span>Username</span>
                                    <input type="text" value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} maxLength={20} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="your_name" required />
                                </label>
                                <label className="field">
                                    <span>Name <em>optional</em></span>
                                    <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={40} autoComplete="name" placeholder={username || 'Defaults to your username'} />
                                </label>
                                <label className="field">
                                    <span>Date of birth</span>
                                    <input type="text" value={birth} onChange={e => setBirth(maskDate(e.target.value))} inputMode="numeric" autoComplete="off" maxLength={10} placeholder="dd/mm/yyyy" required />
                                </label>
                                <p className="auth-hint">By continuing you accept the <a href="/terms">Terms</a> and the <a href="/privacy">Privacy Policy</a>. You must be 13 or older. Your date of birth is never shown.</p>
                                {error ? <p className="auth-error" role="alert">{error}</p> : null}
                                <button className="btn-primary auth-submit" type="submit" disabled={busy || username.length < 3 || birth.length !== 10}>{busy ? 'Creating...' : 'Create account'}</button>
                            </form>
                        ) : null}
                        {step === 'done' ? (
                            <div className="auth-done" role="status">
                                <span className="auth-done-badge"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
                                <h1>{doneKind === 'created' ? 'Account created' : 'You are signed in'}</h1>
                                <p className="auth-lead">{doneKind === 'created' ? 'Welcome to VERO.' : 'Welcome back.'} Taking you in...</p>
                            </div>
                        ) : null}
                    </div>
                </div>
                {showLoader ? (
                    <div className="auth-busy">
                        <VeroLoader label={busyText} />
                    </div>
                ) : null}
            </div>
        </div>
    );
}
