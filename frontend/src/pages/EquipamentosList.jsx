import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { equipamentosApi } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../hooks/useAuth';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import RegistoLinha from '../components/RegistoLinha';
import EstadoBadge from '../components/EstadoBadge';

const POR_PAGINA = 10;

export default function EquipamentosList() {
    const { isAdmin } = useAuth();
    const sucesso = useLocation().state?.sucesso;
    const [termo, setTermo] = useState('');
    const [pesquisa, setPesquisa] = useState('');
    const [pagina, setPagina] = useState(1);

    // a API devolve sempre a lista paginada: { page, limit, total, items }
    const { data, loading, error, recarregar } = useFetch(
        () => equipamentosApi.listar({ name: pesquisa, page: pagina, limit: POR_PAGINA }),
        [pesquisa, pagina]
    );

    const lista = data?.items ?? [];
    const totalPaginas = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

    function pesquisar(e) {
        e.preventDefault();
        setPesquisa(termo.trim());
        setPagina(1);
    }

    function limpar() {
        setTermo('');
        setPesquisa('');
        setPagina(1);
    }

    return (
        <section>
            <div className="cabecalho">
                <h1>Equipamentos</h1>
                {/* só para adaptar a interface: a API recusa (403) se não for ADMIN */}
                {isAdmin && (
                    <Link className="botao primario" to="/equipamentos/novo">Novo equipamento</Link>
                )}
            </div>

            {sucesso && <Alert tipo="sucesso">{sucesso}</Alert>}

            <form className="pesquisa" role="search" onSubmit={pesquisar}>
                <label htmlFor="pesquisa-equipamentos">Pesquisar por nome</label>
                <input
                    id="pesquisa-equipamentos"
                    type="search"
                    value={termo}
                    onChange={(e) => setTermo(e.target.value)}
                />
                <button type="submit">Pesquisar</button>
                {pesquisa && <button type="button" onClick={limpar}>Limpar</button>}
            </form>

            {loading && <Loading />}
            {error && <Alert onRetry={recarregar}>{error.message}</Alert>}

            {!loading && data && lista.length === 0 && (
                <EmptyState>
                    {pesquisa ? `Nenhum equipamento corresponde a "${pesquisa}".` : 'Ainda não há equipamentos.'}
                </EmptyState>
            )}

            {!loading && lista.length > 0 && (
                <>
                    <ul className="lista">
                        {lista.map((e) => (
                            <RegistoLinha key={e.id} para={`/equipamentos/${e.id}`} titulo={e.name}>
                                <EstadoBadge estado={e.state} />
                            </RegistoLinha>
                        ))}
                    </ul>

                    <nav className="paginacao" aria-label="Paginação">
                        <button type="button" onClick={() => setPagina(pagina - 1)} disabled={pagina <= 1}>
                            Anterior
                        </button>
                        <span>Página {pagina} de {totalPaginas}</span>
                        <button type="button" onClick={() => setPagina(pagina + 1)} disabled={pagina >= totalPaginas}>
                            Seguinte
                        </button>
                    </nav>
                </>
            )}
        </section>
    );
}
