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
                <div className="nf-code">
                    <span>4</span>
                    <img src="/assets/logo-192.webp" alt="" />
                    <span>4</span>
                </div>
                <h1>No person found</h1>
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
