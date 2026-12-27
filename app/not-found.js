import Link from 'next/link';
import NotFoundPath from '@/components/NotFoundPath';

export const metadata = {
    title: 'Page not found',
    robots: { index: false, follow: false }
};

export default function NotFound() {
    return (
        <main className="nf-page">
            <div className="nf-card">
                <svg className="nf-radar" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <circle cx="12" cy="12" r="6" />
                    <path className="radar-sweep" d="M12 12V2" />
                    <circle className="radar-blip" cx="16" cy="15" r="1" fill="currentColor" />
                </svg>
                <p className="nf-big">404</p>
                <h1>Signal lost</h1>
                <p>The address may be mistyped, or the page may have been moved or removed. Use one of the links below to continue.</p>
                <NotFoundPath />
                <div className="nf-actions">
                    <Link href="/" className="btn-primary"><i className="ph ph-house" /> <span>Back to home</span></Link>
                    <Link href="/articles" className="btn-ghost"><i className="ph ph-newspaper" /> <span>Browse articles</span></Link>
                </div>
            </div>
        </main>
    );
}
