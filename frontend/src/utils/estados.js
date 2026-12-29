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

export function textoEstado(valor) {
    return ESTADOS.find((e) => e.valor === valor)?.texto ?? valor;
}
