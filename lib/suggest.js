import { getEngine } from '@/lib/news/engine';

const FALLBACK = ['UN Security Council', 'BRICS', 'Taiwan Strait'];

export async function trendingChips() {
    let list = [];
    try {
        list = await Promise.race([getEngine().suggest(''), new Promise(resolve => setTimeout(() => resolve([]), 1200))]);
    } catch {
        list = [];
    }
    const pool = [...new Set((list || []).map(item => String(item.text || '').slice(0, 40)).filter(Boolean))];
    if (pool.length < 3) return FALLBACK;
    const turn = Math.floor(Date.now() / 600000) * 3;
    return [0, 1, 2].map(i => pool[(turn + i) % pool.length]);
}
