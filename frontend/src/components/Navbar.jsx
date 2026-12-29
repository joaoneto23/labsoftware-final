import { NavLink } from 'react-router-dom';

export default function Navbar() {
    return (
        <header className="navbar">
            <span className="marca">Requisições</span>

            <nav aria-label="Principal">
                <NavLink to="/equipamentos">Equipamentos</NavLink>
            </nav>
        </header>
    );
}
