import { useCallback, useEffect, useState } from 'react';

export function useFetch(carregar, deps = []) {
    const [estado, setEstado] = useState({ data: null, loading: true, error: null });
    const [tentativa, setTentativa] = useState(0);

    useEffect(() => {
        let cancelado = false;

        setEstado((e) => ({ ...e, loading: true, error: null }));

        carregar()
            .then((data) => {
                if (!cancelado) setEstado({ data, loading: false, error: null });
            })
            .catch((error) => {
                if (!cancelado) setEstado({ data: null, loading: false, error });
            });

        return () => {
            cancelado = true; // ignora respostas de pedidos antigos
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [...deps, tentativa]);

    const recarregar = useCallback(() => setTentativa((t) => t + 1), []);

    return { ...estado, recarregar };
}