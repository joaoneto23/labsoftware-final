import { useState } from 'react';
import { usersApi } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../hooks/useAuth';
import { PAPEIS } from '../utils/papeis';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import Paginacao from '../components/Paginacao';

export default function Utilizadores() {
    const { user: eu } = useAuth();
    const [pagina, setPagina] = useState(1);
    const [mensagem, setMensagem] = useState(null);
    const [aEnviar, setAEnviar] = useState(false);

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

    return (
        <section>
            <h1>Utilizadores</h1>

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
                            </li>
                        ))}
                    </ul>
                    <Paginacao data={data} onMudar={setPagina} />
                </>
            )}
        </section>
    );
}
