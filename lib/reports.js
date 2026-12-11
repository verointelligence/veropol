import connect from '@/lib/db';
import Report from '@/models/Report';
import { getEngine, matchSource, theaterOf } from '@/lib/news/engine';
import { validCover } from '@/lib/format';
import { createLimiter } from '@/lib/rate-limit';
import { isReportSlug, reportSlug, urlHash } from '@/lib/slug';
import { buildMaterial } from '@/lib/overview/prompt';
import { generateOverview, overviewConfig } from '@/lib/overview/generate';
import { englishFields } from '@/lib/translate';
import { THEATERS, isTheater } from '@/content/theaters';

const DAY_MS = 24 * 60 * 60 * 1000;
const PACE_PARSED = parseInt(process.env.OVERVIEW_PACE_MS || '12000', 10);
const PACE_MS = Number.isFinite(PACE_PARSED) && PACE_PARSED >= 0 ? PACE_PARSED : 12000;
const QUEUE_KEY = Symbol.for('vero.overview.queue');
const upsertLimiter = createLimiter({ limit: 3000, windowMs: DAY_MS, maxKeys: 4 });

function queueState() {
    if (!globalThis[QUEUE_KEY]) globalThis[QUEUE_KEY] = { running: false, pending: [], queued: new Set() };
    return globalThis[QUEUE_KEY];
}

export function slugFor(item) {
    return reportSlug(item.title, item.url);
}

export async function rememberItems(items, { theater } = {}) {
    if (!Array.isArray(items) || !items.length) return;
    if (!(await connect())) return;
    const now = new Date();
    const ops = [];
    for (const it of items.slice(0, 40)) {
        if (!it || it.web || typeof it.url !== 'string' || typeof it.title !== 'string') continue;
        if (!/^https?:\/\//.test(it.url) || it.url.length > 1500) continue;
        const source = matchSource(it.url);
        if (!source) continue;
        const published = new Date(it.publishedAt);
        if (Number.isNaN(published.getTime())) continue;
        if (!upsertLimiter.check('global').ok) break;
        const found = theater || theaterOf(it.title, it.description) || '';
        ops.push({
            updateOne: {
                filter: { slug: slugFor(it) },
                update: {
                    $setOnInsert: {
                        urlHash: urlHash(it.url),
                        url: it.url,
                        title: it.title.slice(0, 300),
                        description: String(it.description || '').slice(0, 400),
                        source: source.name,
                        sourceRegion: source.region,
                        image: typeof it.image === 'string' && /^https?:\/\//.test(it.image) ? it.image.slice(0, 1000) : '',
                        publishedAt: published,
                        theater: found,
                        category: typeof it.cat === 'string' ? it.cat.slice(0, 24) : 'intel',
                        lang: typeof it.lang === 'string' ? it.lang.slice(0, 8) : 'en',
                        firstSeenAt: now
                    },
                    $set: { lastSeenAt: now }
                },
                upsert: true
            }
        });
    }
    if (ops.length) await Report.bulkWrite(ops, { ordered: false }).catch(() => null);
}

export async function getReport(slug) {
    if (!isReportSlug(slug)) return null;
    if (!(await connect())) return null;
    return Report.findOne({ slug }).lean().catch(() => null);
}

export async function relatedReports(doc, limit = 4) {
    if (!(await connect())) return [];
    const filter = { slug: { $ne: doc.slug }, 'overview.generatedAt': { $exists: true } };
    if (doc.theater) filter.theater = doc.theater;
    return Report.find(filter).sort({ publishedAt: -1 }).limit(limit).lean().catch(() => []);
}

export async function theaterReports(theater, limit = 12) {
    if (!isTheater(theater) || !(await connect())) return [];
    return Report.find({ theater, 'overview.generatedAt': { $exists: true } }).sort({ publishedAt: -1 }).limit(limit).lean().catch(() => []);
}

export async function latestReports(limit = 6) {
    if (!(await connect())) return [];
    return Report.find({ 'overview.generatedAt': { $exists: true } }).sort({ publishedAt: -1 }).limit(limit).lean().catch(() => []);
}

export async function indexableReports(limit = 2000) {
    if (!(await connect())) return [];
    return Report.find({ 'overview.generatedAt': { $exists: true } }).sort({ publishedAt: -1 }).limit(limit).select('slug publishedAt overview.generatedAt').lean().catch(() => []);
}

const CONTENT_FAILURES = new Set(['not_object', 'missing_field', 'key_points_count', 'too_long', 'too_short', 'forbidden_content', 'not_english', 'unsupported_number', 'copied_text']);
const RETRY_BASE_MS = 2 * 60 * 1000;
const RETRY_MAX_MS = 6 * 60 * 60 * 1000;
const GATE_KEY = Symbol.for('vero.overview.gate');

function gateState() {
    if (!globalThis[GATE_KEY]) globalThis[GATE_KEY] = { until: 0, warned: false };
    return globalThis[GATE_KEY];
}

function cooldownFor(failures) {
    return Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.max(0, failures - 1));
}

