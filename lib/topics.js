import { getEngine } from '@/lib/news/engine';

const STATE = Symbol.for('vero.topics');
const TTL = 4 * 60 * 1000;

const SECTIONS = [
    {
        key: 'topics',
        title: 'Global Topics',
        icon: 'ph-compass-rose',
        sub: 'The biggest themes across every region, updated live.',
        cards: [
            { id: 'diplomacy', title: 'Diplomacy', icon: 'ph-handshake', desc: 'Summits, talks, treaties and the quiet deals that shift the balance of power.' },
            { id: 'economy', title: 'Economy', icon: 'ph-chart-line-up', desc: 'Trade, sanctions, markets and the money behind world events.' },
            { id: 'energy', title: 'Energy', icon: 'ph-gas-pump', desc: 'Oil, gas, power grids and the resources states compete for.' },
            { id: 'security', title: 'Security', icon: 'ph-shield-warning', desc: 'Terrorism, intelligence and the threats that cross borders.' },
            { id: 'humanitarian', title: 'Humanitarian', icon: 'ph-first-aid-kit', desc: 'Aid, displacement, disasters and civilians caught in crises.' },
            { id: 'cyber', title: 'Cyber & Tech', icon: 'ph-cpu', desc: 'Cyberattacks, surveillance and the technology race between states.' }
        ]
    },
    {
        key: 'regions',
        title: 'Regional Desks',
        icon: 'ph-globe-hemisphere-west',
        sub: 'Follow one part of the world from end to end.',
        cards: [
            { id: 'middleeast', title: 'Middle East', icon: 'ph-mosque', desc: 'The Gulf, the Levant and the wider region.' },
            { id: 'europe', title: 'Europe', icon: 'ph-castle-turret', desc: 'The EU, NATO, the Balkans and the eastern flank.' },
            { id: 'asia', title: 'Asia-Pacific', icon: 'ph-buildings', desc: 'China, India, the Koreas, Southeast Asia and the Pacific.' },
            { id: 'africa', title: 'Africa', icon: 'ph-compass', desc: 'The Sahel, the Horn, the Great Lakes and the continent beyond.' },
            { id: 'americas', title: 'Americas', icon: 'ph-flag', desc: 'Washington, Latin America and the Caribbean.' }
        ]
    }
];

function pause(ms) {
    return new Promise(resolve => setTimeout(() => resolve(null), ms));
}

async function probe(engine, id) {
    const result = await Promise.race([
        engine.search({ q: '', category: id, range: '7d', page: 1, size: 6, uiLang: 'en', detect: false, client: null }),
        pause(5000)
    ]).catch(() => null);
    const list = result && Array.isArray(result.articles) ? result.articles : [];
    const lead = list.find(item => item.image) || list[0] || null;
    if (!lead) return null;
    const image = lead.image || await Promise.race([engine.og(lead.url), pause(2500)]).catch(() => null);
    return { lead, image, stories: [lead, ...list.filter(item => item !== lead)].slice(0, 4), total: Number(result.total) || 0 };
}

export async function loadTopics() {
    const cache = globalThis[STATE];
    if (cache && Date.now() - cache.at < TTL) return cache.value;
    let value = [];
    try {
        const engine = getEngine();
        value = await Promise.all(SECTIONS.map(async section => {
            const found = await Promise.all(section.cards.map(card => probe(engine, card.id)));
            const cards = section.cards
                .map((card, i) => (found[i] ? { ...card, lead: found[i].lead, image: found[i].image, stories: found[i].stories, total: found[i].total, query: card.id } : null))
                .filter(Boolean);
            return { key: section.key, title: section.title, icon: section.icon, sub: section.sub, cards };
        }));
        value = value.filter(section => section.cards.length);
    } catch {
        value = [];
    }
    globalThis[STATE] = { at: Date.now(), value };
    return value;
}
