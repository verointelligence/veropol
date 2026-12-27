'use client';

import { useEffect } from 'react';
import { apiFetch, hasSessionMarker } from '@/lib/client/api';

export default function SelfRedirect({ username }) {
    useEffect(() => {
        if (!hasSessionMarker() || new URLSearchParams(window.location.search).get('view') === 'public') return;
        apiFetch('/api/me')
            .then(result => {
                if (result.ok && result.data && result.data.ok && result.data.user.username === username) window.location.replace('/account');
            })
            .catch(() => {});
    }, [username]);
    return null;
}
