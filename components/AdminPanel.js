'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Avatar from '@/components/Avatar';
import { apiFetch } from '@/lib/client/api';
import { messageFor } from '@/lib/client/messages';
import { BADGES } from '@/content/badges';

export default function AdminPanel() {
    const [tab, setTab] = useState('users');
    const [q, setQ] = useState('');
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [armed, setArmed] = useState('');

    const load = useCallback(async () => {
        const result = await apiFetch('/api/admin?' + new URLSearchParams({ tab, q, page: String(page) })).catch(() => null);
        if (result && result.ok) {
            setData({ ...result.data, tab });
            setError('');
        } else {
            setData(null);
            setError(result && [401, 404].includes(result.status) ? 'This page is not available.' : messageFor(result && result.data));
        }
    }, [tab, q, page]);

    useEffect(() => {
        const timer = setTimeout(load, 250);
        return () => clearTimeout(timer);
    }, [load]);

    async function act(body) {
        setArmed('');
        const result = await apiFetch('/api/admin', { method: 'POST', body }).catch(() => null);
        if (!result || !result.ok) setError(messageFor(result && result.data));
        else load();
    }

    const danger = (key, body) => (
        <button type="button" className="btn-mini" onClick={() => (armed === key ? act(body) : setArmed(key))}>{armed === key ? 'Confirm delete' : 'Delete'}</button>
    );

    return (
        <main className="admin-page">
            <h1>Admin</h1>
            <Link className="btn-mini" href="/identity">Visual Identity</Link>
            <div className="admin-bar">
                {['users', 'articles'].map(name => (
                    <button key={name} type="button" className={'filter-btn' + (tab === name ? ' active' : '')} onClick={() => { setTab(name); setPage(1); }}>{name === 'users' ? 'Users' : 'Articles'}</button>
                ))}
                <input type="search" value={q} maxLength={60} placeholder="Search" aria-label="Search" onChange={e => { setQ(e.target.value); setPage(1); }} />
            </div>
            {error ? <p className="auth-error" role="alert">{error}</p> : null}
            {data ? <p>{data.total} total</p> : null}
            {data && data.tab === 'users' ? data.items.map(user => (
                <div className="admin-row" key={user._id}>
                    <Avatar username={user.username} name={user.displayName} version={user.avatarVersion} />
                    <div className="admin-who"><Link href={'/u/' + user.username + '?view=public'}><b>{user.displayName}</b> @{user.username}</Link><small>{user.email}</small></div>
                    {['verified', 'expert', 'editor'].map(key => (
                        <button key={key} type="button" className={'btn-mini' + ((user.badges || []).includes(key) ? ' on' : '')} aria-pressed={(user.badges || []).includes(key)} onClick={() => act({ action: 'badge', id: user._id, badge: key })}><i className={'ph ' + BADGES[key].icon} /> {BADGES[key].label}</button>
                    ))}
                    <button type="button" className="btn-mini" onClick={() => act({ action: 'ban', id: user._id })}>{user.banned ? 'Unban' : 'Ban'}</button>
                    {danger(user._id, { action: 'delete_user', id: user._id })}
                </div>
            )) : null}
            {data && data.tab === 'articles' ? data.items.map(item => (
                <div className="admin-row" key={item.slug}>
                    <Link className="admin-who" href={'/articles/' + item.slug}><b>{item.title}</b></Link>
                    {danger(item.slug, { action: 'delete_article', slug: item.slug })}
                </div>
            )) : null}
            {data && data.pages > 1 ? (
                <div className="admin-bar">
                    <button type="button" className="btn-mini" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                    <button type="button" className="btn-mini" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
                </div>
            ) : null}
        </main>
    );
}
