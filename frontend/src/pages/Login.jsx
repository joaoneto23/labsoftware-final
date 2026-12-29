import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import Alert from '../components/Alert';
import FormField from '../components/FormField';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validar({ email, password }) {
    const erros = {};
    if (!EMAIL_REGEX.test(email.trim())) erros.email = 'Indique um email válido.';
    if (password === '') erros.password = 'A password é obrigatória.';
    return erros;
}

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const estado = useLocation().state;
    const destino = estado?.de || '/';

    const [valores, setValores] = useState({ email: '', password: '' });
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
            await login(valores.email.trim(), valores.password);
            navigate(destino, { replace: true });
        } catch (err) {
            // 401: "Credenciais inválidas" (a API não diz se o email existe)
            setErroServidor(err.message);
            setAEnviar(false);
        }
    }

    return (
        <section className="cartao">
            <h1>Iniciar sessão</h1>

            {estado?.sucesso && <Alert tipo="sucesso">{estado.sucesso}</Alert>}
            {estado?.aviso && <Alert tipo="aviso">{estado.aviso}</Alert>}
            {erroServidor && <Alert>{erroServidor}</Alert>}

            <form onSubmit={submeter} noValidate>
                <FormField
                    id="email" name="email" type="email" label="Email"
                    value={valores.email} onChange={alterar}
                    error={erros.email} disabled={aEnviar} autoComplete="username"
                />
                <FormField
                    id="password" name="password" type="password" label="Password"
                    value={valores.password} onChange={alterar}
                    error={erros.password} disabled={aEnviar} autoComplete="current-password"
                />
                <div className="acoes inicio">
                    <button type="submit" className="primario" disabled={aEnviar}>
                        {aEnviar ? 'A entrar…' : 'Entrar'}
                    </button>
                </div>
            </form>

            <p>Ainda não tem conta? <Link to="/registo">Criar conta</Link></p>
        </section>
    );
}
