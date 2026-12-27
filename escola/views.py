import calendar
import csv
from datetime import date
from functools import wraps

from django.contrib import messages
from django.contrib.auth.views import PasswordChangeView
from django.core.exceptions import PermissionDenied
from django.core.paginator import Paginator
from django.db import transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.utils.dateparse import parse_date
from django.views.decorators.http import require_POST

from . import forms
from .frequencia import (LIMITE_PADRAO, baixa_frequencia, com_contagem,
                         matriculas_no_periodo, percentual)
from .models import Aluno, Aula, Curso, Matricula, Presenca, Turma, Usuario, normalizar


# ---------- acesso ----------

def _exige(teste):
    def decorador(view):
        @wraps(view)
        def interna(request, *args, **kwargs):
            if not teste(request.user):
                raise PermissionDenied
            return view(request, *args, **kwargs)
        return interna
    return decorador


administrativo = _exige(lambda u: u.eh_administrativo)
gestao = _exige(lambda u: u.eh_gestao)


def turmas_visiveis(usuario):
    """Gestão e secretaria veem tudo; professor só as próprias turmas."""
    turmas = Turma.objects.select_related("curso", "professor")
    return turmas if usuario.eh_administrativo else turmas.filter(professor=usuario)


# ---------- utilidades ----------

def tela_form(request, form, titulo, voltar, botao="Salvar"):
    return render(request, "escola/form.html",
                  {"form": form, "titulo": titulo, "voltar": voltar, "botao": botao})


def _celula(valor):
    # Texto iniciado por estes sinais seria executado como fórmula no Excel.
    if isinstance(valor, str) and valor[:1] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + valor
    if isinstance(valor, float):
        return str(valor).replace(".", ",")
    return "" if valor is None else valor


def planilha(nome, cabecalho, linhas):
    """CSV no formato que o Excel em português abre direto."""
    resposta = HttpResponse(content_type="text/csv; charset=utf-8")
    resposta["Content-Disposition"] = f'attachment; filename="{nome}.csv"'
    resposta.write("\ufeff")
    escritor = csv.writer(resposta, delimiter=";")
    for linha in [cabecalho, *linhas]:
        escritor.writerow([_celula(v) for v in linha])
    return resposta


class MinhaSenha(PasswordChangeView):
    template_name = "escola/form.html"
    extra_context = {"titulo": "Minha senha", "botao": "Trocar senha", "voltar": "/"}

    def form_valid(self, form):
        messages.success(self.request, "Senha alterada.")
        return super().form_valid(form)


# ---------- painel ----------

def painel(request):
    hoje = timezone.localdate()
    visiveis = turmas_visiveis(request.user)
    ativas = visiveis.filter(ativa=True)
    feitas = set(Aula.objects.filter(data=hoje).values_list("turma_id", flat=True))
    de_hoje = sorted((t for t in ativas if t.tem_aula_em(hoje)), key=lambda t: t.hora_inicio)
    for t in de_hoje:
        t.chamada_feita = t.pk in feitas
    matriculas = Matricula.objects.filter(turma__in=ativas, status=Matricula.Status.ATIVA)
    alertas = baixa_frequencia(visiveis)
    return render(request, "escola/painel.html", {
        "hoje": hoje, "de_hoje": de_hoje,
        "pendentes": sum(not t.chamada_feita for t in de_hoje),
        "total_alunos": matriculas.values("aluno").distinct().count(),
        "total_turmas": ativas.count(),
        "alertas": alertas[:8], "total_alertas": len(alertas), "limite": LIMITE_PADRAO,
    })


# ---------- alunos ----------

@administrativo
def alunos(request):
    busca = request.GET.get("q", "").strip()
    situacao = request.GET.get("situacao", "ativos")
    lista = Aluno.objects.annotate(
        n_turmas=Count("matriculas", filter=Q(matriculas__status=Matricula.Status.ATIVA))
    ).order_by("nome_busca", "pk")
    if situacao in ("ativos", "inativos"):
        lista = lista.filter(ativo=situacao == "ativos")
    if busca:
        filtro = Q(nome_busca__contains=normalizar(busca))
        digitos = "".join(c for c in busca if c in "0123456789")
        if digitos:
            filtro |= Q(cpf__startswith=digitos)
        lista = lista.filter(filtro)
    pagina = Paginator(lista, 30).get_page(request.GET.get("pagina"))
    return render(request, "escola/alunos.html",
                  {"pagina": pagina, "busca": busca, "situacao": situacao})


