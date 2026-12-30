import Avatar from '@/components/Avatar';

export default function Faces({ people }) {
    return (
        <span className="faces">
            {people.slice(0, 3).map(p => <Avatar key={p.username} username={p.username} name={p.displayName} version={p.avatarVersion} />)}
            {people.length > 3 ? <span className="faces-more">+{people.length - 3}</span> : null}
        </span>
    );
}
