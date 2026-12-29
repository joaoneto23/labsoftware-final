export const ESTADOS = [
    { valor: 'disponivel', texto: 'Disponível' },
    { valor: 'reservado', texto: 'Reservado' },
    { valor: 'emprestado', texto: 'Emprestado' },
    { valor: 'manutencao', texto: 'Em manutenção' }
];

// os que o ADMIN pode escolher no formulário; os outros só mudam com os empréstimos
export const ESTADOS_MANUAIS = ESTADOS.filter(
    (e) => e.valor === 'disponivel' || e.valor === 'manutencao'
);

const ESTADOS_EMPRESTIMO = [
    { valor: 'pendente', texto: 'Pendente' },
    { valor: 'aprovado', texto: 'Aprovado' },
    { valor: 'entregue', texto: 'Entregue' },
    { valor: 'devolvido', texto: 'Devolvido' },
    { valor: 'rejeitado', texto: 'Rejeitado' },
    { valor: 'cancelado', texto: 'Cancelado' }
];

// serve para equipamentos e para empréstimos
export function textoEstado(valor) {
    return [...ESTADOS, ...ESTADOS_EMPRESTIMO].find((e) => e.valor === valor)?.texto ?? valor;
}
