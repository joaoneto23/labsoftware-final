require('dotenv/config');

// variáveis sem as quais a API não pode arrancar
const obrigatorias = ['DATABASE_URL', 'JWT_SECRET'];

const emFalta = obrigatorias.filter(
    (nome) => !process.env[nome] || process.env[nome].trim() === ''
);

if (emFalta.length > 0) {
    // diz o nome da variável, nunca o valor
    console.error(`Configuração em falta: ${emFalta.join(', ')}. Ver .env.example.`);
    process.exit(1);
}

if (process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET demasiado curto (mínimo 32 caracteres).');
    process.exit(1);
}

module.exports = {
    jwtSecret: process.env.JWT_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173'
};