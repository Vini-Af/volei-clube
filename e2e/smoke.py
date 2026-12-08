"""Teste de ponta a ponta no navegador, em tamanho de tablet em pé.

Uso: npm run build && npx vite preview --port 4173 (em outro terminal) e depois npm run e2e
Precisa de Python com Playwright e do Google Chrome instalado.
"""
import os
import re
import sys

from playwright.sync_api import expect, sync_playwright

URL = os.environ.get("URL", "http://localhost:4173/")
SAIDA = os.path.join(os.path.dirname(__file__), "saida")
os.makedirs(SAIDA, exist_ok=True)
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")

ELENCO = [
    (1, "Vitória", "Levantadora"), (7, "Carol", "Oposta"), (9, "Mari", "Central"), (4, "Júlia", "Ponteira"),
    (12, "Bruna", "Ponteira"), (10, "Lu", "Central"), (2, "Duda", "Líbero"), (5, "Lara", "Ponteira"),
]
erros_console = []


def foto(p, nome):
    p.screenshot(path=os.path.join(SAIDA, nome + ".png"), full_page=True)


def placar(p):
    return p.get_by_label(re.compile(r"^Nosso time \d+$")).inner_text(), p.get_by_label(re.compile(r"^Leoas \d+$")).inner_text()


def cadastrar_elenco(p):
    p.goto(URL + "#/elenco")
    for num, nome, funcao in ELENCO:
        p.get_by_role("button", name="Adicionar jogadora").click()
        campo = p.get_by_label("Nome no app")
        expect(campo).to_have_value("Nova jogadora")  # espera a ficha nova abrir
        campo.fill(nome)
        p.get_by_label("Número").fill(str(num))
        p.get_by_role("button", name=funcao, exact=True).click()
        p.wait_for_timeout(80)
    expect(p.get_by_role("button", name=re.compile("Lara"))).to_be_visible()
    # número repetido deve avisar
    p.get_by_label("Número").fill("7")
    expect(p.get_by_role("alert")).to_contain_text("já é da Carol")
    p.get_by_label("Número").fill("5")
    foto(p, "01-elenco")


def novo_jogo(p):
    p.goto(URL + "#/novo")
    p.get_by_placeholder("Nome do time adversário").fill("Leoas")
    ordem = {4: "Júlia", 3: "Mari", 2: "Carol", 5: "Bruna", 6: "Lu", 1: "Vitória"}
    for pos in [4, 3, 2, 5, 6, 1]:
        p.get_by_role("button", name=re.compile(f"^Posição {pos}")).click()
        p.locator("button.chip", has_text=ordem[pos]).first.click()
    p.get_by_role("button", name=re.compile("Duda$")).click()  # líbero
    foto(p, "02-novo-jogo")
    p.get_by_role("button", name="Começar jogo").click()
    expect(p).to_have_url(re.compile("#/jogo/"))


def jogo(p):
    # ponto da Carol (posição 2) com detalhe de ataque
    p.get_by_role("button", name="Ponto para Carol").click()
    p.get_by_role("button", name="Ataque", exact=True).click()
    p.get_by_role("button", name=re.compile("^Saída")).click()
    assert placar(p) == ("1", "0"), placar(p)

    # ponto delas com motivo e quem errou
    p.get_by_role("button", name="+1 Leoas").click()
    p.get_by_role("button", name="Erro de recepção").click()
    p.locator(".painel").get_by_role("button", name=re.compile("Júlia")).click()
    assert placar(p) == ("1", "1")

    # side-out: rodízio gira, Carol (pos 2) vai sacar
    p.get_by_role("button", name="Ponto para Mari").click()
    p.get_by_role("button", name="Pular").click()
    expect(p.locator(".atleta.saca")).to_contain_text("Carol")
    expect(p.get_by_text("Em quadra · rodízio 2")).to_be_visible()
    foto(p, "03-jogo")

    # desfazer volta placar e rodízio
    p.get_by_role("button", name=re.compile("^Desfazer")).click()
    expect(p.get_by_text("Em quadra · rodízio 1")).to_be_visible()
    assert placar(p) == ("1", "1")

    # recarregar mantém tudo (dados no aparelho)
    p.reload()
    expect(p.get_by_label("Nosso time 1")).to_be_visible()

    # ajustar placar para 24–20 e fechar o set
    p.get_by_role("button", name="Ajustar placar").click()
    for _ in range(23):
        p.get_by_role("button", name="Aumentar Pontos — nosso time").click()
    for _ in range(19):
        p.get_by_role("button", name="Aumentar Pontos — Leoas").click()
    p.get_by_role("button", name="Aplicar", exact=True).click()
    expect(p.get_by_label("Nosso time 24")).to_be_visible()
    assert placar(p) == ("24", "20"), placar(p)
    p.get_by_role("button", name="+1 Nosso time").click()
    expect(p.get_by_role("alert")).to_contain_text("Fim do 1º set")
    foto(p, "04-fim-de-set")
    p.get_by_role("button", name="Encerrar set").first.click()
    expect(p.get_by_text("Começar o 2º set")).to_be_visible()
    p.get_by_role("button", name="Começar 2º set").click()
    expect(p.get_by_text("2º SET", exact=True)).to_be_visible()

    # substituição respeitando regras
    p.get_by_role("button", name="Substituir · líbero").click()
    p.locator(".painel button.chip", has_text="Bruna").first.click()
    p.locator(".painel button.chip", has_text="Lara").first.click()
    p.get_by_role("button", name="Confirmar troca").click()
    expect(p.get_by_role("dialog", name="Substituição")).to_contain_text("1 de 6 usadas")
    foto(p, "05-substituicao")
    p.get_by_role("button", name="Fechar").click()


