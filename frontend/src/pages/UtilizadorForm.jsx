import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { usersApi } from '../services/api';
import { useFetch } from '../hooks/useFetch';
import { PAPEIS } from '../utils/papeis';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import FormField from '../components/FormField';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// as mesmas regras da API; a password só existe ao criar
function validar({ nome, email, password }, aEditar) {
    const erros = {};

    if (nome.trim() === '' || nome.trim().length > 100) {
        erros.nome = 'Indique o nome (até 100 caracteres).';
    }
    if (!EMAIL_REGEX.test(email.trim())) {
        erros.email = 'Indique um email válido.';
    }
    if (!aEditar && (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))) {
        erros.password = 'Use pelo menos 8 caracteres, com letras e números.';
    }

    return erros;
}

export default function UtilizadorForm() {
    const { id } = useParams();
    const aEditar = id !== undefined;

    const { data: user, loading, error } = useFetch(
        () => (aEditar ? usersApi.obter(id) : Promise.resolve(null)),
        [id]
    );

    return (
        <section>
            <p><Link to="/utilizadores">← Voltar</Link></p>
            <h1>{aEditar ? 'Editar utilizador' : 'Novo utilizador'}</h1>

            {loading && <Loading />}
            {error && <Alert>{error.message}</Alert>}

            {!loading && !error && (
                <Formulario
                    key={id ?? 'novo'}
                    id={id}
                    inicial={{ nome: user?.nome ?? '', email: user?.email ?? '', password: '', role: 'ALUNO' }}
                />
            )}
        </section>
    );
}

function Formulario({ id, inicial }) {
    const navigate = useNavigate();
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

        const novosErros = validar(valores, id !== undefined);
        setErros(novosErros);
        if (Object.keys(novosErros).length > 0) return;

        setAEnviar(true);
        setErroServidor(null);

        try {
            const dados = { nome: valores.nome.trim(), email: valores.email.trim() };
            if (id) {
                await usersApi.atualizar(id, dados);
            } else {
                await usersApi.criar({ ...dados, password: valores.password, role: valores.role });
            }
            navigate('/utilizadores', { state: { sucesso: id ? 'Utilizador atualizado.' : 'Utilizador criado.' } });
        } catch (err) {
            if (err.status === 409) {
                setErros({ email: 'Já existe uma conta com esse email.' });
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
                id="nome" name="nome" label="Nome"
                value={valores.nome} onChange={alterar}
                error={erros.nome} disabled={aEnviar} autoComplete="off"
            />
            <FormField
                id="email" name="email" type="email" label="Email"
                value={valores.email} onChange={alterar}
                error={erros.email} disabled={aEnviar} autoComplete="off"
            />

            {!id && (
                <>
                    <FormField
                        id="password" name="password" type="password" label="Password"
                        value={valores.password} onChange={alterar}
                        error={erros.password} disabled={aEnviar} autoComplete="new-password"
                    />
                    <FormField
                        as="select" id="role" name="role" label="Papel"
                        value={valores.role} onChange={alterar} disabled={aEnviar}
                    >
                        {Object.entries(PAPEIS).map(([valor, texto]) => (
                            <option key={valor} value={valor}>{texto}</option>
                        ))}
                    </FormField>
                </>
            )}

            <div className="acoes inicio">
                <button type="submit" className="primario" disabled={aEnviar}>
                    {aEnviar ? 'A guardar…' : 'Guardar'}
                </button>
                <Link className="botao" to="/utilizadores">Cancelar</Link>
            </div>
        </form>
    );
}
