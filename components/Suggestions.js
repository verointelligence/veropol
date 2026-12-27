'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const KEY = 'vero_recent';

export default function Suggestions({ items, itemClass, current = '', personal = false }) {
    const [list, setList] = useState(items);

    useEffect(() => {
        if (!personal) {
            setList(items);
            return;
        }
        let recent = [];
        try {
            const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
            if (Array.isArray(saved)) recent = saved.filter(v => typeof v === 'string').map(v => v.slice(0, 40));
            if (current) {
                recent = [current.slice(0, 40), ...recent.filter(v => v !== current.slice(0, 40))].slice(0, 6);
                localStorage.setItem(KEY, JSON.stringify(recent));
            }
        } catch {
            recent = [];
        }
        setList([...new Set([...recent.filter(v => v !== current), ...items])].slice(0, 3));
    }, [items, current, personal]);

    return list.map(text => (
        <Link key={text} className={itemClass} href={'/explore?q=' + encodeURIComponent(text)} prefetch={false}>{text}</Link>
    ));
}
