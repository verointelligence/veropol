'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Avatar from '@/components/Avatar';
import { apiFetch, hasSessionMarker } from '@/lib/client/api';

export default function Social({ username, followers, following }) {
    const [state, setState] = useState(null);
    const [modal, setModal] = useState(null);
    const [failed, setFailed] = useState(false);

    async function refresh() {
        const result = await apiFetch('/api/social?view=state&u=' + username).catch(() => null);
        if (result && result.ok) setState(result.data);
    }

    useEffect(() => {
        if (hasSessionMarker()) refresh();
    }, [username]);

    async function toggle() {
        if (!hasSessionMarker()) {
            window.location.assign('/login?next=/u/' + username);
            return;
        }
        const result = await apiFetch('/api/social', { method: 'POST', body: { action: state && state.status !== 'none' ? 'unfollow' : 'follow', username } }).catch(() => null);
        setFailed(!result || !result.ok);
        refresh();
    }

    async function open(kind) {
        const result = await apiFetch('/api/social?view=list&kind=' + kind + '&u=' + username).catch(() => null);
        setModal({ kind, items: result && result.ok ? result.data.items : null, locked: Boolean(result && result.status === 403) });
    }

    const label = !state || state.status === 'none' ? 'Follow' : state.status === 'pending' ? 'Requested' : 'Following';

    return (
        <div className="social">
            <button type="button" className="btn-mini" onClick={() => open('followers')}><b>{followers}</b> Followers</button>
            <button type="button" className="btn-mini" onClick={() => open('following')}><b>{following}</b> Following</button>
            {state && state.self ? null : <button type="button" className={label === 'Follow' ? 'btn-primary' : 'btn-ghost'} onClick={toggle}>{label}</button>}
            {failed ? <p className="auth-error" role="alert">That did not work. Try again.</p> : null}
            {modal ? (
                <div className="sheet" onClick={() => setModal(null)}>
                    <div className="sheet-card" role="dialog" aria-modal="true" aria-label={modal.kind} onClick={e => e.stopPropagation()}>
                        <button type="button" className="btn-mini" autoFocus onClick={() => setModal(null)}>Close</button>
                        {modal.locked ? <p>This account is private.</p> : !modal.items ? <p>Try again shortly.</p> : !modal.items.length ? <p>No one yet.</p> : modal.items.map(p => (
                            <Link key={p.username} href={'/u/' + p.username} className="person" onClick={() => setModal(null)}>
                                <Avatar username={p.username} name={p.displayName} version={p.avatarVersion} />
                                <span><b>{p.displayName}</b> @{p.username}</span>
                            </Link>
                        ))}
                    </div>
                </div>
            ) : null}
        </div>
    );
}
