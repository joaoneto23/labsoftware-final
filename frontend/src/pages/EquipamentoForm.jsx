import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { equipamentosApi } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { ESTADOS_MANUAIS, textoEstado } from '../utils/estados';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import FormField from '../components/FormField';

const MAX_NOME = 100;

// reservado ou emprestado: o estado só muda através dos empréstimos
function estadoBloqueado(state) {
    return state === 'reservado' || state === 'emprestado';
}

function validar({ name, state }) {
    const erros = {};
    const nome = name.trim();

    if (nome === '') erros.name = 'O nome é obrigatório.';
    else if (nome.length > MAX_NOME) erros.name = `O nome não pode ter mais de ${MAX_NOME} caracteres.`;

    if (!estadoBloqueado(state) && !ESTADOS_MANUAIS.some((e) => e.valor === state)) erros.state = 'Escolha um estado.';

    return erros;
}

export default function EquipamentoForm() {
    const { id } = useParams();
    const aEditar = id !== undefined;

    const { data: equipamento, loading, error, recarregar } = useFetch(
        () => (aEditar ? equipamentosApi.obter(id) : Promise.resolve(null)),
        [id]
    );

    const podeRepetir = error && error.status !== 400 && error.status !== 404;

    return (
        <section>
            <p><Link to={aEditar ? `/equipamentos/${id}` : '/equipamentos'}>← Voltar</Link></p>
            <h1>{aEditar ? 'Editar equipamento' : 'Novo equipamento'}</h1>

            {loading && <Loading />}
            {error && <Alert onRetry={podeRepetir ? recarregar : undefined}>{error.message}</Alert>}

            {!loading && !error && (
                <Formulario
                    key={id ?? 'novo'}
                    id={id}
                    inicial={{ name: equipamento?.name ?? '', state: equipamento?.state ?? '' }}
                />
            )}
        </section>
    );
}

function Formulario({ id, inicial }) {
    const navigate = useNavigate();
    const bloqueado = estadoBloqueado(inicial.state);
    const [valores, setValores] = useState(inicial);
    const [erros, setErros] = useState({});
    const [erroServidor, setErroServidor] = useState(null);
    const [aEnviar, setAEnviar] = useState(false);

    function alterar(e) {
        setValores({ ...valores, [e.target.name]: e.target.value });
    }

    async function submeter(e) {
        e.preventDefault();
        if (aEnviar) return;

        const novosErros = validar(valores);
        setErros(novosErros);
        if (Object.keys(novosErros).length > 0) return;

        setAEnviar(true);
        setErroServidor(null);

        try {
            const dados = { name: valores.name.trim() };
            if (!bloqueado) dados.state = valores.state;
            const guardado = id
                ? await equipamentosApi.atualizar(id, dados)
                : await equipamentosApi.criar(dados);

            navigate(`/equipamentos/${guardado.id}`, {
                state: { sucesso: id ? 'Equipamento atualizado.' : 'Equipamento criado.' }
            });
        } catch (err) {
            if (err.status === 409 && err.message.startsWith('Já existe')) {
                // nome repetido: mostra o erro junto ao campo
                setErros({ name: 'Já existe um equipamento com esse nome.' });
            } else {
                setErroServidor(err.message);
            }
            setAEnviar(false);
        }
    }

    return (
        <form onSubmit={submeter} noValidate>
            {erroServidor && <Alert>{erroServidor}</Alert>}

            <FormField
                id="name"
                name="name"
                label="Nome"
                value={valores.name}
                onChange={alterar}
                error={erros.name}
                disabled={aEnviar}
                autoComplete="off"
            />

            <FormField
                as="select"
                id="state"
                name="state"
                label="Estado"
                value={valores.state}
                onChange={alterar}
                error={erros.state}
                disabled={aEnviar || bloqueado}
            >
                <option value="">Escolha um estado</option>
                {bloqueado && <option value={inicial.state}>{textoEstado(inicial.state)}</option>}
                {ESTADOS_MANUAIS.map((e) => (
                    <option key={e.valor} value={e.valor}>{e.texto}</option>
                ))}
            </FormField>

            <div className="acoes inicio">
                <button type="submit" className="primario" disabled={aEnviar}>
                    {aEnviar ? 'A guardar…' : 'Guardar'}
                </button>
                <Link className="botao" to={id ? `/equipamentos/${id}` : '/equipamentos'}>Cancelar</Link>
            </div>
        </form>
    );
}