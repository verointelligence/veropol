'use client';

import { useEffect, useState } from 'react';
import { apiFetch, hasSessionMarker } from '@/lib/client/api';

export default function OwnerOnly({ children }) {
    const [state, setState] = useState('wait');

    useEffect(() => {
        if (!hasSessionMarker()) {
            setState('no');
            return;
        }
        apiFetch('/api/me')
            .then(r => setState(r.ok && r.data.user.isAdmin && r.data.user.username === 'verointels' ? 'yes' : 'no'))
            .catch(() => setState('no'));
    }, []);

    if (state === 'yes') return children;
    return <main className="doc-page">{state === 'no' ? <h1>This page is not available.</h1> : null}</main>;
}
