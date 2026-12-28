'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Avatar from '@/components/Avatar';
import { apiFetch, hasSessionMarker } from '@/lib/client/api';
import { timeAgo } from '@/lib/format';

const TEXT = { follow: 'started following you', request: 'asked to follow you', accepted: 'accepted your request' };

export default function Inbox() {
    const [items, setItems] = useState(null);

    const load = useCallback(async () => {
        const result = await apiFetch('/api/social?view=inbox').catch(() => null);
        setItems(result && result.ok ? result.data.items : []);
    }, []);

    useEffect(() => {
        if (hasSessionMarker()) load();
        else window.location.replace('/login?next=/notifications');
    }, [load]);

    async function answer(action, username) {
        await apiFetch('/api/social', { method: 'POST', body: { action, username } });
        load();
    }

    return (
        <main className="admin-page">
            <h1>Notifications</h1>
            {items && !items.length ? <p>You are all caught up.</p> : null}
            {(items || []).map(n => (
                <div className={'admin-row' + (n.read ? '' : ' fresh')} key={n.type + n.username}>
                    <Avatar username={n.username} name={n.displayName} version={n.avatarVersion} />
                    <div className="admin-who"><Link href={'/u/' + n.username}><b>{n.displayName}</b> {TEXT[n.type]}</Link><small>{timeAgo(n.at)}</small></div>
                    {n.type === 'request' ? (
                        <>
                            <button type="button" className="btn-mini" onClick={() => answer('accept', n.username)}>Accept</button>
                            <button type="button" className="btn-mini" onClick={() => answer('decline', n.username)}>Decline</button>
                        </>
                    ) : null}
                </div>
            ))}
        </main>
    );
}
