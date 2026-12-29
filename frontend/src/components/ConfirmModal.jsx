export default function ConfirmModal({ aberto, titulo, mensagem, onConfirmar, onCancelar, aConfirmar, textoConfirmar = 'Eliminar' }) {
    if (!aberto) return null;

    return (
        <div className="modal-fundo">
            <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">
                <h2 id="modal-titulo">{titulo}</h2>
                <p>{mensagem}</p>
                <div className="acoes">
                    <button type="button" onClick={onCancelar} disabled={aConfirmar} autoFocus>
                        Voltar
                    </button>
                    <button type="button" className="perigo" onClick={onConfirmar} disabled={aConfirmar}>
                        {aConfirmar ? 'Aguarde…' : textoConfirmar}
                    </button>
                </div>
            </div>
        </div>
    );
}