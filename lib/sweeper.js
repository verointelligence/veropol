import connect from '@/lib/db';
import Report from '@/models/Report';
import { getEngine } from '@/lib/news/engine';
import { ingest, queueOverview } from '@/lib/reports';
import { overviewConfig } from '@/lib/overview/generate';

const KEY = Symbol.for('vero.sweeper');

export async function sweepOnce() {
    if (!overviewConfig()) return { skipped: true };
    const data = await getEngine().theaters();
    let seen = 0;
    for (const [id, t] of Object.entries((data && data.theaters) || {})) {
        if (!t) continue;
        const items = [t.lead].concat(Array.isArray(t.more) ? t.more : []).filter(Boolean);
        await ingest(items, { theater: id, warm: 10 });
        seen += items.length;
    }
    for (const card of (data && data.developing) || []) {
        if (card && card.lead) await ingest([card.lead], { warm: 2 });
    }
    if (await connect()) {
        const backlog = await Report.find({ 'overview.generatedAt': { $exists: false } })
            .sort({ publishedAt: -1 })
            .limit(40)
            .select('slug')
            .lean()
            .catch(() => []);
        backlog.forEach(d => queueOverview(d.slug));
    }
    return { seen };
}

export function startSweeper() {
    if (globalThis[KEY] || process.env.DISABLE_SWEEPER === '1') return;
    if (process.env.NODE_ENV !== 'production' && process.env.FORCE_SWEEPER !== '1') return;
    const parsed = parseInt(process.env.SWEEP_SECONDS || '240', 10);
    const every = Math.max(60, Number.isFinite(parsed) ? parsed : 240) * 1000;
    let running = false;
    const tick = async () => {
        if (running) return;
        running = true;
        try {
            await sweepOnce();
        } catch (e) {
            console.error('[sweeper]', String(e && e.message ? e.message : e).slice(0, 160));
        } finally {
            running = false;
        }
    };
    globalThis[KEY] = { startedAt: Date.now() };
    const first = setTimeout(tick, 25000);
    const loop = setInterval(tick, every);
    if (first.unref) first.unref();
    if (loop.unref) loop.unref();
    console.log('[sweeper] started, every ' + every / 1000 + 's');
}
