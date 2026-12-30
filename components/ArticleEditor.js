'use client';

import { useEffect, useRef, useState } from 'react';
import { apiFetch, apiUpload, hasSessionMarker } from '@/lib/client/api';
import { messageFor } from '@/lib/client/messages';
import VeroLoader from '@/components/VeroLoader';
import { ARTICLE_CATEGORIES } from '@/lib/articles-core';
import { CATEGORIES } from '@/lib/format';

export default function ArticleEditor({ mode = 'new', slug = '', authorUsername = '', initial }) {
    const [title, setTitle] = useState(initial ? initial.title : '');
    const [category, setCategory] = useState(initial ? initial.category : 'opinion');
    const [summary, setSummary] = useState(initial ? initial.summary : '');
    const [body, setBody] = useState(initial ? initial.body : '');
    const [error, setError] = useState('');
    const [sources, setSources] = useState(initial ? (initial.sources || []).join('\n') : '');
    const [owner, setOwner] = useState(false);
    const area = useRef(null);

    function wrap(before, after) {
        const el = area.current;
        const from = el.selectionStart;
        const to = el.selectionEnd;
        setBody(body.slice(0, from) + before + (body.slice(from, to) || 'text') + after + body.slice(to));
        el.focus();
    }
    const [cover, setCover] = useState(null);
    const [busy, setBusy] = useState(false);
    const [allowed, setAllowed] = useState(null);

    const nextPath = mode === 'edit' ? '/articles/' + slug + '/edit' : '/articles/new';

    useEffect(() => {
        let cancelled = false;
        if (!hasSessionMarker()) {
            window.location.replace('/login?next=' + encodeURIComponent(nextPath));
            return undefined;
        }
        apiFetch('/api/me')
            .then(result => {
                if (cancelled) return;
                if (!result.ok || !result.data || !result.data.ok) {
                    window.location.replace('/login?next=' + encodeURIComponent(nextPath));
                    return;
                }
                const user = result.data.user;
                setOwner(user.isAdmin === true && user.username === 'verointels');
                if (!user.isAdult) setAllowed('adult');
                else if (mode === 'edit' && user.username !== authorUsername && !user.isAdmin) setAllowed('owner');
                else setAllowed('yes');
            })
            .catch(() => {
                if (!cancelled) window.location.replace('/login?next=' + encodeURIComponent(nextPath));
            });
        return () => {
            cancelled = true;
        };
    }, [mode, authorUsername, nextPath]);

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        if (cover && cover.size > 2 * 1024 * 1024) {
            setError(messageFor({ reason: 'avatar_size' }));
            return;
        }
        setBusy(true);
        setError('');
        const payload = { title, category, summary, body, sources: sources.split('\n'), from: new URLSearchParams(window.location.search).get('from') || undefined };
        const result = mode === 'edit'
            ? await apiFetch('/api/articles/' + slug, { method: 'PATCH', body: payload })
            : await apiFetch('/api/articles', { method: 'POST', body: payload });
        if (result.ok && result.data && result.data.slug) {
            if (cover) {
                const upload = await apiUpload('/api/articles/' + result.data.slug + '/cover', cover).catch(() => null);
                if (!upload || !upload.ok) window.alert('Saved, but the cover was not uploaded. Open Edit to try again.');
            }
            window.location.assign('/articles/' + result.data.slug);
            return;
        }
        setBusy(false);
        setError(messageFor(result.data));
    }

    if (allowed === null) return <main className="editor-page"><div className="auth-busy"><VeroLoader label="Loading" /></div></main>;
    if (allowed === 'adult') return <main className="editor-page"><p className="auth-error">Publishing is limited to users aged 18 or older.</p></main>;
    if (allowed === 'owner') return <main className="editor-page"><p className="auth-error">You can only edit your own articles.</p></main>;

    return (
        <main className="editor-page">
            <h1>{mode === 'edit' ? 'Edit article' : 'Write an article'}</h1>
            <p className="auth-lead">Articles are published immediately under your name. Keep them accurate and respectful.</p>
            <form className="editor-form" onSubmit={submit} noValidate>
                <label className="field"><span>Title</span><input type="text" value={title} onChange={e => setTitle(e.target.value)} maxLength={140} required /></label>
                <label className="field">
                    <span>Category</span>
                    <select value={category} onChange={e => setCategory(e.target.value)}>
                        {ARTICLE_CATEGORIES.filter(key => owner || key !== 'announcement').map(key => <option key={key} value={key}>{CATEGORIES[key].label}</option>)}
                    </select>
                </label>
                <label className="field"><span>Cover image (optional, max 2 MB)</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e => setCover(e.target.files[0] || null)} /></label>
                <label className="field"><span>Summary</span><textarea value={summary} onChange={e => setSummary(e.target.value)} maxLength={300} rows={3} required /></label>
                <p className="auth-hint">{summary.length}/300</p>
                <div className="avatar-actions">
                    <button type="button" className="btn-mini" aria-label="Bold" onClick={() => wrap('**', '**')}><b>B</b></button>
                    <button type="button" className="btn-mini" aria-label="Italic" onClick={() => wrap('*', '*')}><i>I</i></button>
                    <button type="button" className="btn-mini" onClick={() => wrap('\n\n## ', '\n\n')}>Heading</button>
                    <button type="button" className="btn-mini" onClick={() => wrap('\n\n- ', '\n\n')}>List</button>
                </div>
                <label className="field"><span>Article</span><textarea ref={area} className="editor-body" value={body} onChange={e => setBody(e.target.value)} maxLength={30000} rows={18} required /></label>
                <p className="auth-hint">{body.length}/30,000. Use a blank line between paragraphs, a line starting with ## for a heading and lines starting with - for a list. At most 3 links.</p>
                <label className="field"><span>Sources (optional, one https link per line)</span><textarea value={sources} onChange={e => setSources(e.target.value)} rows={3} maxLength={1600} /></label>
                {error ? <p className="auth-error" role="alert">{error}</p> : null}
                <div className="auth-links">
                    <button className="btn-primary" type="submit" disabled={busy}>{busy ? 'Publishing...' : mode === 'edit' ? 'Save changes' : 'Publish'}</button>
                    <a className="link-btn" href={mode === 'edit' ? '/articles/' + slug : '/articles'}>Cancel</a>
                </div>
            </form>
        </main>
    );
}
