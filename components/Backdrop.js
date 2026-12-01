export default function Backdrop() {
    return (
        <div className="backdrop" aria-hidden="true">
            <div className="bd-orb bd-orb-a" />
            <div className="bd-orb bd-orb-b" />
            <svg className="bd-shapes" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false">
                <polygon className="bd-a" points="1440,0 1440,560 960,0" />
                <polygon className="bd-b" points="0,900 0,380 560,900" />
                <polygon className="bd-c" points="1440,900 1440,700 1180,900" />
                <polygon className="bd-d" points="0,0 0,230 400,0" />
                <path className="bd-line" d="M1020 0 L1440 590" />
                <path className="bd-line" d="M0 330 L580 900" />
                <path className="bd-line bd-line-soft" d="M720 0 L1440 880" />
                <path className="bd-v" d="M1120 150 L1215 345 L1310 150" />
                <path className="bd-v bd-v-soft" d="M110 610 L190 770 L270 610" />
            </svg>
            <div className="bd-grid" />
            <div className="bd-glow" />
        </div>
    );
}
