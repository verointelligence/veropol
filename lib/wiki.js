const cache = new Map();
const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
const plain = v => String(v || '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').toLowerCase().trim();
const codes = new Map();
for (let a = 65; a < 91; a++) {
    for (let b = 65; b < 91; b++) {
        const code = String.fromCharCode(a, b);
        const name = /^(AA|Q.|X.|ZZ|EU|EZ|UN)$/.test(code) ? '' : names.of(code);
        if (name && !codes.has(plain(name))) codes.set(plain(name.replace(/ \(.*\)/, '').replace(/&/g, 'and')), code.toLowerCase());
    }
}
Object.entries({ turkey: 'tr', 'czech republic': 'cz', myanmar: 'mm', 'ivory coast': 'ci', 'republic of the congo': 'cg', 'democratic republic of the congo': 'cd', 'east timor': 'tl', 'the gambia': 'gm', 'the bahamas': 'bs', 'cape verde': 'cv', 'state of palestine': 'ps', palestine: 'ps', 'bosnia and herzegovina': 'ba' }).forEach(([k, v]) => codes.set(k, v));

const KINDS = [
    ['Conflict', /\b(war|conflict|crisis|invasion|genocide|uprising|offensive|insurgency)\b/i],
    ['Leader', /\b(president|prime minister|chancellor|king|queen|emir|supreme leader|minister|head of state|politician|statesman)\b/i],
    ['Organization', /\b(organi[sz]ation|alliance|party|agency|movement|union|council|militia|group)\b/i],
    ['Place', /\b(country|city|region|territory|strait|sea|province|peninsula|capital|strip|island)\b/i],
    ['Person', /\b(born|journalist|activist|general|commander|diplomat|businessman|economist|writer)\b/i]
];

export async function lookup(query) {
    const q = String(query || '').replace(/[\u0000-\u001f\u007f#<>[\]{}|]/g, '').trim().slice(0, 60);
    if (q.length < 2 || q.startsWith('@')) return [];
    const key = q.toLowerCase();
    const hit = cache.get(key);
    if (hit && hit.exp > Date.now()) return hit.items;
    const params = new URLSearchParams({ action: 'query', format: 'json', generator: 'prefixsearch', gpssearch: q, gpslimit: '7', redirects: '1', prop: 'description|extracts|pageimages', exintro: '1', explaintext: '1', exsentences: '2', exlimit: '7', piprop: 'thumbnail', pithumbsize: '96' });
    try {
        const response = await fetch('https://en.wikipedia.org/w/api.php?' + params, { headers: { 'User-Agent': 'VEROBot/1.0 (https://veropol.onrender.com; veropol@proton.me)' }, signal: AbortSignal.timeout(1500) });
        if (!response.ok) return [];
        const data = await response.json();
        const items = Object.values((data.query && data.query.pages) || {}).sort((a, b) => a.index - b.index).map(p => {
            const code = codes.get(plain(p.title)) || '';
            const about = p.description || '';
            const kind = code ? 'Country' : (KINDS.find(k => k[1].test(about)) || ['Topic'])[0];
            return { title: p.title, about, more: String(p.extract || '').slice(0, 220), kind, image: code ? 'https://flagcdn.com/' + code + '.svg' : (p.thumbnail && p.thumbnail.source) || '' };
        });
        if (cache.size > 500) cache.clear();
        cache.set(key, { items, exp: Date.now() + 30 * 60 * 1000 });
        return items;
    } catch {
        return [];
    }
}

export async function canonical(query) {
    if (!query || query.split(/\s+/).length > 2) return query;
    const [top] = await lookup(query);
    return top && plain(top.title).includes(plain(query)) ? top.title : query;
}
