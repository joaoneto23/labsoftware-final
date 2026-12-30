import { NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import LinkNotificacoes from './LinkNotificacoes';
import { textoPapel } from '../utils/papeis';

export default function Navbar() {
    const { user, logout } = useAuth();

    return (
        <header className="navbar">
            <span className="marca">Requisições</span>

            <nav aria-label="Principal">
                <NavLink to="/equipamentos">Equipamentos</NavLink>
                {user?.role === 'ALUNO' && <NavLink to="/emprestimos">Os meus pedidos</NavLink>}
                {user?.role === 'ALUNO' && <LinkNotificacoes />}
                {user?.role === 'TECNICO' && <NavLink to="/painel">Painel</NavLink>}
                {user?.role === 'ADMIN' && <NavLink to="/utilizadores">Utilizadores</NavLink>}
            </nav>

            <div className="sessao">
                {user ? (
                    <>
                        <span>
                            {user.nome} ({textoPapel(user.role)})
                        </span>
                        <button type="button" onClick={logout}>Terminar sessão</button>
                    </>
                ) : (
                    <>
                        <NavLink to="/login">Iniciar sessão</NavLink>
                        <NavLink to="/registo">Criar conta</NavLink>
                    </>
                )}
            </div>
        </header>
    );
}
