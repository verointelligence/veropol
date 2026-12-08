import { useEffect, useRef, useState } from 'react';

export function useSmartLoader(active, { delay = 350, minimum = 600 } = {}) {
    const [visible, setVisible] = useState(false);
    const shownAt = useRef(0);
    useEffect(() => {
        let showTimer = null;
        let hideTimer = null;
        if (active) {
            showTimer = setTimeout(() => {
                shownAt.current = Date.now();
                setVisible(true);
            }, delay);
        } else if (shownAt.current) {
            const left = Math.max(0, minimum - (Date.now() - shownAt.current));
            hideTimer = setTimeout(() => {
                shownAt.current = 0;
                setVisible(false);
            }, left);
        }
        return () => {
            clearTimeout(showTimer);
            clearTimeout(hideTimer);
        };
    }, [active, delay, minimum]);
    return visible;
}
