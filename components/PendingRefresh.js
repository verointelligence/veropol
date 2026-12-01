'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function PendingRefresh({ every = 12, max = 10 }) {
    const router = useRouter();
    useEffect(() => {
        let runs = 0;
        const id = setInterval(() => {
            runs += 1;
            if (document.visibilityState === 'visible') router.refresh();
            if (runs >= max) clearInterval(id);
        }, every * 1000);
        return () => clearInterval(id);
    }, [router, every, max]);
    return null;
}
