import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { notificacoesApi } from '../services/api';
import { useFetch } from '../hooks/useFetch';

const INTERVALO = 20 * 1000;

// link da barra com o número de notificações por ler, atualizado a cada 20 segundos
export default function LinkNotificacoes() {
    const { data, recarregar } = useFetch(() => notificacoesApi.listar({ limit: 1 }), []);

    useEffect(() => {
        const relogio = setInterval(recarregar, INTERVALO);
        // a página avisa quando uma notificação é lida
        window.addEventListener('notificacao-lida', recarregar);
        return () => {
            clearInterval(relogio);
            window.removeEventListener('notificacao-lida', recarregar);
        };
    }, [recarregar]);

    return (
        <NavLink to="/notificacoes">
            Notificações{data?.porLer > 0 && ` (${data.porLer})`}
        </NavLink>
    );
}
