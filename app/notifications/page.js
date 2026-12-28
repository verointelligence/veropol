import Inbox from '@/components/Inbox';

export const metadata = {
    title: 'Notifications',
    robots: { index: false, follow: false }
};

export default function Page() {
    return <Inbox />;
}
