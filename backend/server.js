const app = require('./app');
const { iniciarFila } = require('./fila');

const PORT = 3000;

iniciarFila()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`API a executar em http://localhost:${PORT}`);
        });
    })
    .catch((err) => {
        console.error('A fila não arrancou:', err.message);
        process.exit(1);
    });