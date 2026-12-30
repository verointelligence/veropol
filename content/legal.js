import { CONTACT_EMAIL, LEGAL_UPDATED } from '@/lib/site';

export const LEGAL = {
    methodology: {
        slug: 'methodology',
        title: 'Sources & Methodology',
        lead: 'How information reaches VERO, how outlets are chosen and what VERO never does.',
        updated: LEGAL_UPDATED,
        sections: [
            { id: 'where-the-news-comes-from', title: 'Where the news comes from', body: ['VERO reads the public RSS feeds of 18 established outlets, listed by name and region, and adds results from the GNews service.', 'When those hold little, Explore also searches Bing News and Google News. These results are labelled Web. They are not vetted by VERO.'] },
            { id: 'how-outlets-are-chosen', title: 'How outlets are chosen', body: ['We look for a public editorial process, a wide audience and a record of corrections, across Arab, European, United Nations and US media.', 'No outlet is neutral. Some are funded or owned by states or state-linked groups. Read the name and region on every report.'] },
            { id: 'where-ai-is-used', title: 'Where AI is used', body: ['Non-English headlines and snippets are machine translated. VERO overviews are written by an AI model from the headline, the snippet and limited background. No human editor reviews each one before it appears.', 'Automated checks reject overviews with unsupported numbers, quotation marks or long copied passages. Checks cannot catch every error. The original report is the authority.'] },
            { id: 'how-results-are-ordered', title: 'How results are ordered', body: ['Match with your search, relevance to world affairs and recency. There is no paid placement and no personal profile behind the ranking.'] },
            { id: 'search-suggestions', title: 'Search suggestions', body: ['What you type is sent through our server to Wikipedia to suggest names and topics. Short descriptions and photos come from Wikipedia. Flags load from flagcdn.com.'] },
            { id: 'articles-and-discussion', title: 'Articles and discussion', body: ['Articles, comments and edits belong to their authors and are published without prior review. An edit changes an article only when its author accepts it.'] },
            { id: 'about-our-code', title: 'About our code', body: ['VERO is proprietary software. We explain how it behaves, not how it is secured.'] },
            { id: 'corrections', title: 'Corrections', body: ['Tell us what is wrong through the Feedback page or veropol@proton.me. We remove or correct what does not hold up.'] }
        ]
    },
    privacy: {
        slug: 'privacy',
        title: 'Privacy Policy',
        lead: 'What VERO collects, why, and the control you keep.',
        updated: LEGAL_UPDATED,
        sections: [
            {
                id: 'scope',
                title: 'Scope',
                body: [
                    'This policy describes how VERO processes personal data when the site is visited, searched, or used through an account.'
                ]
            },
            {
                id: 'visitors',
                title: 'Visitors',
                body: [
                    'VERO uses Google Analytics to measure anonymous, aggregate usage such as pages viewed, device type and approximate region. Cookies may be set for this purpose. The hosting provider processes IP addresses in server logs as part of normal operation. Personal data is never sold.'
                ]
            },
            {
                id: 'search',
                title: 'Search',
                body: [
                    'Search terms are sent to the news provider to return relevant reports. Searches are not stored in the VERO database. Recent searches and the theme choice remain in the visitor\u2019s own browser and can be cleared at any time.'
                ]
            },
            {
                id: 'accounts',
                title: 'Accounts',
                body: [
                    'Accounts are available to persons aged 13 or older. VERO stores a username, an email address, a date of birth, and an optional display name, photo and short bio. The date of birth is used only to apply age requirements and is never displayed.',
                    'The username, display name, photo, bio, badges, articles and follower counts are public. The email address is never displayed.'
                ]
            },
            {
                id: 'sign-in',
                title: 'Sign-in',
                body: [
                    'VERO has no passwords. To sign in, VERO emails a one-time code to the address on the account. A code expires after ten minutes and works once. Email is delivered through the Gmail API, which processes the address for that purpose.'
                ]
            },
            {
                id: 'sessions-and-security',
                title: 'Sessions and security',
                body: [
                    'After sign-in, VERO sets a secure session cookie and creates a cryptographic key that stays in the browser on that device. Requests are signed with that key, so a copied cookie does not work on another device. Signing out ends the session. Traffic is encrypted and administrative access is restricted.'
                ]
            },
            {
                id: 'activity-and-notifications',
                title: 'Activity and notifications',
                body: [
                    'Articles, follows, follow requests and notifications are stored to operate the service. Articles are public. A private account hides its follower and following lists from people it has not accepted. Notifications are deleted after 90 days.'
                ]
            },
            {
                id: 'messages',
                title: 'Messages',
                body: [
                    'Messages sent to VERO by email are used only to reply and to improve the service.'
                ]
            },
            {
                id: 'providers',
                title: 'Providers',
                body: [
                    'VERO relies on a small number of providers: the hosting provider, Google Analytics, Google for email delivery, and news providers for reports. Each processes data under its own terms.'
                ]
            },
            {
                id: 'retention-and-rights',
                title: 'Retention and rights',
                body: [
                    'Access, correction or deletion of an account and its content can be requested by email to ' + CONTACT_EMAIL + '.'
                ]
            },
            {
                id: 'changes',
                title: 'Changes',
                body: [
                    'This policy may be updated. The date above shows the latest version.'
                ]
            }
        ]
    },
    terms: {
        slug: 'terms',
        title: 'Terms of Service',
        lead: 'The rules for using VERO.',
        updated: LEGAL_UPDATED,
        sections: [
            {
                id: 'service',
                title: 'Service',
                body: [
                    'VERO is an information service that organizes public reporting. It is not legal, financial, military or investment advice. Original reports remain the property of their publishers.'
                ]
            },
            {
                id: 'accounts',
                title: 'Accounts',
                body: [
                    'Users must be at least 13 years old and must provide accurate information. An account is tied to a verified email address at a supported provider. Impersonation, harassment, spam and unlawful content are prohibited. VERO may remove content or suspend accounts that breach these terms.'
                ]
            },
            {
                id: 'articles',
                title: 'Articles',
                body: [
                    'Articles may be published by adults with a verified email address. Authors keep the copyright of their work and grant VERO a non-exclusive licence to publish and display it. Articles are published without prior review and express the views of their authors, not of VERO. VERO may remove an article that breaches these terms.'
                ]
            },
            {
                id: 'edit-proposals',
                title: 'Edit proposals',
                body: [
                    'Members can propose edits to an article. A proposal appears as its own thread beside the original, with its own reactions and comments, and never changes the original article. Proposals follow the same rules as articles.'
                ]
            },
            {
                id: 'comments',
                title: 'Comments',
                body: [
                    'Comments must be respectful and relevant. VERO may delete comments that breach these terms.'
                ]
            },
            {
                id: 'ownership',
                title: 'Ownership',
                body: [
                    'The VERO name, logo, design and software are the property of VERO. All rights reserved. Content from third-party publishers belongs to those publishers.'
                ]
            },
            {
                id: 'links-and-availability',
                title: 'Links and availability',
                body: [
                    'VERO links to third-party sites and is not responsible for their content. The service is provided as is, without warranty, and may change or be interrupted without notice.'
                ]
            },
            {
                id: 'changes',
                title: 'Changes',
                body: [
                    'These terms may be updated. Continued use of the site constitutes acceptance of the current version.'
                ]
            }
        ]
    }
};

export const LEGAL_ORDER = ['methodology', 'privacy', 'terms'];
