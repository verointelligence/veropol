export default function SeekMark({ className = 'seek' }) {
    return (
        <svg className={className} viewBox="234 234 556 556" aria-hidden="true">
            <path d="M558.6 286.7A230 230 0 1 0 737.1 464.9" fill="none" stroke="currentColor" strokeWidth="96" strokeLinecap="round" />
            <circle className="seek-ping" cx="674.5" cy="349.5" r="48" />
            <circle className="seek-dot" cx="674.5" cy="349.5" r="48" />
        </svg>
    );
}