@administrativo
def aluno(request, pk):
    obj = get_object_or_404(Aluno, pk=pk)
    matriculas = com_contagem(obj.matriculas.select_related("turma__curso")
                              .order_by("-data_matricula", "-pk"))
    return render(request, "escola/aluno.html", {"aluno": obj, "matriculas": matriculas})


@administrativo
def aluno_form(request, pk=None):
    obj = get_object_or_404(Aluno, pk=pk) if pk else None
    form = forms.AlunoForm(request.POST or None, instance=obj)
    if form.is_valid():
        obj = form.save()
        messages.success(request, f"Cadastro de {obj} salvo.")
        return redirect("aluno", obj.pk)
    return tela_form(request, form, "Editar aluno" if pk else "Novo aluno",
                     reverse("aluno", args=[pk]) if pk else reverse("alunos"))


# ---------- cursos ----------

@administrativo
def cursos(request):
    lista = Curso.objects.annotate(n_turmas=Count("turmas", filter=Q(turmas__ativa=True))).order_by("nome")
    return render(request, "escola/cursos.html", {"cursos": lista})


@administrativo
def curso_form(request, pk=None):
    obj = get_object_or_404(Curso, pk=pk) if pk else None
    form = forms.CursoForm(request.POST or None, instance=obj)
    if form.is_valid():
        messages.success(request, f"Curso {form.save()} salvo.")
        return redirect("cursos")
    return tela_form(request, form, "Editar curso" if pk else "Novo curso", reverse("cursos"))


# ---------- turmas ----------

def turmas(request):
    encerradas = request.GET.get("situacao") == "encerradas"
    lista = turmas_visiveis(request.user).filter(ativa=not encerradas).annotate(
        ocupadas=Count("matriculas", filter=Q(matriculas__status=Matricula.Status.ATIVA))
    ).order_by("curso__nome", "nome")
    return render(request, "escola/turmas.html", {"turmas": lista, "encerradas": encerradas})


def turma(request, pk):
    obj = get_object_or_404(turmas_visiveis(request.user), pk=pk)
    matriculas = com_contagem(obj.matriculas.select_related("aluno").order_by("aluno__nome_busca"))
    ativas = [m for m in matriculas if m.status == Matricula.Status.ATIVA]
    aulas = obj.aulas.annotate(
        presentes=Count("presencas", filter=Q(presencas__status="P")), total=Count("presencas")).order_by("-data")
    return render(request, "escola/turma.html", {
        "turma": obj, "ativas": ativas, "limite": LIMITE_PADRAO,
        "encerradas": [m for m in matriculas if m.status != Matricula.Status.ATIVA],
        "aulas": aulas[:12], "vagas_livres": max(0, obj.vagas - len(ativas)),
    })


@administrativo
def turma_form(request, pk=None):
    obj = get_object_or_404(Turma, pk=pk) if pk else None
    form = forms.TurmaForm(request.POST or None, instance=obj)
    if form.is_valid():
        obj = form.save()
        messages.success(request, f"Turma {obj} salva.")
        return redirect("turma", obj.pk)
    return tela_form(request, form, "Editar turma" if pk else "Nova turma",
                     reverse("turma", args=[pk]) if pk else reverse("turmas"))


@administrativo
@require_POST
@transaction.atomic
def turma_encerrar(request, pk):
    obj = get_object_or_404(Turma, pk=pk, ativa=True)
    hoje = timezone.localdate()
    fim = min(hoje, obj.data_fim or hoje)
    for m in obj.matriculas_ativas:
        m.status = Matricula.Status.CONCLUIDA
        m.data_encerramento = max(fim, m.data_matricula)
        m.save()
    obj.ativa = False
    obj.save()
    messages.success(request, f"Turma {obj} encerrada e matrículas concluídas.")
    return redirect("turma", pk)


# ---------- matrículas ----------

@administrativo
def matricula_nova(request):
    # A checagem de vagas e a gravação ficam na mesma transação.
    with transaction.atomic():
        form = forms.MatriculaForm(request.POST or None, initial={
            "aluno": request.GET.get("aluno"), "turma": request.GET.get("turma"),
            "data_matricula": timezone.localdate()})
        if form.is_valid():
            m = form.save()
            messages.success(request, f"{m.aluno} matriculado(a) em {m.turma}.")
            return redirect("turma", m.turma_id)
    return tela_form(request, form, "Nova matrícula", reverse("turmas"), "Matricular")


