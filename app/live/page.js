import AutoRefresh from '@/components/AutoRefresh';
import LiveCard from '@/components/LiveCard';
import { proxied, validCover } from '@/lib/format';
import { loadTopics } from '@/lib/topics';
import { THEATERS, THEATER_SECTIONS } from '@/content/theaters';
import { dbReady } from '@/lib/db';
import { theatersWithCovers } from '@/lib/news/engine';
import { ingest } from '@/lib/reports';

export const dynamic = 'force-dynamic';

export const metadata = {
    title: 'Live Theaters',
    description: 'Active conflicts and strategic flashpoints tracked live from vetted newsrooms, each with a VERO overview and a map link.',
    alternates: { canonical: '/live' },
    openGraph: { title: 'Live Theaters | VERO', description: 'Active conflicts and strategic flashpoints tracked live from vetted newsrooms.', url: '/live', type: 'website' }
};

async function loadData() {
    try {
        return await theatersWithCovers();
    } catch {
        return { theaters: {}, developing: [], updatedAt: null };
    }
}

export default async function LivePage() {
    const [data, topics] = await Promise.all([loadData(), loadTopics()]);
    const linkable = await dbReady();
    const overviews = new Map();
    if (linkable) await Promise.all(Object.keys(data.theaters).map(async id => {
        const t = data.theaters[id];
        if (!t || !t.lead) return;
        const map = await ingest([t.lead, ...(t.more || [])], { theater: id, warm: 1 }).catch(() => new Map());
        map.forEach((v, k) => overviews.set(k, v));
    }));
    const devMap = linkable ? await ingest((data.developing || []).flatMap(d => [d.lead, ...(d.more || [])]).filter(Boolean), { warm: 0 }).catch(() => new Map()) : new Map();
    devMap.forEach((v, k) => overviews.set(k, v));
    const topicLeads = topics.flatMap(section => section.cards.flatMap(card => card.stories || [card.lead])).filter(Boolean);
    const topicMap = linkable && topicLeads.length ? await ingest(topicLeads, { warm: 0 }).catch(() => new Map()) : new Map();
    topicMap.forEach((value, key) => overviews.set(key, value));
    const short = { ukraine: 'Ukraine', mideast: 'Middle East', yemen: 'Yemen', syria: 'Syria', lebanon: 'Lebanon', sudan: 'Sudan', brics: 'BRICS', korea: 'North Korea' };
    const shared = { overviews, linkable };
    const seen = new Set();
    const developing = (data.developing || []).filter(c => c.lead && !seen.has(c.lead.url) && seen.add(c.lead.url));
    const head = (icon, title) => <div className="live-section-head"><h2><i className={'ph ' + icon} /> {title}</h2></div>;

    return (
        <div className="page-live">
            <AutoRefresh seconds={300} />
            <main className="container live-main">
                <header className="page-head">
                    <h1>Live</h1>
                    <p className="live-status"><span className="dot" /><span>Updated every 5 minutes.</span></p>
                </header>
                {developing.length ? (
                    <section className="live-section lc-list" id="developing">
                        {head('ph-trend-up', 'Developing')}
                        {developing.map(c => <LiveCard key={c.id} {...shared} title={c.title} image={c.cover && c.cover.url} credit={c.cover && c.cover.label} stories={[c.lead, ...(c.more || [])]} search={c.title} reports={'/explore?q=' + encodeURIComponent(c.title) + '&range=24h'} breaking={c.tag === 'breaking'} />)}
                    </section>
                ) : null}
                {THEATER_SECTIONS.map(section => {
                    const ids = section.ids.filter(id => id !== 'sahel' && data.theaters[id] && data.theaters[id].lead);
                    return ids.length ? (
                        <section className="live-section lc-list" key={section.key} id={section.key}>
                            {head(section.icon, section.title)}
                            {ids.map(id => {
                                const d = data.theaters[id];
                                return <LiveCard key={id} {...shared} title={THEATERS[id].title} image={d.cover && d.cover.url} credit={d.cover && d.cover.label} stories={[d.lead, ...(d.more || [])]} search={short[id] || THEATERS[id].title} reports={'/live/' + id} breaking={d.tag === 'breaking'} />;
                            })}
                        </section>
                    ) : null;
                })}
                {topics.map(section => (
                    <section className="live-section lc-list" key={section.key} id={section.key}>
                        {head(section.icon, section.title)}
                        {section.cards.filter(c => c.id !== 'cyber').map(c => <LiveCard key={c.id} {...shared} title={c.title} image={validCover(c.image) ? proxied(c.image, 960) : null} credit={c.lead.source} stories={c.stories || [c.lead]} total={c.total} search={c.title} reports={'/explore?cat=' + c.id + '&range=7d'} />)}
                    </section>
                ))}
            </main>
        </div>
    );
}
