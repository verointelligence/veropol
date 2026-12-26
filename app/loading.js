export default function Loading() {
    return (
        <main className="sk" role="status" aria-label="Loading">
            <div className="sk-title" />
            <div className="sk-grid">
                {[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="sk-card" />)}
            </div>
        </main>
    );
}
