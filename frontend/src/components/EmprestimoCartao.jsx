import EstadoBadge from './EstadoBadge';

// a API guarda a data prevista como o fim do dia em UTC
const dia = (iso) => new Date(iso).toLocaleDateString('pt-PT', { timeZone: 'UTC' });

// um empréstimo numa lista; children = botões
export default function EmprestimoCartao({ emprestimo, mostrarAluno = false, children }) {
    const { estado, equipamento, aluno, dataPrevista } = emprestimo;
    const emAtraso = estado === 'entregue' && new Date(dataPrevista) < new Date();

    return (
        <li className="emprestimo">
            <div>
                <strong>{equipamento.name}</strong>
                <EstadoBadge estado={estado} />
                {emAtraso && <span className="estado estado-atraso">Em atraso</span>}
                <p>
                    {mostrarAluno && `${aluno.nome} (${aluno.emCurso} em curso) · `}
                    Devolver até {dia(dataPrevista)}
                </p>
            </div>
            {children && <div className="acoes">{children}</div>}
        </li>
    );
}
