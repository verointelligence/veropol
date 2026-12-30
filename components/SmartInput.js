'use client';

import { useEffect, useState } from 'react';

const ICONS = { Country: 'ph-flag', Leader: 'ph-bank', Conflict: 'ph-warning', Organization: 'ph-buildings', Place: 'ph-map-pin', Person: 'ph-user', Topic: 'ph-newspaper' };

export default function SmartInput({ defaultValue = '', onType }) {
    const [value, setValue] = useState(defaultValue);
    const [items, setItems] = useState([]);
    const [open, setOpen] = useState(false);
    const [on, setOn] = useState(-1);

    useEffect(() => {
        if (!open || value.trim().length < 2) {
            setItems([]);
            return undefined;
        }
        const stop = new AbortController();
        const timer = setTimeout(() => {
            fetch('/api/suggest?q=' + encodeURIComponent(value.trim()), { signal: stop.signal })
                .then(r => r.json())
                .then(d => { setItems(d.items || []); setOn(-1); })
                .catch(() => {});
        }, 220);
        return () => {
            clearTimeout(timer);
            stop.abort();
        };
    }, [value, open]);

    const pick = item => window.location.assign('/explore?q=' + encodeURIComponent(item.title));

    function keys(event) {
        if (event.key === 'Escape') setOpen(false);
        if (!open || !items.length) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOn((on + (event.key === 'ArrowDown' ? 1 : items.length)) % items.length);
        }
        if (event.key === 'Enter' && items[on]) {
            event.preventDefault();
            pick(items[on]);
        }
    }

    return (
        <>
            <input type="text" name="q" value={value} maxLength={120} autoComplete="off" spellCheck={false} placeholder="Leaders, nations, wars, ideas or @people" aria-label="Search" onChange={e => { setValue(e.target.value); setOpen(true); if (onType) onType(e.target.value); }} onKeyDown={keys} onBlur={() => setOpen(false)} />
            {open && items.length ? (
                <ul className="ac-box" role="listbox">
                    {items.map((item, i) => (
                        <li key={item.title} role="option" aria-selected={i === on} className={'ac-item' + (i === on ? ' on' : '')} onMouseDown={e => { e.preventDefault(); pick(item); }}>
                            {item.image ? <img className={item.kind === 'Country' ? 'ac-flag' : 'ac-face'} src={item.image} alt="" referrerPolicy="no-referrer" /> : <span className="ac-face">{item.title.slice(0, 1)}</span>}
                            <span className="ac-main"><b>{item.title}</b><em>{item.about}</em><em>{item.more}</em></span>
                            <small><i className={'ph ' + ICONS[item.kind]} /> {item.kind}</small>
                        </li>
                    ))}
                </ul>
            ) : null}
        </>
    );
}
