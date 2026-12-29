import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { emprestimosApi } from '../services/api';
import Alert from './Alert';
import FormField from './FormField';

const UM_DIA = 24 * 60 * 60 * 1000;
const daquiA = (dias) => new Date(Date.now() + dias * UM_DIA).toISOString().slice(0, 10);

// formulário que o aluno vê no detalhe de um equipamento disponível
export default function PedirEmprestimo({ equipamentoId }) {
    const navigate = useNavigate();
    const [data, setData] = useState('');
    const [erro, setErro] = useState(null);
    const [erroServidor, setErroServidor] = useState(null);
    const [aEnviar, setAEnviar] = useState(false);

    const min = daquiA(1);
    const max = daquiA(29);

    async function submeter(e) {
        e.preventDefault();
        if (aEnviar) return;

        if (data < min || data > max) {
            setErro('Escolha uma data entre amanhã e daqui a 29 dias.');
            return;
        }

        setErro(null);
        setErroServidor(null);
        setAEnviar(true);

        try {
            await emprestimosApi.pedir({ equipamentoId, dataPrevista: data });
            navigate('/emprestimos', { state: { sucesso: 'Pedido enviado. Aguarde a aprovação do técnico.' } });
        } catch (err) {
            // ex.: limite de pedidos, empréstimo em atraso, equipamento já reservado
            setErroServidor(err.message);
            setAEnviar(false);
        }
    }

    return (
        <form className="pedir" onSubmit={submeter} noValidate>
            <h2>Pedir emprestado</h2>
            {erroServidor && <Alert>{erroServidor}</Alert>}
            <FormField
                id="dataPrevista" type="date" label="Devolvo até"
                value={data} onChange={(e) => setData(e.target.value)}
                min={min} max={max} error={erro} disabled={aEnviar}
            />
            <button type="submit" className="primario" disabled={aEnviar}>
                {aEnviar ? 'A enviar…' : 'Pedir'}
            </button>
        </form>
    );
}
