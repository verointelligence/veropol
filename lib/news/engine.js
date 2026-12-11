import createSearch from './search.cjs';
import translator from './translator.cjs';
import { matchSource } from './sources.cjs';
import coverFinder from './cover.cjs';
import { englishify } from '@/lib/translate';

const KEY = Symbol.for('vero.news.engine');

function isItem(item) {
    return Boolean(item) && typeof item.title === 'string' && typeof item.url === 'string';
}

async function normalizeTheaters(data) {
    if (!data || typeof data !== 'object' || !data.theaters) return data;
    const refs = [];
    for (const t of Object.values(data.theaters)) {
        if (!t) continue;
        if (isItem(t.lead)) refs.push(t.lead);
        if (Array.isArray(t.more)) t.more.forEach(m => { if (isItem(m)) refs.push(m); });
    }
    const developing = Array.isArray(data.developing) ? data.developing : [];
    const probes = developing.map(card => (card && typeof card.title === 'string' ? { title: card.title, description: '' } : null));
    for (const card of developing) {
        if (card && isItem(card.lead)) refs.push(card.lead);
    }
    const done = await englishify(refs.concat(probes.filter(Boolean)));
    const pick = item => (done.has(item) ? done.get(item) : item);

    const theaters = {};
    for (const [id, t] of Object.entries(data.theaters)) {
        if (!t) {
            theaters[id] = t;
            continue;
        }
        const more = Array.isArray(t.more) ? t.more.map(pick).filter(Boolean) : t.more;
        let lead = t.lead ? pick(t.lead) : t.lead;
        let rest = more;
        if (!lead && Array.isArray(more) && more.length) {
            lead = more[0];
            rest = more.slice(1);
        }
        theaters[id] = { ...t, lead: lead || null, more: rest };
    }

    const cards = developing
        .map((card, index) => {
            if (!card) return card;
            const lead = card.lead ? pick(card.lead) : card.lead;
            if (card.lead && !lead) return null;
            const named = probes[index] ? pick(probes[index]) : null;
            const title = named ? named.title : lead && lead.title ? lead.title : card.title;
            return { ...card, lead, title };
        })
        .filter(Boolean);

    return { ...data, theaters, developing: cards };
}

async function normalizeSearch(result) {
    if (!result || typeof result !== 'object' || !Array.isArray(result.articles)) return result;
    const done = await englishify(result.articles.filter(isItem));
    const articles = result.articles.map(a => (isItem(a) ? done.get(a) : a)).filter(Boolean);
    return { ...result, articles };
}

function guard(fn, normalize, target) {
    return async (...args) => {
        const data = await fn.apply(target, args);
        try {
            return await normalize(data);
        } catch {
            return data;
        }
    };
}

function wrap(engine) {
    return new Proxy(engine, {
        get(target, prop) {
            const value = Reflect.get(target, prop, target);
            if (typeof value !== 'function') return value;
            if (prop === 'theaters') return guard(value, normalizeTheaters, target);
            if (prop === 'search') return guard(value, normalizeSearch, target);
            return value.bind(target);
        }
    });
}

function build() {
    const search = createSearch({ translator, matchSource });
    search.warm();
    return wrap(search);
}

export function getEngine() {
    if (!globalThis[KEY]) globalThis[KEY] = build();
    return globalThis[KEY];
}

export async function theatersWithCovers() {
    const engine = getEngine();
    const data = await engine.theaters();
    const theaters = { ...data.theaters };
    await Promise.all(Object.keys(theaters).map(async id => {
        const t = theaters[id];
        if (!t || !t.lead) return;
        const og = await Promise.race([engine.og(t.lead.url), new Promise(r => setTimeout(() => r(null), 2500))]).catch(() => null);
        if (og) {
            theaters[id] = { ...t, cover: { url: '/img?u=' + encodeURIComponent(og) + '&w=960', page: t.lead.url, label: t.lead.source || '' } };
            return;
        }
        if (t.tag !== 'breaking') return;
        const found = await Promise.race([coverFinder.resolve(id, t.lead.title), new Promise(r => setTimeout(() => r(null), 1500))]).catch(() => null);
        if (found) theaters[id] = { ...t, cover: { url: found.url, page: found.page, label: [found.credit, found.license, 'Wikimedia Commons'].filter(Boolean).join(' \u00b7 ') } };
    }));
    const developing = await Promise.all((data.developing || []).map(async card => {
        const og = await Promise.race([engine.og(card.lead.url), new Promise(r => setTimeout(() => r(null), 2500))]).catch(() => null);
        return og ? { ...card, cover: { url: '/img?u=' + encodeURIComponent(og) + '&w=960', page: card.lead.url, label: card.lead.source || '' } } : card;
    }));
    return { theaters, developing, updatedAt: data.updatedAt };
}

export function theaterOf(title, description) {
    return createSearch.theaterOf(title, description);
}

export { matchSource };
