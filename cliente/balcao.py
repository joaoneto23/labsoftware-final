"""Cliente de balcão: programa de terminal para o técnico, independente do site.

Só fala com a API por HTTP: consulta o painel em GraphQL e faz as alterações em REST.
Não precisa de instalar nada além do Python 3.9 ou mais recente.

    python balcao.py                    menu
    python balcao.py listar pendente    consulta direta
    python balcao.py aprovar 3          ação direta
"""
import getpass
import json
import os
import sys
import urllib.error
import urllib.request

API_URL = os.environ.get("API_URL", "http://localhost:3000").rstrip("/")

ESTADOS = ["pendente", "aprovado", "entregue"]
ACOES = ["aprovar", "rejeitar", "entregar", "devolver"]

PAINEL = """
query Painel($estado: EstadoEmprestimo!, $page: Int) {
  painel(estado: $estado, page: $page) {
    contagens { pendente aprovado entregue emAtraso }
    total
    items { id dataPrevista emAtraso aluno { nome } equipamento { name } }
  }
}
"""


class ErroApi(Exception):
    """Erro com uma mensagem que se pode mostrar ao utilizador."""


def pedir(metodo, caminho, corpo=None, token=None):
    """Faz um pedido à API e devolve o JSON da resposta."""
    cabecalhos = {"Accept": "application/json"}
    dados = None
    if corpo is not None:
        cabecalhos["Content-Type"] = "application/json"
        dados = json.dumps(corpo).encode("utf-8")
    if token:
        cabecalhos["Authorization"] = f"Bearer {token}"

    pedido = urllib.request.Request(API_URL + caminho, data=dados, headers=cabecalhos, method=metodo)

    try:
        with urllib.request.urlopen(pedido, timeout=10) as resposta:
            return json.load(resposta)
    except urllib.error.HTTPError as erro:
        # a API respondeu, mas com um erro (400, 401, 403, 404, 409...)
        try:
            detalhe = json.load(erro).get("detail")
        except (ValueError, AttributeError):
            detalhe = None
        raise ErroApi(detalhe or f"A API respondeu com o erro {erro.code}.") from None
    except (OSError, ValueError):
        # API desligada, endereço errado, demasiado tempo ou resposta estranha
        raise ErroApi(f"Não foi possível falar com a API em {API_URL}. Está ligada?") from None


def entrar(email, password):
    """Faz login e devolve o token. Só aceita técnicos."""
    resposta = pedir("POST", "/api/auth/login", {"email": email, "password": password})
    # é só para avisar cedo: quem decide as permissões é sempre a API
    if resposta["user"]["role"] != "TECNICO":
        raise ErroApi("Este programa é só para técnicos.")
    return resposta["token"]


def consultar(token, estado):
    """Lê todas as páginas do painel, em GraphQL. Devolve (contagens, empréstimos)."""
    emprestimos = []
    page = 1
    while True:
        resposta = pedir("POST", "/api/graphql",
                         {"query": PAINEL, "variables": {"estado": estado, "page": page}}, token)
        if resposta.get("errors"):
            raise ErroApi(resposta["errors"][0]["message"])
        painel = resposta["data"]["painel"]
        emprestimos += painel["items"]
        if not painel["items"] or len(emprestimos) >= painel["total"]:
            return painel["contagens"], emprestimos
        page += 1


def executar(token, acao, id_emprestimo):
    """Aprova, rejeita, entrega ou devolve um empréstimo, em REST."""
    return pedir("PATCH", f"/api/emprestimos/{id_emprestimo}/{acao}", token=token)


def mostrar(token, estado):
    contagens, emprestimos = consultar(token, estado)
    print(f"\nPendentes: {contagens['pendente']} | Aprovados: {contagens['aprovado']} | "
          f"Entregues: {contagens['entregue']} | Em atraso: {contagens['emAtraso']}")
    if not emprestimos:
        print(f"Não há empréstimos com o estado {estado}.")
    for e in emprestimos:
        atraso = "  EM ATRASO" if e["emAtraso"] else ""
        print(f"  #{e['id']}  {e['equipamento']['name']}  {e['aluno']['nome']}  "
              f"até {e['dataPrevista'][:10]}{atraso}")


def mudar(token, acao, texto_id):
    if not (texto_id.isascii() and texto_id.isdigit()):
        raise ErroApi("O número do empréstimo tem de ser um inteiro positivo.")
    e = executar(token, acao, texto_id)
    print(f"Empréstimo #{e['id']} ({e['equipamento']['name']}) passou a {e['estado']}.")


def menu(token):
    while True:
        print("\n1 Pendentes   2 Aprovados   3 Entregues")
        print("4 Aprovar   5 Rejeitar   6 Entregar   7 Devolver   0 Sair")
        opcao = input("Opção: ").strip()
        try:
            if opcao == "0":
                return
            if opcao in ("1", "2", "3"):
                mostrar(token, ESTADOS[int(opcao) - 1])
            elif opcao in ("4", "5", "6", "7"):
                mudar(token, ACOES[int(opcao) - 4], input("Número do empréstimo: ").strip())
            else:
                print("Opção inválida.")
        except ErroApi as erro:
            print(f"Erro: {erro}")


def main():
    args = sys.argv[1:]
    listar = len(args) == 2 and args[0] == "listar" and args[1] in ESTADOS
    agir = len(args) == 2 and args[0] in ACOES
    if args and not listar and not agir:
        print(__doc__)
        return 2

    try:
        email = os.environ.get("BALCAO_EMAIL") or input("Email: ").strip()
        password = os.environ.get("BALCAO_PASSWORD") or getpass.getpass("Password: ")
        token = entrar(email, password)
        if listar:
            mostrar(token, args[1])
        elif agir:
            mudar(token, args[0], args[1])
        else:
            menu(token)
    except ErroApi as erro:
        print(f"Erro: {erro}", file=sys.stderr)
        return 1
    except (KeyboardInterrupt, EOFError):
        print()
    return 0


if __name__ == "__main__":
    # para os acentos saírem bem também no Windows
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    sys.exit(main())
