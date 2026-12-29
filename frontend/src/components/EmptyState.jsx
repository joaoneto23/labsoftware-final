export default function EmptyState({ children = 'Sem registos.' }) {
    return <p className="empty">{children}</p>;
}