@administrativo
def matricula_encerrar(request, pk):
    m = get_object_or_404(Matricula.objects.select_related("aluno", "turma__curso"),
                          pk=pk, status=Matricula.Status.ATIVA)
    form = forms.EncerrarMatriculaForm(request.POST or None, instance=m)
    if form.is_valid():
        form.save()
        messages.success(request, f"Matrícula de {m.aluno} encerrada.")
        return redirect("turma", m.turma_id)
    return tela_form(request, form, f"Encerrar matrícula de {m.aluno}",
                     reverse("turma", args=[m.turma_id]), "Encerrar matrícula")


# ---------- frequência ----------

def chamada(request, pk):
    obj = get_object_or_404(turmas_visiveis(request.user), pk=pk)
    hoje = timezone.localdate()
    origem = request.POST if request.method == "POST" else request.GET
    try:
        data = parse_date(origem.get("data") or hoje.isoformat())
    except ValueError:
        data = None

    erro = None
    if data is None:
        erro, data = "Data inválida.", hoje
    elif data > hoje:
        erro = "Não dá para registrar chamada de uma data futura."
    elif not obj.data_no_periodo(data):
        erro = "Esta data está fora do período da turma."
    elif not obj.ativa:
        erro = "Esta turma está encerrada. As chamadas ficam só para consulta."

    aula = Aula.objects.filter(turma=obj, data=data).first()
    matriculas = list(matriculas_no_periodo(obj, data, data))
    opcoes = set(Presenca.Status.values)

    if request.method == "POST" and not erro:
        if not matriculas:
            erro = "Não há alunos matriculados nesta data."
        else:
            with transaction.atomic():
                aula, _ = Aula.objects.update_or_create(turma=obj, data=data, defaults={
                    "conteudo": request.POST.get("conteudo", "").strip(),
                    "registrada_por": request.user})
                for m in matriculas:
                    status = request.POST.get(f"m{m.pk}")
                    if status in opcoes:
                        Presenca.objects.update_or_create(
                            aula=aula, matricula=m, defaults={"status": status})
            messages.success(request, f"Chamada de {data:%d/%m/%Y} salva.")
            return redirect("turma", pk)

    registros = dict(aula.presencas.values_list("matricula_id", "status")) if aula else {}
    for m in matriculas:
        # Chamada nova começa com todos presentes; numa já salva, quem não tem
        # registro fica em branco para ninguém ganhar presença sem querer.
        m.marcado = registros.get(m.pk, "" if aula else "P")
    return render(request, "escola/chamada.html", {
        "turma": obj, "data": data, "hoje": hoje, "aula": aula, "matriculas": matriculas,
        "erro": erro, "opcoes": Presenca.Status.choices,
        "fora_do_dia": not erro and not obj.tem_aula_em(data),
    })


@require_POST
def chamada_excluir(request, pk):
    aula = get_object_or_404(Aula, pk=pk, turma__in=turmas_visiveis(request.user),
                             turma__ativa=True)
    turma_id, data = aula.turma_id, aula.data
    aula.delete()
    messages.success(request, f"Chamada de {data:%d/%m/%Y} excluída.")
    return redirect("turma", turma_id)


# ---------- relatórios ----------

def relatorio_mapa(request):
    hoje = timezone.localdate()
    visiveis = turmas_visiveis(request.user)
    dados = request.GET if "turma" in request.GET else None
    form = forms.FiltroMapaForm(dados, turmas=visiveis,
                                initial={"mes": hoje.month, "ano": hoje.year})
    contexto = {"form": form}
    if form.is_valid():
        obj, mes, ano = (form.cleaned_data[c] for c in ("turma", "mes", "ano"))
        inicio = date(ano, mes, 1)
        fim = date(ano, mes, calendar.monthrange(ano, mes)[1])
        aulas = list(obj.aulas.filter(data__range=(inicio, fim)).order_by("data"))
        marcas = {(p.matricula_id, p.aula_id): p.status
                  for p in Presenca.objects.filter(aula__in=aulas)}
        linhas = com_contagem(
            matriculas_no_periodo(obj, inicio, fim).order_by("aluno__nome_busca"), inicio, fim)
        for m in linhas:
            m.marcas = [marcas.get((m.pk, a.pk), "") for a in aulas]
        if request.GET.get("formato") == "csv":
            return planilha(
                f"frequencia-turma-{obj.pk}-{ano}-{mes:02d}",
                ["Aluno", *(f"{a.data:%d/%m/%Y}" for a in aulas),
                 "Presenças", "Faltas", "Justificadas", "Frequência (%)"],
                ([m.aluno.nome, *m.marcas, m.p, m.f, m.j, m.percentual] for m in linhas))
        contexto.update(turma=obj, inicio=inicio, aulas=aulas, linhas=linhas,
                        media=percentual(sum(m.p for m in linhas), sum(m.f for m in linhas)))
    return render(request, "escola/rel_mapa.html", contexto)


