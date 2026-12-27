'use client';

import { useEffect, useRef } from 'react';

export default function Backdrop() {
    const ref = useRef(null);

    useEffect(() => {
        const canvas = ref.current;
        const ctx = canvas.getContext('2d');
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let frame = 0;
        let last = 0;
        const draw = time => {
            const w = canvas.width;
            const h = canvas.height;
            const dark = document.documentElement.getAttribute('data-theme') !== 'light';
            const hues = dark ? ['255,90,10', '70,110,190', '130,140,160'] : ['240,90,0', '40,110,220', '0,150,140'];
            const t = time / 9000;
            ctx.clearRect(0, 0, w, h);
            hues.forEach((hue, band) => {
                const base = h * (0.22 + band * 0.3);
                for (let line = 0; line < 9; line++) {
                    ctx.beginPath();
                    for (let x = 0; x <= w + 24; x += 24) {
                        const y = base + Math.sin(x / w * 4 + t + band * 2 + line * 0.13) * h * 0.11 + Math.sin(x / w * 9 - t * 0.7 + line * 0.2) * h * 0.03 + line * h * 0.012;
                        if (x) ctx.lineTo(x, y);
                        else ctx.moveTo(x, y);
                    }
                    ctx.strokeStyle = 'rgba(' + hue + ',' + (dark ? 0.16 : 0.2) * (1 - line / 11) + ')';
                    ctx.lineWidth = line ? 1.2 : 26;
                    ctx.stroke();
                }
            });
        };
        const size = () => {
            const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = window.innerWidth * ratio;
            canvas.height = window.innerHeight * ratio;
            draw(last);
        };
        const loop = time => {
            frame = requestAnimationFrame(loop);
            if (time - last < 33) return;
            last = time;
            draw(time);
        };
        const watch = new MutationObserver(() => draw(last));
        watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        window.addEventListener('resize', size);
        size();
        if (!still) frame = requestAnimationFrame(loop);
        return () => {
            cancelAnimationFrame(frame);
            watch.disconnect();
            window.removeEventListener('resize', size);
        };
    }, []);

    return <canvas ref={ref} className="live-bg" aria-hidden="true" />;
}
