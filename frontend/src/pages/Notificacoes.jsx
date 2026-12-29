import { useState } from 'react';
import { notificacoesApi } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import Paginacao from '../components/Paginacao';

export default function Notificacoes() {
    const [pagina, setPagina] = useState(1);
    const [erroLer, setErroLer] = useState(null);

    const { data, loading, error, recarregar } = useFetch(
        () => notificacoesApi.listar({ page: pagina }),
        [pagina]
    );

    async function marcarLida(id) {
        setErroLer(null);
        try {
            await notificacoesApi.marcarLida(id);
            window.dispatchEvent(new Event('notificacao-lida')); // atualiza o número na barra
            recarregar();
        } catch (err) {
            setErroLer(err.message);
        }
    }

    return (
        <section>
            <div className="cabecalho">
                <h1>Notificações</h1>
                <button type="button" onClick={recarregar} disabled={loading}>Atualizar</button>
            </div>

            {erroLer && <Alert>{erroLer}</Alert>}
            {loading && <Loading />}
            {error && <Alert onRetry={recarregar}>{error.message}</Alert>}

            {!loading && data?.items.length === 0 && <EmptyState>Não tem notificações.</EmptyState>}

            {!loading && data?.items.length > 0 && (
                <>
                    <ul className="lista">
                        {data.items.map((n) => (
                            <li key={n.id} className={n.lida ? 'emprestimo' : 'emprestimo por-ler'}>
                                <div>
                                    {n.mensagem}
                                    <p>{new Date(n.criadoEm).toLocaleString('pt-PT')}</p>
                                </div>
                                {!n.lida && (
                                    <button type="button" onClick={() => marcarLida(n.id)}>Marcar como lida</button>
                                )}
                            </li>
                        ))}
                    </ul>
                    <Paginacao data={data} onMudar={setPagina} />
                </>
            )}
        </section>
    );
}
