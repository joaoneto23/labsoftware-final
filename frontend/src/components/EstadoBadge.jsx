import { textoEstado } from '../utils/estados';

export default function EstadoBadge({ estado }) {
    return <span className={`estado estado-${estado}`}>{textoEstado(estado)}</span>;
}