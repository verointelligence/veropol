import VeroLoader from '@/components/VeroLoader';

export default function Loading() {
    return (
        <div className="vl-hold">
            <div className="vl-page">
                <VeroLoader label="Loading VERO" />
            </div>
        </div>
    );
}
