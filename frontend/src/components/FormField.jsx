export default function FormField({ id, label, error, as = 'input', ...props }) {
    const Campo = as;
    return (
        <div className="field">
            <label htmlFor={id}>{label}</label>
            <Campo
                id={id}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? `${id}-erro` : undefined}
                {...props}
            />
            {error && <p className="field-error" id={`${id}-erro`}>{error}</p>}
        </div>
    );
}