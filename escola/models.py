import unicodedata

from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils import timezone

DIAS_SEMANA = [
    (0, "Seg"), (1, "Ter"), (2, "Qua"), (3, "Qui"), (4, "Sex"), (5, "Sáb"), (6, "Dom"),
]


def normalizar(texto):
    """Minúsculas e sem acentos, para a busca achar 'Érica' digitando 'erica'."""
    decomposto = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in decomposto if not unicodedata.combining(c)).lower()


def validar_cpf(valor):
    if len(valor) != 11 or not valor.isdecimal() or len(set(valor)) == 1:
        raise ValidationError("CPF inválido.")
    for n in (9, 10):
        soma = sum(int(valor[i]) * (n + 1 - i) for i in range(n))
        if int(valor[n]) != soma * 10 % 11 % 10:
            raise ValidationError("CPF inválido.")


class Usuario(AbstractUser):
    class Papel(models.TextChoices):
        GESTAO = "gestao", "Gestão"
        SECRETARIA = "secretaria", "Secretaria"
        PROFESSOR = "professor", "Professor(a)"

    papel = models.CharField(max_length=12, choices=Papel, default=Papel.PROFESSOR)

    class Meta(AbstractUser.Meta):
        ordering = ["first_name", "username"]

    def __str__(self):
        return self.get_full_name() or self.username

    @property
    def eh_gestao(self):
        return self.is_superuser or self.papel == self.Papel.GESTAO

    @property
    def eh_administrativo(self):
        return self.eh_gestao or self.papel == self.Papel.SECRETARIA


class Aluno(models.Model):
    nome = models.CharField("nome completo", max_length=150)
    nome_busca = models.CharField(max_length=150, editable=False, db_index=True)
    data_nascimento = models.DateField("data de nascimento")
    cpf = models.CharField("CPF", max_length=11, blank=True, null=True, unique=True,
                           validators=[validar_cpf])
    telefone = models.CharField(max_length=20, blank=True)
    email = models.EmailField("e-mail", blank=True)
    responsavel_nome = models.CharField("nome do responsável", max_length=150, blank=True)
    responsavel_telefone = models.CharField("telefone do responsável", max_length=20, blank=True)
    observacoes = models.TextField("observações", blank=True)
    ativo = models.BooleanField(default=True)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["nome_busca"]

    def __str__(self):
        return self.nome

    def save(self, *args, **kwargs):
        self.nome_busca = normalizar(self.nome)[:150]
        super().save(*args, **kwargs)

    @property
    def idade(self):
        hoje, n = timezone.localdate(), self.data_nascimento
        return hoje.year - n.year - ((hoje.month, hoje.day) < (n.month, n.day))

    @property
    def cpf_formatado(self):
        c = self.cpf
        return f"{c[:3]}.{c[3:6]}.{c[6:9]}-{c[9:]}" if c else ""


class Curso(models.Model):
    nome = models.CharField(max_length=100, unique=True)
    descricao = models.TextField("descrição", blank=True)
    carga_horaria = models.PositiveIntegerField("carga horária (h)", blank=True, null=True)
    ativo = models.BooleanField(default=True)

    class Meta:
        ordering = ["nome"]

    def __str__(self):
        return self.nome


class Turma(models.Model):
    curso = models.ForeignKey(Curso, on_delete=models.PROTECT, related_name="turmas")
    nome = models.CharField("nome da turma", max_length=60)
    professor = models.ForeignKey(Usuario, on_delete=models.PROTECT, related_name="turmas",
                                  verbose_name="professor(a)")
    sala = models.CharField(max_length=40, blank=True)
    dias_semana = models.JSONField("dias da semana", default=list)
    hora_inicio = models.TimeField("início da aula")
    hora_fim = models.TimeField("fim da aula")
    data_inicio = models.DateField("primeiro dia da turma")
    data_fim = models.DateField("último dia da turma", blank=True, null=True)
    vagas = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    ativa = models.BooleanField(default=True)

    class Meta:
        ordering = ["curso__nome", "nome"]
        constraints = [
            models.UniqueConstraint(fields=["curso", "nome"], name="turma_unica_no_curso",
                                    violation_error_message="Este curso já tem uma turma com esse nome."),
        ]

    def __str__(self):
        return f"{self.curso} · {self.nome}"

    def clean(self):
        erros = {}
        if self.hora_inicio and self.hora_fim and self.hora_fim <= self.hora_inicio:
            erros["hora_fim"] = "O fim precisa ser depois do início."
        if self.data_inicio and self.data_fim and self.data_fim < self.data_inicio:
            erros["data_fim"] = "O último dia não pode ser antes do primeiro."
        if erros:
            raise ValidationError(erros)

    @property
    def dias_texto(self):
        nomes = dict(DIAS_SEMANA)
        return ", ".join(nomes[d] for d in sorted(self.dias_semana))

    def tem_aula_em(self, data):
        return self.data_no_periodo(data) and data.weekday() in self.dias_semana

    def data_no_periodo(self, data):
        return self.data_inicio <= data and (self.data_fim is None or data <= self.data_fim)

    @property
    def matriculas_ativas(self):
        return self.matriculas.filter(status=Matricula.Status.ATIVA)


class Matricula(models.Model):
    class Status(models.TextChoices):
        ATIVA = "ativa", "Ativa"
        TRANCADA = "trancada", "Trancada"
        CONCLUIDA = "concluida", "Concluída"
        CANCELADA = "cancelada", "Cancelada"

    aluno = models.ForeignKey(Aluno, on_delete=models.PROTECT, related_name="matriculas")
    turma = models.ForeignKey(Turma, on_delete=models.PROTECT, related_name="matriculas")
    data_matricula = models.DateField("data da matrícula", default=timezone.localdate)
    status = models.CharField("situação", max_length=10, choices=Status, default=Status.ATIVA)
    data_encerramento = models.DateField("último dia do aluno na turma", blank=True, null=True)

    class Meta:
        ordering = ["aluno__nome_busca"]
        constraints = [
            models.UniqueConstraint(fields=["aluno", "turma"], condition=Q(status="ativa"),
                                    name="uma_matricula_ativa_por_turma"),
        ]

    def __str__(self):
        return f"{self.aluno} em {self.turma}"


class Aula(models.Model):
    """Uma chamada registrada: a turma teve aula nesta data."""

    turma = models.ForeignKey(Turma, on_delete=models.PROTECT, related_name="aulas")
    data = models.DateField()
    conteudo = models.TextField("conteúdo da aula", blank=True)
    registrada_por = models.ForeignKey(Usuario, on_delete=models.PROTECT, related_name="+")
    atualizada_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-data"]
        constraints = [
            models.UniqueConstraint(fields=["turma", "data"], name="uma_chamada_por_dia"),
        ]

    def __str__(self):
        return f"{self.turma} em {self.data:%d/%m/%Y}"


class Presenca(models.Model):
    class Status(models.TextChoices):
        PRESENTE = "P", "Presente"
        FALTA = "F", "Falta"
        JUSTIFICADA = "J", "Justificada"

    aula = models.ForeignKey(Aula, on_delete=models.CASCADE, related_name="presencas")
    matricula = models.ForeignKey(Matricula, on_delete=models.PROTECT, related_name="presencas")
    status = models.CharField(max_length=1, choices=Status)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["aula", "matricula"], name="uma_presenca_por_aula"),
        ]
