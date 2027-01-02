import Link from 'next/link';
import { timeAgo } from '@/lib/format';
import { reportSlug } from '@/lib/slug';

export default function LiveCard({ title, image, credit, stories, total, search, reports, overviews, linkable, breaking }) {
    const list = stories.filter(Boolean).slice(0, 4);
    if (!list.length) return null;
    return (
        <article className={'lc' + (image ? '' : ' bare')}>
            {image ? <figure><img src={image} alt="" loading="lazy" decoding="async" /><figcaption>{credit}</figcaption></figure> : null}
            <div className="lc-body">
                <header>
                    <h3>{title} <small>{timeAgo(list[0].publishedAt)}</small></h3>
                    {breaking ? <span className="live-tag breaking">Breaking</span> : null}
                </header>
                <p className="lc-meta">{total ? <span><b>{total}</b> reports</span> : null}<span>Latest from <b>{list[0].source}</b></span></p>
                <ul>
                    {list.map(s => {
                        const o = overviews.get(reportSlug(s.title, s.url));
                        const inner = <><span dir="auto">{o ? o.title : s.title}</span><small>{s.source} · {timeAgo(s.publishedAt)}</small></>;
                        return <li key={s.url}>{linkable ? <Link href={'/report/' + reportSlug(s.title, s.url)} prefetch={false}>{inner}</Link> : <a href={s.url} target="_blank" rel="noopener noreferrer">{inner}</a>}</li>;
                    })}
                </ul>
                <footer>
                    <Link className="btn-mini" href={'/explore?q=' + encodeURIComponent(search)} prefetch={false}>Search in Explore</Link>
                    <Link className="btn-primary" href={reports} prefetch={false}>All reports</Link>
                </footer>
            </div>
        </article>
    );
}
