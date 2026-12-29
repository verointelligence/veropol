'use client';

export default function PageJump({ total }) {
    function go(event) {
        event.preventDefault();
        const page = Math.min(Math.max(parseInt(event.currentTarget.elements.page.value, 10) || 1, 1), total);
        const url = new URL(window.location.href);
        url.searchParams.set('page', String(page));
        window.location.assign(url.pathname + url.search);
    }

    return (
        <form className="page-jump" onSubmit={go}>
            <label htmlFor="pageJump">Go to</label>
            <input id="pageJump" name="page" type="number" inputMode="numeric" min="1" max={total} placeholder={'1-' + total} required />
        </form>
    );
}
