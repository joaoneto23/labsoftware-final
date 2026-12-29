export default function Alert({ tipo = 'erro', children, onRetry }) {
    return (
        <div className={`alert alert-${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>
            <p>{children}</p>
            {onRetry && (
                <button type="button" onClick={onRetry}>Tentar novamente</button>
            )}
        </div>
    );
}