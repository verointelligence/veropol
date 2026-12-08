import FeedbackForm from '@/components/FeedbackForm';

export const metadata = {
    title: 'Feedback',
    description: 'Tell the VERO team what is broken, what is missing and what to build next.',
    alternates: { canonical: '/feedback' },
    robots: { index: false, follow: true }
};

export default function FeedbackPage() {
    return <FeedbackForm />;
}
