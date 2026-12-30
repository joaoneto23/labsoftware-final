export const PAPEIS = {
    ALUNO: 'Aluno',
    TECNICO: 'Técnico',
    ADMIN: 'Administrador'
};

export function textoPapel(role) {
    return PAPEIS[role] ?? role;
}
