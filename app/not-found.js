import Link from 'next/link';
import SeekMark from '@/components/SeekMark';
import NotFoundPath from '@/components/NotFoundPath';

export const metadata = {
    title: 'Page not found',
    robots: { index: false, follow: false }
};

export default function NotFound() {
    return (
        <main className="nf-page">
            <div className="nf-card">
                <p className="nf-404" aria-label="404"><span aria-hidden="true">4</span><SeekMark /><span aria-hidden="true">4</span></p>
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
