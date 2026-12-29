import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import Alert from '../components/Alert';
import FormField from '../components/FormField';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// as mesmas regras da API (a API valida sempre outra vez)
function validar({ nome, email, password, confirmar }) {
    const erros = {};

    if (nome.trim() === '' || nome.trim().length > 100) {
        erros.nome = 'Indique o seu nome (até 100 caracteres).';
    }

    if (!EMAIL_REGEX.test(email.trim())) erros.email = 'Indique um email válido.';

    if (password.length < 8 || password.length > 72) {
        erros.password = 'A password deve ter entre 8 e 72 caracteres.';
    } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        erros.password = 'A password deve ter letras e números.';
    }

    if (confirmar !== password) erros.confirmar = 'As passwords não coincidem.';

    return erros;
}

export default function Registo() {
    const { registar } = useAuth();
    const navigate = useNavigate();

    const [valores, setValores] = useState({ nome: '', email: '', password: '', confirmar: '' });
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
            await registar(valores.nome.trim(), valores.email.trim(), valores.password);
            navigate('/login', { state: { sucesso: 'Conta criada. Já pode iniciar sessão.' } });
        } catch (err) {
            if (err.status === 409) {
                setErros({ email: err.message });
            } else {
                setErroServidor(err.message);
            }
            setAEnviar(false);
        }
    }

    return (
        <section className="cartao">
            <h1>Criar conta</h1>

            {erroServidor && <Alert>{erroServidor}</Alert>}

            <form onSubmit={submeter} noValidate>
                <FormField
                    id="nome" name="nome" label="Nome"
                    value={valores.nome} onChange={alterar}
                    error={erros.nome} disabled={aEnviar} autoComplete="name"
                />
                <FormField
                    id="email" name="email" type="email" label="Email"
                    value={valores.email} onChange={alterar}
                    error={erros.email} disabled={aEnviar} autoComplete="username"
                />
                <FormField
                    id="password" name="password" type="password" label="Password (8 a 72 caracteres, letras e números)"
                    value={valores.password} onChange={alterar}
                    error={erros.password} disabled={aEnviar} autoComplete="new-password"
                />
                <FormField
                    id="confirmar" name="confirmar" type="password" label="Confirmar password"
                    value={valores.confirmar} onChange={alterar}
                    error={erros.confirmar} disabled={aEnviar} autoComplete="new-password"
                />
                <div className="acoes inicio">
                    <button type="submit" className="primario" disabled={aEnviar}>
                        {aEnviar ? 'A criar…' : 'Criar conta'}
                    </button>
                </div>
            </form>

            <p>Já tem conta? <Link to="/login">Iniciar sessão</Link></p>
        </section>
    );
}
