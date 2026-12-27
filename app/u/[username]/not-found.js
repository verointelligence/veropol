import Link from 'next/link';
import NotFoundPath from '@/components/NotFoundPath';

export const metadata = {
    title: 'No person found',
    robots: { index: false, follow: false }
};

export default function ProfileNotFound() {
    return (
        <main className="nf-page">
            <div className="nf-card">
                <svg className="nf-radar" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <circle cx="12" cy="12" r="6" />
                    <circle cx="12" cy="12" r="2" />
                    <path className="radar-sweep" d="M12 12V2" />
                </svg>
                <h1>Off the radar</h1>
                <p>Nobody on VERO uses this username. It may be mistyped, or the person changed it. Check the spelling or browse what authors are publishing.</p>
                <NotFoundPath />
                <div className="nf-actions">
                    <Link href="/articles" className="btn-primary"><i className="ph ph-newspaper" /> <span>Browse articles</span></Link>
                    <Link href="/" className="btn-ghost"><i className="ph ph-house" /> <span>Back to home</span></Link>
                </div>
            </div>
        </main>
    );
}
