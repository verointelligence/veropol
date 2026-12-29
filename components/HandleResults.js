import Link from 'next/link';
import Avatar from '@/components/Avatar';
import { findByHandle } from '@/lib/find';

export default async function HandleResults({ query }) {
    const { term, people, articles } = await findByHandle(query);
    return (
        <main className="admin-page">
            <h1>Search</h1>
            <form className="admin-bar" action="/explore">
                <input type="search" name="q" defaultValue={'@' + term} maxLength={41} aria-label="Search people and articles" />
                <button className="btn-mini" type="submit">Search</button>
            </form>
            {!people.length && !articles.length ? <p>No matches. Type at least two characters.</p> : null}
            {people.map(p => (
                <Link className="admin-row" key={p.username} href={'/u/' + p.username}>
                    <Avatar username={p.username} name={p.displayName} version={p.avatarVersion} />
                    <span className="admin-who"><b>{p.displayName}</b><small>@{p.username}</small></span>
                </Link>
            ))}
            {articles.length ? <h2>Articles</h2> : null}
            {articles.map(a => (
                <Link className="admin-row" key={a.slug} href={'/articles/' + a.slug}>
                    <span className="admin-who"><b>{a.title}</b><small>{a.summary}</small></span>
                </Link>
            ))}
        </main>
    );
}
