'use client';

import { useEffect, useRef, useState } from 'react';
import { publicPost } from '@/lib/client/api';
import { messageFor } from '@/lib/client/messages';
import { useSmartLoader } from '@/lib/client/useSmartLoader';
import VeroLoader from '@/components/VeroLoader';

const TOPICS = [
    { id: 'bug', label: 'Something is broken', icon: 'ph-bug' },
    { id: 'report', label: 'Report or news issue', icon: 'ph-newspaper' },
    { id: 'source', label: 'Suggest a source', icon: 'ph-broadcast' },
    { id: 'idea', label: 'Feature idea', icon: 'ph-lightbulb' },
    { id: 'account', label: 'Account or sign in', icon: 'ph-user-circle' },
    { id: 'other', label: 'Something else', icon: 'ph-chat-circle-text' }
];

const NETWORK_ERROR = 'Network problem. Check your connection and try again.';

export default function FeedbackForm() {
    const [topic, setTopic] = useState('');
    const [message, setMessage] = useState('');
    const [contact, setContact] = useState('');
    const [trap, setTrap] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState(false);
    const showLoader = useSmartLoader(busy);
    const started = useRef(0);

    useEffect(() => {
        started.current = performance.now();
    }, []);

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        if (!topic) {
            setError(messageFor({ reason: 'feedback_topic' }));
            return;
        }
        setBusy(true);
        setError('');
        let from = '';
        try {
            const ref = document.referrer ? new URL(document.referrer) : null;
            if (ref && ref.host === window.location.host && ref.pathname !== '/feedback') from = ref.pathname;
        } catch {
            from = '';
        }
        try {
            const result = await publicPost('/api/feedback', {
                topic,
                message,
                contact,
                website: trap,
                page: from,
                elapsed: Math.round(performance.now() - started.current)
            });
            if (result.ok) {
                setSent(true);
            } else {
                setError(messageFor(result.data));
            }
        } catch {
            setError(NETWORK_ERROR);
        }
        setBusy(false);
    }

    function again() {
        setTopic('');
        setMessage('');
        setContact('');
        setError('');
        setSent(false);
        started.current = performance.now();
    }

    return (
        <div className="auth-page">
            <div className="auth-card fb-card" aria-busy={busy}>
                {sent ? (
                    <div className="auth-done" role="status">
                        <span className="auth-done-badge"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
                        <h1>Thank you</h1>
                        <p className="auth-lead">Your feedback reached the VERO team. We read every message.</p>
                        <button type="button" className="link-btn" onClick={again}>Send another</button>
                    </div>
                ) : (
                    <form onSubmit={submit} noValidate>
                        <h1>Send feedback</h1>
                        <p className="auth-lead">Pick a topic and tell us what you found. No account needed.</p>
                        <div className="fb-topics" role="radiogroup" aria-label="Topic">
                            {TOPICS.map(item => (
                                <button key={item.id} type="button" role="radio" aria-checked={topic === item.id} className={'fb-topic' + (topic === item.id ? ' on' : '')} onClick={() => { setTopic(item.id); setError(''); }}>
                                    <i className={'ph ' + item.icon} />
                                    <span>{item.label}</span>
                                </button>
                            ))}
                        </div>
                        <label className="field">
                            <span>Message</span>
                            <textarea value={message} onChange={e => setMessage(e.target.value)} maxLength={2000} rows={6} placeholder="What happened, what did you expect, and where?" required />
                        </label>
                        <p className="fb-count">{message.length} / 2000</p>
                        <label className="field">
                            <span>Email <em>optional, only if you want a reply</em></span>
                            <input type="email" value={contact} onChange={e => setContact(e.target.value)} maxLength={254} autoComplete="email" inputMode="email" placeholder="name@example.com" />
                        </label>
                        <div className="fb-trap" aria-hidden="true">
                            <label>Website<input type="text" tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} /></label>
                        </div>
                        {error ? <p className="auth-error" role="alert">{error}</p> : null}
                        <button className="btn-primary auth-submit" type="submit" disabled={busy || message.trim().length < 10}>{busy ? 'Sending...' : 'Send feedback'}</button>
                    </form>
                )}
                {showLoader ? (
                    <div className="auth-busy">
                        <VeroLoader label="Sending your feedback" />
                    </div>
                ) : null}
            </div>
        </div>
    );
}
