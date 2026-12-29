import { Link } from 'react-router-dom';

// uma linha da listagem: o nome leva ao detalhe; children = informação extra (ex.: estado)
export default function RegistoLinha({ para, titulo, children }) {
    return (
        <li>
            <Link to={para}>
                <span>{titulo}</span>
                {children}
            </Link>
        </li>
    );
}