"""Compara as bibliotecas do servidor com a base pública de vulnerabilidades (OSV).

Uso:  python3 backend/scripts/verificar-bibliotecas.py
Termina com erro se houver alguma vulnerabilidade conhecida.
"""
import io, json, os, re, subprocess, sys, tempfile, urllib.request, zipfile
from itertools import zip_longest

BASE = "https://osv-vulnerabilities.storage.googleapis.com/Maven/all.zip"
ORDEM = {"alpha": -5, "a": -5, "beta": -4, "b": -4, "milestone": -3, "m": -3, "rc": -2, "cr": -2, "snapshot": -1,
         "": 0, "final": 0, "ga": 0, "release": 0, "sp": 1}


def partes(v):
    for p in re.findall(r"\d+|[a-z]+", v.lower()):
        yield (2, int(p), "") if p.isdigit() else (1, ORDEM.get(p, 0), p if p not in ORDEM else "")


def chave(a, b):
    """Negativo se a < b. Mesma ordem do Maven para as versões que aparecem aqui."""
    vazio = (1, 0, "")
    for x, y in zip_longest(partes(a), partes(b), fillvalue=vazio):
        if x[0] == 2 and x[1] == 0 and y == vazio or y[0] == 2 and y[1] == 0 and x == vazio:
            continue
        if x != y:
            return -1 if x < y else 1
    return 0


def atinge(versao, afetado):
    if versao in afetado.get("versions", []):
        return True
    for faixa in afetado.get("ranges", []):
        if faixa["type"] != "ECOSYSTEM":
            continue
        dentro = False
        for e in faixa["events"]:
            if "introduced" in e:
                dentro = dentro or e["introduced"] == "0" or chave(versao, e["introduced"]) >= 0
            elif "fixed" in e:
                dentro = dentro and chave(versao, e["fixed"]) < 0
            elif "last_affected" in e:
                dentro = dentro and chave(versao, e["last_affected"]) <= 0
        if dentro:
            return True
    return False


def bibliotecas():
    with tempfile.NamedTemporaryFile("r") as f:
        subprocess.run(["mvn", "-q", "-B", "dependency:list", f"-DoutputFile={f.name}", "-DincludeScope=runtime"],
                       check=True, stderr=subprocess.DEVNULL)
        return {(m[1], m[2]) for m in re.finditer(r"([\w.-]+:[\w.-]+):jar:(?:[\w.-]+:)?([\w.-]+):(?:compile|runtime)", f.read())}


def main():
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    assert chave("1.0-rc1", "1.0") < 0 < chave("4.2.10", "4.2.9") and chave("7.4.18.Final", "7.4.18") == 0
    libs = bibliotecas()
    assert len(libs) > 30, "a lista de bibliotecas veio vazia"
    nomes = {}
    for nome, versao in libs:
        nomes.setdefault(nome, set()).add(versao)
    achados, conferidos = set(), 0
    with zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(BASE, timeout=120).read())) as z:
        for n in z.namelist():
            aviso = json.loads(z.read(n))
            if "withdrawn" in aviso:
                continue
            for a in aviso.get("affected", []):
                nome = a.get("package", {}).get("name")
                for versao in nomes.get(nome, ()):
                    conferidos += 1
                    if atinge(versao, a):
                        nivel = aviso.get("database_specific", {}).get("severity", "?")
                        achados.add((nivel, f"{nome}:{versao}", aviso["id"], aviso.get("summary", "")))
    print(f"{len(libs)} bibliotecas, {conferidos} avisos comparados, {len(achados)} vulnerabilidades")
    for a in sorted(achados):
        print(" ·", *a)
    return 1 if achados else 0


sys.exit(main())
