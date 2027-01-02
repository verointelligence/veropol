import Pagination from '@/components/Pagination';
import ReportCard from '@/components/ReportCard';
import connect from '@/lib/db';
import Report from '@/models/Report';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Reports', description: 'Every VERO overview, newest first.', alternates: { canonical: '/reports' } };

export default async function ReportsPage({ searchParams }) {
    const page = Math.min(Math.max(parseInt((await searchParams).page, 10) || 1, 1), 500);
    const filter = { 'overview.generatedAt': { $exists: true } };
    const ok = await connect();
    const [docs, total] = ok ? await Promise.all([Report.find(filter).sort({ publishedAt: -1 }).skip((page - 1) * 12).limit(12).lean(), Report.countDocuments(filter)]) : [[], 0];
    return (
        <div className="page-explore">
            <main className="container explore-main">
                <header className="page-head"><h1>Reports</h1><p>Every VERO overview, newest first.</p></header>
                <div className="flex-grid news-grid">
                    {docs.map(d => <ReportCard key={d.slug} item={{ title: d.title, description: d.description, url: d.url, image: d.image, publishedAt: d.publishedAt, source: d.source, cat: d.category }} overview={{ title: d.overview.title, summary: d.overview.summary }} />)}
                </div>
                <Pagination page={page} totalPages={Math.max(1, Math.ceil(total / 12))} hrefFor={p => '/reports?page=' + p} />
            </main>
        </div>
    );
}
