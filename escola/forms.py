import re

from django import forms
from django.contrib.auth.forms import BaseUserCreationForm
from django.contrib.auth.password_validation import validate_password
from django.db.models import Q
from django.utils import timezone

from .frequencia import LIMITE_PADRAO
from .models import DIAS_SEMANA, Aluno, Curso, Matricula, Turma, Usuario

MESES = list(enumerate(
    ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho",
     "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"], start=1))


def campo_data():
    return forms.DateInput(format="%Y-%m-%d", attrs={"type": "date"})


def campo_hora():
    return forms.TimeInput(format="%H:%M", attrs={"type": "time"})


class AlunoForm(forms.ModelForm):
    # Aceita o CPF com pontuação; clean_cpf guarda só os dígitos.
    cpf = forms.CharField(label="CPF", max_length=14, required=False,
                          widget=forms.TextInput(attrs={"inputmode": "numeric"}))

    class Meta:
        model = Aluno
        fields = ["nome", "data_nascimento", "cpf", "telefone", "email",
                  "responsavel_nome", "responsavel_telefone", "observacoes", "ativo"]
        widgets = {"data_nascimento": campo_data(),
                   "observacoes": forms.Textarea(attrs={"rows": 3})}

    def clean_cpf(self):
        return re.sub(r"[.\-\s]", "", self.cleaned_data["cpf"]) or None

    def clean_data_nascimento(self):
        data = self.cleaned_data["data_nascimento"]
        if data > timezone.localdate():
            raise forms.ValidationError("A data de nascimento está no futuro.")
        return data

    def clean(self):
        dados = super().clean()
        nascimento = dados.get("data_nascimento")
        if nascimento and Aluno(data_nascimento=nascimento).idade < 18:
            for campo in ("responsavel_nome", "responsavel_telefone"):
                if not dados.get(campo) and campo not in self.errors:
                    self.add_error(campo, "Obrigatório para menores de 18 anos.")
        if (self.instance.pk and not dados.get("ativo")
                and self.instance.matriculas.filter(status=Matricula.Status.ATIVA).exists()):
            self.add_error("ativo", "Encerre as matrículas ativas antes de inativar o aluno.")
        return dados


class CursoForm(forms.ModelForm):
    class Meta:
        model = Curso
        fields = ["nome", "descricao", "carga_horaria", "ativo"]
        widgets = {"descricao": forms.Textarea(attrs={"rows": 3})}


class TurmaForm(forms.ModelForm):
    dias_semana = forms.TypedMultipleChoiceField(
        label="Dias da semana", choices=DIAS_SEMANA, coerce=int,
        widget=forms.CheckboxSelectMultiple)

    class Meta:
        model = Turma
        fields = ["curso", "nome", "professor", "sala", "dias_semana", "hora_inicio",
                  "hora_fim", "data_inicio", "data_fim", "vagas"]
        widgets = {"hora_inicio": campo_hora(), "hora_fim": campo_hora(),
                   "data_inicio": campo_data(), "data_fim": campo_data()}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["curso"].empty_label = "Selecione"
        self.fields["curso"].queryset = Curso.objects.filter(
            Q(ativo=True) | Q(pk=self.instance.curso_id))
        self.fields["professor"].empty_label = "Selecione"
        self.fields["professor"].queryset = Usuario.objects.filter(
            Q(is_active=True) | Q(pk=self.instance.professor_id))

    def clean_vagas(self):
        vagas = self.cleaned_data["vagas"]
        if self.instance.pk:
            ocupadas = self.instance.matriculas_ativas.count()
            if vagas < ocupadas:
                raise forms.ValidationError(f"A turma já tem {ocupadas} matrículas ativas.")
        return vagas


