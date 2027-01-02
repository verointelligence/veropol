import OwnerOnly from '@/components/OwnerOnly';

export const metadata = {
    robots: { index: false, follow: false },
    title: 'Visual Identity',
    description: 'The mark, colours, type and voice of VERO.',
    alternates: { canonical: '/identity' }
};

const COLORS = [['Signal', '#FF8F45', 'Bright. Dots and highlights.'], ['Ember', '#A63603', 'Deep. Buttons and action.'], ['Ink', '#101113', 'Night desk.'], ['Paper', '#F1F1EF', 'Morning edition.']];

export default function Page() {
    return (
        <OwnerOnly>
        <main className="doc-page">
            <header className="doc-head">
                <p className="doc-eyebrow">Visual Identity</p>
                <h1>A signal, found.</h1>
                <p className="doc-lead">An open ring is the world still being read. The dot is the fact we lock onto.</p>
            </header>
            <h2>The mark</h2>
            <div className="id-grid">
                <a className="id-card" href="/assets/icon-512.png" download><img src="/assets/icon-512.png" alt="VERO mark on dark" /><b>Dark</b></a>
                <a className="id-card" href="/assets/logo-light-192.webp" download><img src="/assets/logo-light-192.webp" alt="VERO mark on light" /><b>Light</b></a>
            </div>
            <h2>Colour</h2>
            <div className="id-grid">
                {COLORS.map(([name, hex, use]) => <div className="id-card" key={hex}><span className="id-chip" style={{ background: hex }} /><b>{name}</b><span>{hex}</span><small>{use}</small></div>)}
            </div>
            <h2>Type</h2>
            <div className="id-grid">
                <div className="id-card"><b style={{ fontFamily: 'Unbounded', fontSize: '2rem' }}>Unbounded</b><small>Headlines. Few words, full weight.</small></div>
                <div className="id-card"><b style={{ fontFamily: 'Manrope', fontSize: '2rem' }}>Manrope</b><small>Everything you read.</small></div>
            </div>
            <h2>Voice</h2>
            <div className="id-grid">
                <div className="id-card"><b>Say it once.</b><small>Short sentences. Named sources.</small></div>
                <div className="id-card"><b>No noise.</b><small>No clickbait, no alarm words.</small></div>
                <div className="id-card"><b>Handle with care.</b><small>War and loss are never decoration.</small></div>
            </div>
            <h2>Banner</h2>
            <div className="id-card"><img src="/assets/BANNER.png" alt="VERO banner" /></div>
        </main>
        </OwnerOnly>
    );
}
