import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { usersApi } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../hooks/useAuth';
import { PAPEIS } from '../utils/papeis';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import Paginacao from '../components/Paginacao';
import ConfirmModal from '../components/ConfirmModal';

export default function Utilizadores() {
    const { user: eu } = useAuth();
    const [pagina, setPagina] = useState(1);
    const sucesso = useLocation().state?.sucesso; // vem do formulário
    const [mensagem, setMensagem] = useState(sucesso ? { tipo: 'sucesso', texto: sucesso } : null);
    const [aEnviar, setAEnviar] = useState(false);
    const [aEliminar, setAEliminar] = useState(null); // utilizador à espera de confirmação

    const { data, loading, error, recarregar } = useFetch(
        () => usersApi.listar({ page: pagina }),
        [pagina]
    );

    async function mudarPapel(user, role) {
        setAEnviar(true);
        setMensagem(null);
        try {
            await usersApi.mudarPapel(user.id, role);
            setMensagem({ tipo: 'sucesso', texto: `${user.nome} passou a ${PAPEIS[role]}.` });
        } catch (err) {
            setMensagem({ tipo: 'erro', texto: err.message });
        }
        setAEnviar(false);
        recarregar();
    }

    async function eliminar() {
        setAEnviar(true);
        setMensagem(null);
        try {
            await usersApi.remover(aEliminar.id);
            setMensagem({ tipo: 'sucesso', texto: `${aEliminar.nome} foi eliminado.` });
        } catch (err) {
            // ex.: tem empréstimos registados (409)
            setMensagem({ tipo: 'erro', texto: err.message });
        }
        setAEnviar(false);
        setAEliminar(null);

        // se era o último desta página, volta à anterior
        if (data.items.length === 1 && pagina > 1) setPagina(pagina - 1);
        else recarregar();
    }

    return (
        <section>
            <div className="cabecalho">
                <h1>Utilizadores</h1>
                <Link className="botao primario" to="/utilizadores/novo">Novo utilizador</Link>
            </div>

            {mensagem && <Alert tipo={mensagem.tipo}>{mensagem.texto}</Alert>}
            {loading && <Loading />}
            {error && <Alert onRetry={recarregar}>{error.message}</Alert>}

            {!loading && data && (
                <>
                    <ul className="lista">
                        {data.items.map((u) => (
                            <li key={u.id} className="emprestimo">
                                <div>
                                    <strong>{u.nome}</strong>
                                    <p>{u.email}</p>
                                </div>
                                <div className="acoes">
                                    <select
                                        aria-label={`Papel de ${u.nome}`}
                                        value={u.role}
                                        onChange={(e) => mudarPapel(u, e.target.value)}
                                        disabled={aEnviar || u.id === eu.id}
                                    >
                                        {Object.entries(PAPEIS).map(([valor, texto]) => (
                                            <option key={valor} value={valor}>{texto}</option>
                                        ))}
                                    </select>
                                    <Link className="botao" to={`/utilizadores/${u.id}/editar`}>Editar</Link>
                                    <button
                                        type="button" className="perigo"
                                        disabled={aEnviar || u.id === eu.id}
                                        onClick={() => setAEliminar(u)}
                                    >
                                        Eliminar
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                    <Paginacao data={data} onMudar={setPagina} />
                </>
            )}

            <ConfirmModal
                aberto={aEliminar !== null}
                titulo="Eliminar utilizador"
                mensagem={`Quer eliminar a conta de ${aEliminar?.nome}?`}
                onConfirmar={eliminar}
                onCancelar={() => setAEliminar(null)}
                aConfirmar={aEnviar}
            />
        </section>
    );
}
