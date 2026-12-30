# Cliente de balcão

Programa de terminal para o técnico tratar dos pedidos sem abrir o site. É independente do frontend e só usa a API por HTTP.

## Requisitos

- Python 3.9 ou mais recente, sem pacotes extra
- A API a correr (ver o README principal)

## Configuração

Variáveis de ambiente, todas opcionais:

| Variável | Para quê | Por omissão |
|---|---|---|
| `API_URL` | Endereço da API | `http://localhost:3000` |
| `BALCAO_EMAIL` | Email do técnico | pergunta |
| `BALCAO_PASSWORD` | Password do técnico | pergunta, sem a mostrar |

Para usar noutro computador da mesma rede: `API_URL=http://<ip-da-api>:3000`.

## Utilização

Conta de demonstração: `tecnico@lds.local` / `Tecnico#2026`. No Windows, usar `python` em vez de `python3`.

``` bash
python3 balcao.py                    # menu
python3 balcao.py listar pendente    # pendente, aprovado ou entregue
python3 balcao.py aprovar 3          # aprovar, rejeitar, entregar ou devolver
```

- **Consulta:** `POST /api/graphql` (query `painel`)
- **Alteração:** `PATCH /api/emprestimos/:id/<ação>`

Se a API estiver desligada, a password errada ou a ação não for permitida, o programa explica o erro e termina com o código 1.
