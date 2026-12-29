import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import Alert from './Alert';

// Só adapta a navegação: a proteção real está na API (401/403)
export default function RotaProtegida({ papel }) {
    const { user } = useAuth();
    const location = useLocation();

    if (!user) {
        return (
            <Navigate
                to="/login"
                replace
                state={{ de: location.pathname, aviso: 'Inicie sessão para continuar.' }}
            />
        );
    }

    if (papel && user.role !== papel) {
        return <Alert>Acesso recusado: não tem permissão para esta página.</Alert>;
    }

    return <Outlet />;
}