def relatorio_baixa(request):
    dados = request.GET if "limite" in request.GET else {"limite": LIMITE_PADRAO}
    form = forms.FiltroBaixaForm(dados)
    linhas = []
    if form.is_valid():
        linhas = baixa_frequencia(turmas_visiveis(request.user), **form.cleaned_data)
        if request.GET.get("formato") == "csv":
            # O telefone é dado de contato: só vai para o administrativo.
            adm = request.user.eh_administrativo
            return planilha(
                "baixa-frequencia",
                ["Aluno", "Curso", "Turma", "Presenças", "Faltas", "Justificadas",
                 "Frequência (%)", *(["Telefone"] if adm else [])],
                ([m.aluno.nome, m.turma.curso.nome, m.turma.nome, m.p, m.f, m.j, m.percentual,
                  *([m.aluno.responsavel_telefone or m.aluno.telefone] if adm else [])]
                 for m in linhas))
    return render(request, "escola/rel_baixa.html", {"form": form, "linhas": linhas})


@administrativo
def relatorio_matriculas(request):
    lista = Turma.objects.filter(ativa=True).select_related("curso", "professor").annotate(
        ocupadas=Count("matriculas", filter=Q(matriculas__status=Matricula.Status.ATIVA))
    ).order_by("curso__nome", "nome")
    if request.GET.get("formato") == "csv":
        matriculas = Matricula.objects.filter(
            turma__in=lista.values("pk"), status=Matricula.Status.ATIVA
        ).select_related("aluno", "turma__curso").order_by(
            "turma__curso__nome", "turma__nome", "aluno__nome_busca")
        return planilha(
            "matriculas-ativas",
            ["Curso", "Turma", "Aluno", "Nascimento", "Telefone", "Responsável",
             "Telefone do responsável", "Data da matrícula"],
            ([m.turma.curso.nome, m.turma.nome, m.aluno.nome,
              f"{m.aluno.data_nascimento:%d/%m/%Y}", m.aluno.telefone, m.aluno.responsavel_nome,
              m.aluno.responsavel_telefone, f"{m.data_matricula:%d/%m/%Y}"] for m in matriculas))
    lista = list(lista)
    return render(request, "escola/rel_matriculas.html", {
        "turmas": lista, "ocupadas": sum(t.ocupadas for t in lista),
        "vagas": sum(t.vagas for t in lista)})


# ---------- equipe ----------

def _equipe(usuario):
    # Contas técnicas (superusuário) só aparecem para outro superusuário.
    todos = Usuario.objects.all()
    return todos if usuario.is_superuser else todos.filter(is_superuser=False)


@gestao
def equipe(request):
    return render(request, "escola/equipe.html",
                  {"pessoas": _equipe(request.user).order_by("-is_active", "first_name")})


@gestao
def usuario_novo(request):
    form = forms.NovoUsuarioForm(request.POST or None)
    if form.is_valid():
        messages.success(request, f"Acesso de {form.save()} criado.")
        return redirect("equipe")
    return tela_form(request, form, "Nova pessoa na equipe", reverse("equipe"), "Criar acesso")


@gestao
def usuario_editar(request, pk):
    obj = get_object_or_404(_equipe(request.user), pk=pk)
    form = forms.UsuarioForm(request.POST or None, instance=obj, editor=request.user)
    if form.is_valid():
        messages.success(request, f"Acesso de {form.save()} salvo.")
        return redirect("equipe")
    return tela_form(request, form, f"Editar {obj.first_name or obj.username}", reverse("equipe"))
