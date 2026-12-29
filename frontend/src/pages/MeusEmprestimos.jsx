import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { emprestimosApi } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import EmprestimoCartao from '../components/EmprestimoCartao';
import Paginacao from '../components/Paginacao';

export default function MeusEmprestimos() {
    const [sucesso, setSucesso] = useState(useLocation().state?.sucesso);
    const [pagina, setPagina] = useState(1);
    const [aCancelar, setACancelar] = useState(null); // empréstimo à espera de confirmação
    const [aEnviar, setAEnviar] = useState(false);
    const [erroCancelar, setErroCancelar] = useState(null);

    const { data, loading, error, recarregar } = useFetch(
        () => emprestimosApi.listar({ page: pagina }),
        [pagina]
    );

    async function cancelar() {
        setAEnviar(true);
        setSucesso(null);
        setErroCancelar(null);
        try {
            await emprestimosApi.mudar(aCancelar.id, 'cancelar');
            setSucesso('Pedido cancelado.');
        } catch (err) {
            // ex.: o técnico aprovou entretanto (409)
            setErroCancelar(err.message);
        }
        setAEnviar(false);
        setACancelar(null);
        recarregar();
    }

    return (
        <section>
            <h1>Os meus pedidos</h1>

            {sucesso && <Alert tipo="sucesso">{sucesso}</Alert>}
            {erroCancelar && <Alert>{erroCancelar}</Alert>}
            {loading && <Loading />}
            {error && <Alert onRetry={recarregar}>{error.message}</Alert>}

            {!loading && data?.items.length === 0 && (
                <EmptyState>Ainda não fez nenhum pedido. Escolha um equipamento disponível.</EmptyState>
            )}

            {!loading && data?.items.length > 0 && (
                <>
                    <ul className="lista">
                        {data.items.map((e) => (
                            <EmprestimoCartao key={e.id} emprestimo={e}>
                                {e.estado === 'pendente' && (
                                    <button type="button" onClick={() => setACancelar(e)}>Cancelar pedido</button>
                                )}
                            </EmprestimoCartao>
                        ))}
                    </ul>
                    <Paginacao data={data} onMudar={setPagina} />
                </>
            )}

            <ConfirmModal
                aberto={aCancelar !== null}
                titulo="Cancelar pedido"
                mensagem={`Quer cancelar o pedido de "${aCancelar?.equipamento.name}"?`}
                textoConfirmar="Cancelar pedido"
                onConfirmar={cancelar}
                onCancelar={() => setACancelar(null)}
                aConfirmar={aEnviar}
            />
        </section>
    );
}
