"""Regras de frequência, num lugar só para telas, relatórios e painel baterem."""

from django.db.models import Count, Q

from .models import Matricula, Presenca

LIMITE_PADRAO = 75


def percentual(presencas, faltas):
    """Presenças sobre aulas que contam. Falta justificada não entra na conta."""
    total = presencas + faltas
    return round(100 * presencas / total, 1) if total else None


def com_contagem(matriculas, inicio=None, fim=None):
    """Lista de matrículas com .p, .f, .j, .percentual e .baixa no período.

    Contagens fazem o Django ignorar a ordenação padrão: ordene antes de chamar.
    """
    periodo = Q()
    if inicio:
        periodo &= Q(presencas__aula__data__gte=inicio)
    if fim:
        periodo &= Q(presencas__aula__data__lte=fim)
    S = Presenca.Status
    lista = list(matriculas.annotate(
        p=Count("presencas", filter=periodo & Q(presencas__status=S.PRESENTE)),
        f=Count("presencas", filter=periodo & Q(presencas__status=S.FALTA)),
        j=Count("presencas", filter=periodo & Q(presencas__status=S.JUSTIFICADA)),
    ))
    for m in lista:
        m.percentual = percentual(m.p, m.f)
        m.baixa = m.percentual is not None and m.percentual < LIMITE_PADRAO
    return lista


def baixa_frequencia(turmas, limite=LIMITE_PADRAO, inicio=None, fim=None):
    matriculas = Matricula.objects.filter(
        turma__in=turmas.filter(ativa=True), status=Matricula.Status.ATIVA
    ).select_related("aluno", "turma__curso")
    lista = [m for m in com_contagem(matriculas, inicio, fim)
             if m.percentual is not None and m.percentual < limite]
    return sorted(lista, key=lambda m: (m.percentual, m.aluno.nome_busca))


def matriculas_no_periodo(turma, inicio, fim):
    """Quem estava na turma em algum dia do período, ou já tem registro nele."""
    na_turma = Q(data_matricula__lte=fim) & (
        Q(data_encerramento__isnull=True) | Q(data_encerramento__gte=inicio))
    com_registro = Q(pk__in=Presenca.objects.filter(
        aula__turma=turma, aula__data__range=(inicio, fim)).values("matricula"))
    return turma.matriculas.filter(na_turma | com_registro).select_related("aluno")
