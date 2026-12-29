export default function Loading({ texto = 'A carregar…' }) {
    return <p className="loading" role="status">{texto}</p>;
}