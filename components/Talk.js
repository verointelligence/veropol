'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Avatar from '@/components/Avatar';
import Badge from '@/components/Badge';
import { apiFetch } from '@/lib/client/api';
import { messageFor } from '@/lib/client/messages';
import { timeAgo } from '@/lib/format';

export default function Talk({ slug, body }) {
    const [data, setData] = useState(null);
    const [text, setText] = useState('');
    const [draft, setDraft] = useState(null);
    const [note, setNote] = useState('');
    const path = '/api/articles/' + slug + '/talk';

    const load = useCallback(async () => {
        const result = await apiFetch(path).catch(() => null);
        if (result && result.ok) setData(result.data);
    }, [path]);

    useEffect(() => {
        load();
    }, [load]);

    async function send(payload, done) {
        const result = await apiFetch(path, { method: 'POST', body: payload }).catch(() => null);
        if (!result || !result.ok) {
            setNote(messageFor(result && result.data));
            return;
        }
        setNote(done || '');
        if (payload.action === 'comment') setText('');
        if (payload.action === 'propose') setDraft(null);
        if (payload.action === 'accept') window.location.reload();
        else load();
    }

    const name = x => x.author ? <><Link href={'/u/' + x.author.username}><b>{x.author.displayName}</b></Link>{x.author.badges.filter(b => b !== 'email_verified').map(b => <Badge key={b} id={b} small />)}</> : <b>VERO member</b>;

    return (
        <section className="talk">
            <h2>Discussion</h2>
            <div className="admin-bar">
                <Link className="btn-mini" href={'/articles/new?from=' + slug}>Write a response</Link>
                {data && data.signedIn && !data.owner ? <button type="button" className="btn-mini" onClick={() => setDraft(draft === null ? body : null)}>Suggest an edit</button> : null}
            </div>
            {draft !== null ? (
                <div className="talk-box">
                    <textarea value={draft} rows={12} maxLength={30000} aria-label="Your edit" onChange={e => setDraft(e.target.value)} />
                    <button type="button" className="btn-primary" onClick={() => send({ action: 'propose', text: draft }, 'Sent to the author.')}>Send to author</button>
                </div>
            ) : null}
            {data && data.proposals.map(p => (
                <div className="admin-row fresh" key={p.id}>
                    <div className="admin-who">{name(p)}<details><summary>Read the proposed text</summary><p className="talk-text">{p.body}</p></details></div>
                    <button type="button" className="btn-mini" onClick={() => send({ action: 'accept', id: p.id })}>Accept</button>
                    <button type="button" className="btn-mini" onClick={() => send({ action: 'reject', id: p.id })}>Decline</button>
                </div>
            ))}
            {data && data.signedIn ? (
                <div className="talk-box">
                    <textarea value={text} rows={3} maxLength={500} placeholder="Add to the discussion" aria-label="Comment" onChange={e => setText(e.target.value)} />
                    <button type="button" className="btn-primary" disabled={text.trim().length < 2} onClick={() => send({ action: 'comment', text })}>Post</button>
                </div>
            ) : <Link className="btn-ghost" href={'/login?next=/articles/' + slug}>Sign in to join</Link>}
            {note ? <p className="auth-hint" role="status">{note}</p> : null}
            {data && data.comments.map(c => (
                <div className="admin-row" key={c.id}>
                    {c.author ? <Avatar username={c.author.username} name={c.author.displayName} version={c.author.avatarVersion} /> : null}
                    <div className="admin-who"><span>{name(c)} <small>{timeAgo(c.at)}</small></span><span className="talk-text">{c.text}</span></div>
                    {data.signedIn && c.author ? <button type="button" className="btn-mini" onClick={() => setText('@' + c.author.username + ' ')}>Reply</button> : null}
                    {c.mine ? <button type="button" className="btn-mini" onClick={() => send({ action: 'delete', id: c.id })}>Delete</button> : null}
                </div>
            ))}
        </section>
    );
}
