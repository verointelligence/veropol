export function maskDate(value) {
    const digits = String(value || '').replace(/\D/g, '').slice(0, 8);
    if (digits.length > 4) return digits.slice(0, 2) + '/' + digits.slice(2, 4) + '/' + digits.slice(4);
    if (digits.length > 2) return digits.slice(0, 2) + '/' + digits.slice(2);
    return digits;
}

export function toIsoDate(display) {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(display || ''));
    if (!match) return null;
    const iso = match[3] + '-' + match[2] + '-' + match[1];
    const date = new Date(iso + 'T00:00:00Z');
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
    return iso;
}

export function yearsOld(iso, now = new Date()) {
    const born = new Date(iso + 'T00:00:00Z');
    let years = now.getUTCFullYear() - born.getUTCFullYear();
    const monthGap = now.getUTCMonth() - born.getUTCMonth();
    if (monthGap < 0 || (monthGap === 0 && now.getUTCDate() < born.getUTCDate())) years -= 1;
    return years;
}