class MatriculaForm(forms.ModelForm):
    class Meta:
        model = Matricula
        fields = ["aluno", "turma", "data_matricula"]
        widgets = {"data_matricula": campo_data()}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["aluno"].empty_label = "Selecione"
        self.fields["turma"].empty_label = "Selecione"
        self.fields["aluno"].queryset = Aluno.objects.filter(ativo=True)
        self.fields["turma"].queryset = Turma.objects.filter(ativa=True).select_related("curso")

    def clean(self):
        dados = super().clean()
        aluno, turma, data = (dados.get(c) for c in ("aluno", "turma", "data_matricula"))
        if turma:
            ativas = turma.matriculas_ativas
            if aluno and ativas.filter(aluno=aluno).exists():
                self.add_error("aluno", "Este aluno já está matriculado nesta turma.")
            elif ativas.count() >= turma.vagas:
                self.add_error("turma", f"Turma lotada: as {turma.vagas} vagas estão ocupadas.")
            if data and turma.data_fim and data > turma.data_fim:
                self.add_error("data_matricula", "A turma termina antes desta data.")
        return dados


class EncerrarMatriculaForm(forms.ModelForm):
    class Meta:
        model = Matricula
        fields = ["status", "data_encerramento"]
        widgets = {"data_encerramento": campo_data()}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["status"].choices = [
            c for c in Matricula.Status.choices if c[0] != Matricula.Status.ATIVA]
        self.fields["data_encerramento"].required = True
        self.initial["data_encerramento"] = timezone.localdate()

    def clean_data_encerramento(self):
        data = self.cleaned_data["data_encerramento"]
        if data < self.instance.data_matricula:
            raise forms.ValidationError("Não pode ser antes da data da matrícula.")
        if data > max(timezone.localdate(), self.instance.data_matricula):
            raise forms.ValidationError("Não pode ser uma data futura.")
        return data


class NovoUsuarioForm(BaseUserCreationForm):
    class Meta:
        model = Usuario
        fields = ["first_name", "last_name", "username", "email", "papel"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["first_name"].required = True


class UsuarioForm(forms.ModelForm):
    nova_senha = forms.CharField(
        label="Nova senha", required=False, strip=False,
        widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}),
        help_text="Deixe em branco para manter a senha atual.")

    class Meta:
        model = Usuario
        fields = ["first_name", "last_name", "username", "email", "papel", "is_active"]
        labels = {"is_active": "Acesso liberado"}
        help_texts = {"is_active": "Desmarque para bloquear o login sem apagar o histórico."}

    def __init__(self, *args, editor, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["first_name"].required = True
        if editor == self.instance:
            # Evita que a pessoa se tranque para fora; a própria senha muda em "Minha senha".
            for campo in ("papel", "is_active", "nova_senha"):
                del self.fields[campo]

    def clean_nova_senha(self):
        senha = self.cleaned_data["nova_senha"]
        if senha:
            validate_password(senha, self.instance)
        return senha

    def save(self, commit=True):
        if self.cleaned_data.get("nova_senha"):
            self.instance.set_password(self.cleaned_data["nova_senha"])
        return super().save(commit)


class FiltroMapaForm(forms.Form):
    turma = forms.ModelChoiceField(queryset=Turma.objects.none(), empty_label="Selecione")
    mes = forms.TypedChoiceField(label="Mês", choices=MESES, coerce=int)
    ano = forms.IntegerField(min_value=2000, max_value=2100)

    def __init__(self, *args, turmas, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["turma"].queryset = turmas


class FiltroBaixaForm(forms.Form):
    limite = forms.IntegerField(label="Frequência abaixo de (%)", min_value=1, max_value=100,
                                initial=LIMITE_PADRAO)
    inicio = forms.DateField(label="De", required=False, widget=campo_data())
    fim = forms.DateField(label="Até", required=False, widget=campo_data())

    def clean(self):
        dados = super().clean()
        if dados.get("inicio") and dados.get("fim") and dados["fim"] < dados["inicio"]:
            self.add_error("fim", "Precisa ser depois da data inicial.")
        return dados
