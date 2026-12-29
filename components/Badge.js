import { BADGES } from '@/content/badges';

export default function Badge({ id, date, small = false }) {
    const badge = BADGES[id];
    if (!badge) return null;
    const when = date ? new Date(date) : null;
    return (
        <span className={'badge' + (small ? ' small' : '')} style={{ '--bc': badge.color }} tabIndex={0} aria-label={badge.label}>
            {badge.image ? <img className="badge-img" src={badge.image} alt="" /> : <i className={'ph ' + badge.icon} aria-hidden="true" />}
            <span className="badge-pop" role="tooltip">
                <b>{badge.label}</b>
                {badge.about}
                {when ? <small>Obtained {when.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</small> : null}
            </span>
        </span>
    );
}
