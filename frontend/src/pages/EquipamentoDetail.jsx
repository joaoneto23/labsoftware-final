import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { equipamentosApi } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../hooks/useAuth';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import ConfirmModal from '../components/ConfirmModal';
import PedirEmprestimo from '../components/PedirEmprestimo';
import EstadoBadge from '../components/EstadoBadge';

export default function EquipamentoDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user, isAdmin } = useAuth();
    const sucesso = useLocation().state?.sucesso;

    const { data: equipamento, loading, error, recarregar } = useFetch(
        () => equipamentosApi.obter(id),
        [id]
    );

    const [confirmar, setConfirmar] = useState(false);
    const [aEliminar, setAEliminar] = useState(false);
    const [erroEliminar, setErroEliminar] = useState(null);

    async function eliminar() {
        setAEliminar(true);
        setErroEliminar(null);
        try {
            await equipamentosApi.remover(id);
            navigate('/equipamentos', {
                state: { sucesso: `Equipamento "${equipamento.name}" eliminado.` }
            });
        } catch (err) {
            setErroEliminar(
                err.status === 409
                    ? 'Não é possível eliminar este equipamento porque tem empréstimos registados.'
                    : err.message
            );
            setAEliminar(false);
            setConfirmar(false);
        }
    }

    const podeRepetir = error && error.status !== 400 && error.status !== 404;

    return (
        <section>
            <p><Link to="/equipamentos">← Voltar aos equipamentos</Link></p>

            {loading && <Loading />}
            {error && <Alert onRetry={podeRepetir ? recarregar : undefined}>{error.message}</Alert>}

            {!loading && equipamento && (
                <>
                    {sucesso && <Alert tipo="sucesso">{sucesso}</Alert>}
                    {erroEliminar && <Alert>{erroEliminar}</Alert>}

                    <h1>{equipamento.name}</h1>
                    <dl className="detalhe">
                        <dt>ID</dt>
                        <dd>{equipamento.id}</dd>
                        <dt>Nome</dt>
                        <dd>{equipamento.name}</dd>
                        <dt>Estado</dt>
                        <dd><EstadoBadge estado={equipamento.state} /></dd>
                        <dt>Criado em</dt>
                        <dd>{new Date(equipamento.criadoEm).toLocaleString('pt-PT')}</dd>
                    </dl>

                    {user?.role === 'ALUNO' && equipamento.state === 'disponivel' && (
                        <PedirEmprestimo equipamentoId={equipamento.id} />
                    )}
                    {!user && <p><Link to="/login">Inicie sessão</Link> para pedir este equipamento.</p>}

                    {/* ações administrativas: escondidas a quem não é ADMIN (a API recusa na mesma) */}
                    {isAdmin && (
                        <div className="acoes inicio">
                            <Link className="botao" to={`/equipamentos/${equipamento.id}/editar`}>Editar</Link>
                            <button type="button" className="perigo" onClick={() => setConfirmar(true)}>
                                Eliminar
                            </button>
                        </div>
                    )}
                </>
            )}

            <ConfirmModal
                aberto={confirmar}
                titulo="Eliminar equipamento"
                mensagem={`Tem a certeza que quer eliminar "${equipamento?.name}"? Esta ação não pode ser desfeita.`}
                onConfirmar={eliminar}
                onCancelar={() => setConfirmar(false)}
                aConfirmar={aEliminar}
            />
        </section>
    );
}
