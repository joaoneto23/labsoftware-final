import { useState } from 'react';
import { emprestimosApi, lerPainel } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import EmprestimoCartao from '../components/EmprestimoCartao';
import Paginacao from '../components/Paginacao';

// cada separador mostra um estado e as ações possíveis nesse estado
const SEPARADORES = [
    {
        estado: 'pendente', titulo: 'Por aprovar',
        acoes: [
            { acao: 'aprovar', texto: 'Aprovar', feito: 'Pedido aprovado.', classe: 'primario' },
            { acao: 'rejeitar', texto: 'Rejeitar', feito: 'Pedido rejeitado.' }
        ]
    },
    {
        estado: 'aprovado', titulo: 'Por entregar',
        acoes: [{ acao: 'entregar', texto: 'Registar entrega', feito: 'Entrega registada.', classe: 'primario' }]
    },
    {
        estado: 'entregue', titulo: 'Por devolver',
        acoes: [{ acao: 'devolver', texto: 'Registar devolução', feito: 'Devolução registada.', classe: 'primario' }]
    }
];

export default function Painel() {
    const [separador, setSeparador] = useState(SEPARADORES[0]);
    const [pagina, setPagina] = useState(1);
    const [mensagem, setMensagem] = useState(null); // { tipo, texto }
    const [aEnviar, setAEnviar] = useState(false);

    const { data, loading, error, recarregar } = useFetch(
        () => lerPainel(separador.estado, pagina),
        [separador.estado, pagina]
    );

    function mudarSeparador(novo) {
        setSeparador(novo);
        setPagina(1);
        setMensagem(null);
    }

    async function executar(id, { acao, feito }) {
        setAEnviar(true);
        setMensagem(null);
        try {
            await emprestimosApi.mudar(id, acao);
            setMensagem({ tipo: 'sucesso', texto: feito });
        } catch (err) {
            // ex.: o equipamento já foi reservado para outro aluno (409)
            setMensagem({ tipo: 'erro', texto: err.message });
        }
        setAEnviar(false);

        // se era o último desta página, volta à anterior
        if (data.items.length === 1 && pagina > 1) setPagina(pagina - 1);
        else recarregar();
    }

    return (
        <section>
            <h1>Painel do técnico</h1>

            <div className="separadores">
                {SEPARADORES.map((s) => (
                    <button
                        key={s.estado} type="button"
                        aria-pressed={s.estado === separador.estado}
                        onClick={() => mudarSeparador(s)}
                    >
                        {s.titulo}{data && ` (${data.contagens[s.estado]})`}
                    </button>
                ))}
            </div>

            {data?.contagens.emAtraso > 0 && (
                <p>Empréstimos em atraso: <strong>{data.contagens.emAtraso}</strong></p>
            )}

            {mensagem && <Alert tipo={mensagem.tipo}>{mensagem.texto}</Alert>}
            {loading && <Loading />}
            {error && <Alert onRetry={recarregar}>{error.message}</Alert>}

            {!loading && data?.items.length === 0 && <EmptyState>Não há nada {separador.titulo.toLowerCase()}.</EmptyState>}

            {!loading && data?.items.length > 0 && (
                <>
                    <ul className="lista">
                        {data.items.map((e) => (
                            <EmprestimoCartao key={e.id} emprestimo={e} mostrarAluno>
                                {/* outro aluno já ficou com o equipamento */}
                                {e.estado === 'pendente' && e.equipamento.state !== 'disponivel' && (
                                    <span>Indisponível</span>
                                )}
                                {separador.acoes.map((a) => (
                                    <button
                                        key={a.acao} type="button" className={a.classe}
                                        disabled={aEnviar} onClick={() => executar(e.id, a)}
                                    >
                                        {a.texto}
                                    </button>
                                ))}
                            </EmprestimoCartao>
                        ))}
                    </ul>
                    <Paginacao data={data} onMudar={setPagina} />
                </>
            )}
        </section>
    );
}
