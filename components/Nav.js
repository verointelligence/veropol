'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { THEATERS, THEATER_SECTIONS } from '@/content/theaters';
import { apiFetch, hasSessionMarker } from '@/lib/client/api';

const LINKS = [
    { href: '/live', label: 'Live' },
    { href: '/explore', label: 'Explore' },
    { href: '/articles', label: 'Articles' }
];

function systemTheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function storedTheme() {
    try {
        return localStorage.getItem('vero_theme');
    } catch {
        return null;
    }
}

export default function Nav() {
    const pathname = usePathname();
    const [open, setOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [theme, setTheme] = useState(null);
    const [signedIn, setSignedIn] = useState(false);
    const [owner, setOwner] = useState(false);
    const [unread, setUnread] = useState(0);
    const flip = useRef(null);

    const applyTheme = useCallback((next, persist) => {
        document.documentElement.setAttribute('data-theme', next);
        if (persist) {
            try {
                localStorage.setItem('vero_theme', next);
            } catch {
                setTheme(next);
            }
        }
        setTheme(next);
    }, []);

    useEffect(() => {
        setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
        if (!window.matchMedia) return undefined;
        const mq = window.matchMedia('(prefers-color-scheme: light)');
        const follow = () => {
            const saved = storedTheme();
            if (saved !== 'light' && saved !== 'dark') applyTheme(systemTheme(), false);
        };
        mq.addEventListener('change', follow);
        return () => mq.removeEventListener('change', follow);
    }, [applyTheme]);

    useEffect(() => {
        let ticking = false;
        const onScroll = () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                setScrolled(window.scrollY > 40);
                ticking = false;
            });
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    useEffect(() => {
        setOpen(false);
    }, [pathname]);

    useEffect(() => {
        let cancelled = false;
        if (!hasSessionMarker()) {
            setSignedIn(false);
            setOwner(false);
            return undefined;
        }
        apiFetch('/api/me')
            .then(result => {
                const user = result.ok && result.data && result.data.ok ? result.data.user : null;
                if (cancelled) return;
                setSignedIn(Boolean(user));
                setOwner(Boolean(user && user.isAdmin && user.username === 'verointels'));
            })
            .catch(() => {
                if (!cancelled) setSignedIn(false);
            });
        return () => {
            cancelled = true;
        };
    }, [pathname]);

    useEffect(() => {
        if (!signedIn || pathname === '/notifications') {
            setUnread(0);
            return;
        }
        apiFetch('/api/social?view=count').then(r => setUnread(r.ok ? r.data.unread : 0)).catch(() => {});
    }, [signedIn, pathname]);

    useEffect(() => {
        const during = event => {
            const button = document.getElementById('themeToggle');
            if (!flip.current || !button || button.contains(event.target)) return;
            const box = button.getBoundingClientRect();
            if (event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom) button.click();
        };
        window.addEventListener('click', during, true);
        return () => window.removeEventListener('click', during, true);
    }, []);

    function toggleTheme(event) {
        if (flip.current) {
            flip.current();
            return;
        }
        const root = document.documentElement;
        const from = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
        const to = from === 'dark' ? 'light' : 'dark';
        if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            applyTheme(to, true);
            return;
        }
        const box = event.currentTarget.getBoundingClientRect();
        root.style.setProperty('--vx', box.left + box.width / 2 + 'px');
        root.style.setProperty('--vy', box.top + box.height / 2 + 'px');
        root.dataset.vt = to;
        let reversed = false;
        let moving = [];
        flip.current = () => {
            reversed = !reversed;
            moving.forEach(a => a.reverse());
        };
        const transition = document.startViewTransition(() => applyTheme(to, true));
        transition.ready.then(() => {
            moving = document.getAnimations().filter(a => String(a.effect && a.effect.pseudoElement).includes('view-transition'));
            moving.forEach(a => {
                a.effect.updateTiming({ fill: 'both' });
                a.onfinish = () => applyTheme(reversed ? from : to, true);
            });
            if (reversed) moving.forEach(a => a.reverse());
        }).catch(() => {});
        transition.finished.finally(() => {
            applyTheme(reversed ? from : to, true);
            flip.current = null;
            delete root.dataset.vt;
        });
    }

    const tabs = [
        { href: '/', label: 'Home', icon: 'ph-house' },
        { href: '/live', label: 'Live', icon: 'ph-broadcast' },
        { href: '/explore', label: 'Explore', icon: 'ph-compass' },
        { href: '/articles', label: 'Articles', icon: 'ph-newspaper' },
        { href: signedIn ? '/account' : '/login', label: signedIn ? 'Account' : 'Sign in', icon: 'ph-user-circle' }
    ];

    return (
        <>
        <nav className={'nav-container' + (scrolled ? ' scrolled' : '')} id="navbar">
            <Link href="/" className="brand" aria-label="VERO">
                <img src="/assets/logo-96.webp" srcSet="/assets/logo-96.webp 1x, /assets/logo-192.webp 2x" width="36" height="36" alt="VERO" className="brand-logo" data-vl="1" />
                <span>VERO</span>
            </Link>
            <div className={'nav-menu' + (open ? ' open' : '')} id="navMenu">
                <div className="nav-center" id="navLinks">
                    <Link href="/" className={'nav-link nav-home' + (pathname === '/' ? ' active' : '')} aria-label="Home" aria-current={pathname === '/' ? 'page' : undefined} onClick={() => setOpen(false)}>
                        <svg className="nav-home-icon" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" focusable="false"><path d="M11.2 3.3a1.3 1.3 0 0 1 1.6 0l7.7 6.2c.3.25.5.6.5 1V19a2 2 0 0 1-2 2h-3.5v-5.5a1.2 1.2 0 0 0-1.2-1.2h-2.6a1.2 1.2 0 0 0-1.2 1.2V21H5.5a2 2 0 0 1-2-2v-8.5c0-.4.2-.75.5-1z" /></svg>
                        <span className="nav-home-label">Home</span>
                    </Link>
                    {LINKS.map(link => {
                        const active = pathname === link.href || pathname.startsWith(link.href + '/');
                        return (
                            <Link key={link.href} href={link.href} className={'nav-link' + (active ? ' active' : '')} aria-current={active ? 'page' : undefined} onClick={() => setOpen(false)}>
                                <span>{link.label}</span>
                            </Link>
                        );
                    })}
                </div>
                <div className="nav-tools" id="navTools">
                    <Link href={signedIn ? '/account' : '/login'} className={'icon-btn' + (signedIn ? ' signed' : '')} id="accountBtn" aria-label={signedIn ? 'Account' : 'Sign in'} onClick={() => setOpen(false)}>
                        <svg className="user-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="8.2" r="3.7" />
                            <path d="M5 20c.9-4 3.6-6.2 7-6.2s6.1 2.2 7 6.2" />
                        </svg>
                    </Link>
                    {signedIn ? (
                        <Link href="/notifications" className="icon-btn notif-btn" aria-label={unread ? unread + ' new notifications' : 'Notifications'}>
                            <i className="ph ph-bell" />
                            {unread ? <span className="notif-badge">{unread > 9 ? '9+' : unread}</span> : null}
                        </Link>
                    ) : null}
                    <button id="themeToggle" className="theme-toggle-btn" type="button" aria-label="Toggle theme" onClick={toggleTheme}>
                        <i className={theme === 'dark' ? 'ph ph-sun' : 'ph ph-moon'} id="themeIcon" />
                    </button>
                </div>
            </div>
            <button className="nav-toggle" id="navBurger" type="button" aria-expanded={open} aria-controls="navMenu" aria-label="Menu" onClick={() => setOpen(value => !value)}>
                <i className="ph ph-list" />
            </button>
        </nav>
        <nav className="tabbar" aria-label="Primary">
            {tabs.map(tab => {
                const active = tab.href === '/' ? pathname === '/' : pathname === tab.href || pathname.startsWith(tab.href + '/');
                return (
                    <Link key={tab.label} href={tab.href} className={active ? 'on' : ''} aria-current={active ? 'page' : undefined} prefetch={false}>
                        <i className={(active ? 'ph-fill ' : 'ph ') + tab.icon} aria-hidden="true" />
                        <span>{tab.label}</span>
                    </Link>
                );
            })}
            <div className="side-extra">
                <Link href="/articles/new" className="btn-primary" prefetch={false}><i className="ph ph-pen-nib" /> <span>Write</span></Link>
                <p>Theaters</p>
                {THEATER_SECTIONS[0].ids.map(id => (
                    <Link key={id} href={'/live/' + id} className={pathname === '/live/' + id ? 'on' : ''} prefetch={false}><b className={'squircle sq-' + id}></b> <span>{THEATERS[id].title}</span></Link>
                ))}
                <div className="side-foot">
                    {owner ? <Link href="/admin" prefetch={false}><i className="ph ph-shield-check" /> <span>Admin</span></Link> : null}
                    <Link href="/feedback" prefetch={false}><i className="ph ph-chat-circle-text" /> <span>Feedback</span></Link>
                    <Link href="/methodology" prefetch={false}><i className="ph ph-book-open-text" /> <span>Methodology</span></Link>
                </div>
            </div>
        </nav>
        </>
    );
}
