import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from './AuthContext';
import { authApi, definirAoExpirar, definirToken } from '../services/api';

const CHAVE = 'sessao';

// sessionStorage: a sessão desaparece ao fechar o separador
function lerSessao() {
    try {
        return JSON.parse(sessionStorage.getItem(CHAVE)) ?? null;
    } catch {
        return null;
    }
}

export default function AuthProvider({ children }) {
    const navigate = useNavigate();

    const [sessao, setSessao] = useState(() => {
        const guardada = lerSessao();
        definirToken(guardada?.token ?? null);
        return guardada;
    });

    // apaga a sessão no cliente e volta ao login (com uma mensagem opcional)
    const terminar = useCallback((estado) => {
        sessionStorage.removeItem(CHAVE);
        definirToken(null);
        setSessao(null);
        navigate('/login', { replace: true, state: estado });
    }, [navigate]);

    // quando a API responde 401 a um pedido com token (expirado ou inválido)
    useEffect(() => {
        definirAoExpirar(() =>
            terminar({ aviso: 'A sessão expirou ou é inválida. Inicie sessão novamente.' })
        );
        return () => definirAoExpirar(null);
    }, [terminar]);

    async function login(email, password) {
        const { token, user } = await authApi.login({ email, password });
        const nova = { token, user };
        sessionStorage.setItem(CHAVE, JSON.stringify(nova));
        definirToken(token);
        setSessao(nova);
        return user;
    }

    const valor = {
        user: sessao?.user ?? null,
        // só serve para adaptar a interface; quem decide é sempre a API
        isAdmin: sessao?.user?.role === 'ADMIN',
        login,
        logout: () => terminar({ sucesso: 'Sessão terminada.' }),
        registar: (nome, email, password) => authApi.registar({ nome, email, password })
    };

    return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}