async function produce(slug) {
    const config = overviewConfig();
    const gate = gateState();
    if (!config) {
        if (!gate.warned) {
            gate.warned = true;
            console.error('[overview] disabled: LLM_BASE_URL (https), LLM_API_KEY and LLM_MODEL must all be set');
        }
        return;
    }
    if (Date.now() < gate.until) return;
    if (!(await connect())) return;
    const doc = await Report.findOne({ slug }).lean();
    if (!doc || (doc.overview && doc.overview.generatedAt)) return;
    const failures = doc.overviewFailures || 0;
    if (doc.lastTriedAt && Date.now() - new Date(doc.lastTriedAt).getTime() < cooldownFor(failures)) return;
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    const used = await Report.countDocuments({ 'overview.generatedAt': { $gte: start } });
    if (used >= config.dailyLimit) return;
    await Report.updateOne({ slug }, { $set: { lastTriedAt: new Date() } });
    const english = await englishFields(doc);
    if (!english) {
        await Report.updateOne({ slug }, { $set: { lastFailure: 'translation_unavailable' } });
        console.error('[overview] translation unavailable', slug);
        return;
    }
    if (english.title !== doc.title || english.description !== (doc.description || '')) {
        await Report.updateOne({ slug }, { $set: { title: english.title.slice(0, 300), description: english.description.slice(0, 400) } });
    }
    if (!validCover(doc.image)) {
        const og = await Promise.race([getEngine().og(doc.url), new Promise(r => setTimeout(() => r(null), 6000))]).catch(() => null);
        if (og && validCover(og)) await Report.updateOne({ slug }, { $set: { image: String(og).slice(0, 1000) } });
    }
    const theater = doc.theater && isTheater(doc.theater) ? THEATERS[doc.theater] : null;
    const related = doc.theater
        ? await Report.find({ theater: doc.theater, slug: { $ne: slug } }).sort({ publishedAt: -1 }).limit(4).select('title source').lean()
        : [];
    const material = buildMaterial({ report: { ...doc, title: english.title, description: english.description }, theater, related });
    const result = await generateOverview(material, config);
    if (result.ok) {
        await Report.updateOne({ slug }, { $set: { overview: { ...result.overview, model: result.model, generatedAt: new Date() }, lastFailure: '' } });
        console.log('[overview] ready', slug);
        return;
    }
    console.error('[overview] failed', slug, result.reason);
    if (CONTENT_FAILURES.has(result.reason)) {
        await Report.updateOne({ slug }, { $inc: { overviewFailures: 1 }, $set: { lastFailure: result.reason } });
    } else {
        await Report.updateOne({ slug }, { $set: { lastFailure: String(result.reason).slice(0, 60) } });
        const floor = result.reason === 'provider_429' ? 15000 : 3 * 60 * 1000;
        gate.until = Date.now() + Math.min(RETRY_MAX_MS, Math.max(floor, (Number(result.retryAfter) || 0) * 1000));
    }
}

async function drain() {
    const state = queueState();
    if (state.running) return;
    state.running = true;
    try {
        while (state.pending.length) {
            const slug = state.pending.shift();
            try {
                const began = Date.now();
                await produce(slug);
                if (Date.now() - began > 1500) await new Promise(resolve => setTimeout(resolve, PACE_MS));
            } catch (e) {
                console.error('[overview] error', slug, String(e && e.message ? e.message : e).slice(0, 120));
                continue;
            } finally {
                state.queued.delete(slug);
            }
        }
    } finally {
        state.running = false;
    }
}

export function queueOverview(slug) {
    if (!isReportSlug(slug) || !overviewConfig()) return;
    const state = queueState();
    if (state.queued.has(slug) || state.pending.length >= 60) return;
    state.queued.add(slug);
    state.pending.push(slug);
    drain();
}

export async function overviewMap(slugs) {
    const list = (slugs || []).filter(isReportSlug).slice(0, 60);
    if (!list.length || !(await connect())) return new Map();
    const docs = await Report.find({ slug: { $in: list }, 'overview.generatedAt': { $exists: true } })
        .select('slug overview.title overview.summary')
        .lean()
        .catch(() => []);
    return new Map(docs.map(d => [d.slug, { title: d.overview.title, summary: d.overview.summary }]));
}

export async function ingest(items, { theater, warm = 0 } = {}) {
    const list = (Array.isArray(items) ? items : []).filter(it => it && typeof it.title === 'string' && typeof it.url === 'string');
    const slugs = list.map(slugFor);
    await rememberItems(list, { theater });
    const map = await overviewMap(slugs);
    let queued = 0;
    for (let i = 0; i < list.length && queued < warm; i++) {
        if (list[i].web || !matchSource(list[i].url)) continue;
        if (!map.has(slugs[i])) {
            queueOverview(slugs[i]);
            queued++;
        }
    }
    return map;
}
