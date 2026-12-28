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
            const hues = dark ? ['255,95,15', '150,40,70', '45,95,170', '30,120,125', '255,140,60'] : ['255,110,30', '235,80,110', '60,135,240', '20,175,165', '255,170,70'];
            const t = time / 5500;
            ctx.clearRect(0, 0, w, h);
            hues.forEach((hue, i) => {
                const base = h * (0.08 + i * 0.22);
                const edge = x => base + Math.sin(x / w * 3.4 + t * (i % 2 ? -1 : 1) + i * 1.7) * h * 0.12 + Math.sin(x / w * 7 + t * 0.6 + i) * h * 0.035;
                const thick = x => h * (0.07 + 0.05 * Math.sin(x / w * 2.6 - t * 0.8 + i * 2));
                const fill = ctx.createLinearGradient(0, 0, w, 0);
                const alpha = dark ? 0.24 : 0.3;
                fill.addColorStop(0, 'rgba(' + hue + ',0.03)');
                fill.addColorStop(0.5 + 0.35 * Math.sin(t * 0.5 + i), 'rgba(' + hue + ',' + alpha + ')');
                fill.addColorStop(1, 'rgba(' + hue + ',0.05)');
                ctx.beginPath();
                for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, edge(x) - thick(x));
                for (let x = w + 8; x >= 0; x -= 8) ctx.lineTo(x, edge(x) + thick(x));
                ctx.fillStyle = fill;
                ctx.fill();
            });
        };
        const size = () => {
            const ratio = 0.35;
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
