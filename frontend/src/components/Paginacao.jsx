export default function Paginacao({ data, onMudar }) {
    const totalPaginas = Math.max(1, Math.ceil(data.total / data.limit));
    if (totalPaginas === 1) return null;

    return (
        <nav className="paginacao" aria-label="Paginação">
            <button type="button" onClick={() => onMudar(data.page - 1)} disabled={data.page <= 1}>
                Anterior
            </button>
            <span>Página {data.page} de {totalPaginas}</span>
            <button type="button" onClick={() => onMudar(data.page + 1)} disabled={data.page >= totalPaginas}>
                Seguinte
            </button>
        </nav>
    );
}