def planilha(p):
    p.get_by_role("link", name="Planilha").click()
    expect(p.get_by_text("Planilha do jogo")).to_be_visible()
    cel = p.get_by_label("Recepção · A de Júlia")
    cel.fill("4b")  # letra deve ser ignorada
    expect(cel).to_have_value("4")
    expect(cel).to_have_class(re.compile("ajustada"))
    foto(p, "06-planilha")
    p.get_by_role("button", name="Lance a lance").click()
    expect(p.get_by_text(re.compile("Carol · Ataque Saída"))).to_be_visible()
    p.go_back()


def outras_telas(p, jogo_url):
    p.goto(jogo_url + "/resumo")
    expect(p.get_by_text("Resumo parcial")).to_be_visible()
    foto(p, "07-resumo")
    p.goto(URL + "#/cartas")
    expect(p.get_by_text("Cartas do time")).to_be_visible()
    foto(p, "08-cartas")
    p.goto(jogo_url.replace("#/jogo/", "#/prancheta?jogo="))
    expect(p.get_by_text("Prancheta tática")).to_be_visible()
    # deve abrir com a quadra real: Carol na posição 2 (direita, rede) e Lara (que entrou) na posição 5
    quadra = p.locator("div[style*='aspect-ratio']").bounding_box()
    carol = p.locator("span", has_text="Carol").first.bounding_box()
    lara = p.locator("span", has_text="Lara").first.bounding_box()
    assert carol["x"] > quadra["x"] + quadra["width"] * 0.6, "Carol deveria estar na direita"
    assert lara["x"] < quadra["x"] + quadra["width"] * 0.4 and lara["y"] > quadra["y"] + quadra["height"] * 0.5, "Lara deveria estar na posição 5"
    foto(p, "09-prancheta")
    p.goto(URL)
    expect(p.get_by_text("vs Leoas")).to_be_visible()
    foto(p, "10-inicio")


def main():
    with sync_playwright() as pw:
        nav = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        ctx = nav.new_context(viewport={"width": 834, "height": 1194}, device_scale_factor=1, has_touch=True, locale="pt-BR")
        p = ctx.new_page()
        p.on("pageerror", lambda e: erros_console.append(str(e)))
        # fontes do Google podem estar bloqueadas no ambiente de teste; o app usa a fonte do sistema nesse caso
        p.on("console", lambda m: m.type == "error" and "fonts.g" not in (m.location or {}).get("url", "") + m.text and erros_console.append(m.text + " " + str((m.location or {}).get("url", ""))))
        p.goto(URL)
        cadastrar_elenco(p)
        novo_jogo(p)
        jogo_url = p.url
        jogo(p)
        planilha(p)
        outras_telas(p, jogo_url)
        nav.close()
    if erros_console:
        print("ERROS NO CONSOLE:", *erros_console, sep="\n  ")
        sys.exit(1)
    print("E2E OK")


if __name__ == "__main__":
    main()
