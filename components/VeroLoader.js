export default function VeroLoader({ label = 'Loading', note = 'Still working. Your connection or our server is slow. Hang tight.' }) {
    return (
        <div className="vl" role="status" aria-live="polite">
            <span className="vl-mark">
                <span className="vl-ring" />
            </span>
            <span className="vl-text">{label}</span>
            <span className="vl-sub">{note}</span>
        </div>
    );
}
