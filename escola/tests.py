from datetime import date, time, timedelta

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from .models import Aluno, Aula, Curso, Matricula, Presenca, Turma, Usuario


class Base(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.hoje = timezone.localdate()
        cls.inicio = cls.hoje - timedelta(days=30)
        novo = Usuario.objects.create_user
        cls.gestor = novo("gestor", password="x", first_name="Gê", papel="gestao")
        cls.sec = novo("sec", password="x", first_name="Sé", papel="secretaria")
        cls.prof = novo("prof", password="x", first_name="Pro", papel="professor")
        cls.outro = novo("outro", password="x", first_name="Out", papel="professor")
        cls.curso = Curso.objects.create(nome="Inglês")
        cls.turma = cls.nova_turma("A", cls.prof)
        cls.aluno = cls.novo_aluno("Érica Souza")
        cls.mat = Matricula.objects.create(aluno=cls.aluno, turma=cls.turma,
                                           data_matricula=cls.inicio)

    @classmethod
    def nova_turma(cls, nome, prof, vagas=2):
        return Turma.objects.create(
            curso=cls.curso, nome=nome, professor=prof, dias_semana=list(range(7)),
            hora_inicio=time(9), hora_fim=time(10), data_inicio=cls.inicio, vagas=vagas)

    @staticmethod
    def novo_aluno(nome):
        return Aluno.objects.create(nome=nome, data_nascimento=date(1990, 1, 1),
                                    telefone="11 98888-7777")

    def url(self, nome, *args):
        return reverse(nome, args=args)

    def chamar(self, data, status, **extra):
        return self.client.post(self.url("chamada", self.turma.pk),
                                {"data": data, f"m{self.mat.pk}": status, **extra})


class AcessoTest(Base):
    def test_tudo_exige_login(self):
        for nome in ("painel", "alunos", "turmas", "relatorio_mapa", "equipe"):
            self.assertRedirects(self.client.get(self.url(nome)),
                                 f"{self.url('login')}?next={self.url(nome)}")

    def test_todas_as_telas_abrem_para_gestao(self):
        self.client.force_login(self.gestor)
        aula = Aula.objects.create(turma=self.turma, data=self.hoje, registrada_por=self.prof)
        Presenca.objects.create(aula=aula, matricula=self.mat, status="F")
        for nome, *args in [
            ("painel",), ("alunos",), ("aluno_novo",), ("aluno", self.aluno.pk),
            ("aluno_editar", self.aluno.pk), ("cursos",), ("curso_novo",),
            ("curso_editar", self.curso.pk), ("turmas",), ("turma_nova",),
            ("turma", self.turma.pk), ("turma_editar", self.turma.pk),
            ("chamada", self.turma.pk), ("matricula_nova",), ("matricula_encerrar", self.mat.pk),
            ("relatorio_mapa",), ("relatorio_baixa",), ("relatorio_matriculas",), ("equipe",),
            ("usuario_novo",), ("usuario_editar", self.sec.pk), ("senha",),
        ]:
            with self.subTest(nome):
                self.assertEqual(self.client.get(self.url(nome, *args)).status_code, 200)

    def test_professor_so_ve_as_proprias_turmas(self):
        self.client.force_login(self.outro)
        for nome in ("turma", "chamada"):
            self.assertEqual(self.client.get(self.url(nome, self.turma.pk)).status_code, 404)
        self.assertEqual(self.chamar(self.hoje, "P").status_code, 404)
        self.assertNotContains(self.client.get(self.url("turmas")), self.turma.nome + "</a>")
        r = self.client.get(self.url("relatorio_mapa"),
                            {"turma": self.turma.pk, "mes": 1, "ano": 2026})
        self.assertNotIn("linhas", r.context)

    def test_professor_nao_acessa_cadastros(self):
        self.client.force_login(self.prof)
        for nome, *args in [("alunos",), ("aluno", self.aluno.pk), ("turma_nova",),
                            ("matricula_nova",), ("relatorio_matriculas",), ("equipe",)]:
            with self.subTest(nome):
                self.assertEqual(self.client.get(self.url(nome, *args)).status_code, 403)

    def test_secretaria_nao_gerencia_equipe(self):
        self.client.force_login(self.sec)
        self.assertEqual(self.client.get(self.url("usuario_novo")).status_code, 403)
        self.assertEqual(self.client.get(self.url("alunos")).status_code, 200)

    def test_gestao_nao_alcanca_superusuario(self):
        root = Usuario.objects.create_superuser("root", password="x")
        self.client.force_login(self.gestor)
        self.assertEqual(self.client.get(self.url("usuario_editar", root.pk)).status_code, 404)


class CadastroTest(Base):
    def setUp(self):
        self.client.force_login(self.sec)

    def test_busca_sem_acento(self):
        self.assertContains(self.client.get(self.url("alunos"), {"q": "erica"}), "Érica Souza")

    def test_listas_em_ordem_alfabetica(self):
        for nome in ("Zeca", "Ana"):
            Matricula.objects.create(aluno=self.novo_aluno(nome), turma=self.turma)
        ordem = ["Ana", "Érica Souza", "Zeca"]
        r = self.client.get(self.url("alunos"))
        self.assertEqual([a.nome for a in r.context["pagina"]], ordem)
        r = self.client.get(self.url("turma", self.turma.pk))
        self.assertEqual([m.aluno.nome for m in r.context["ativas"]], ordem)

    def test_menor_exige_responsavel_e_cpf_e_validado(self):
        dados = {"nome": "Bia", "ativo": "on", "cpf": "111.111.111-11",
                 "data_nascimento": self.hoje - timedelta(days=3650)}
        form = self.client.post(self.url("aluno_novo"), dados).context["form"]
        self.assertEqual(set(form.errors), {"responsavel_nome", "responsavel_telefone", "cpf"})
        dados.update(cpf="529.982.247-25", responsavel_nome="Rô", responsavel_telefone="11 9")
        self.assertEqual(self.client.post(self.url("aluno_novo"), dados).status_code, 302)
        self.assertEqual(Aluno.objects.get(nome="Bia").cpf, "52998224725")

    def test_matricula_respeita_vagas_e_duplicidade(self):
        def matricular(aluno):
            return self.client.post(self.url("matricula_nova"), {
                "aluno": aluno.pk, "turma": self.turma.pk, "data_matricula": self.hoje})
        self.assertIn("aluno", matricular(self.aluno).context["form"].errors)
        self.assertEqual(matricular(self.novo_aluno("Caio")).status_code, 302)
        self.assertIn("turma", matricular(self.novo_aluno("Davi")).context["form"].errors)

    def test_encerrar_matricula_libera_vaga_e_inativacao(self):
        dados = {"nome": "Érica Souza", "data_nascimento": "1990-01-01"}
        editar = self.url("aluno_editar", self.aluno.pk)
        self.assertIn("ativo", self.client.post(editar, dados).context["form"].errors)
        self.client.post(self.url("matricula_encerrar", self.mat.pk),
                         {"status": "cancelada", "data_encerramento": self.hoje})
        self.assertEqual(self.turma.matriculas_ativas.count(), 0)
        self.assertEqual(self.client.post(editar, dados).status_code, 302)

    def test_encerrar_turma_conclui_matriculas(self):
        self.client.post(self.url("turma_encerrar", self.turma.pk))
        self.mat.refresh_from_db()
        self.assertEqual((self.mat.status, self.mat.data_encerramento), ("concluida", self.hoje))
        self.chamar(self.hoje, "P")
        self.assertFalse(Aula.objects.exists())

    def test_criar_turma(self):
        r = self.client.post(self.url("turma_nova"), {
            "curso": self.curso.pk, "nome": "B", "professor": self.prof.pk, "sala": "",
            "dias_semana": ["0", "2"], "hora_inicio": "09:00", "hora_fim": "10:00",
            "data_inicio": "2026-01-05", "data_fim": "", "vagas": 10})
        self.assertEqual(r.status_code, 302)
        self.assertEqual(Turma.objects.get(nome="B").dias_semana, [0, 2])


class FrequenciaTest(Base):
    def setUp(self):
        self.client.force_login(self.prof)

    def test_salvar_e_corrigir_chamada(self):
        self.assertEqual(self.chamar(self.hoje, "F", conteudo="Verbos").status_code, 302)
        self.chamar(self.hoje, "J")
        self.assertEqual(Aula.objects.count(), 1)
        self.assertEqual(Presenca.objects.get().status, "J")

    def test_recusa_datas_invalidas(self):
        for data in (self.hoje + timedelta(days=1), self.inicio - timedelta(days=1),
                     "2026-02-31", "abc"):
            with self.subTest(data=data):
                self.assertEqual(self.chamar(data, "P").status_code, 200)
        self.assertFalse(Aula.objects.exists())

    def test_so_aparece_quem_estava_matriculado_no_dia(self):
        Matricula.objects.create(aluno=self.novo_aluno("Novato"), turma=self.turma,
                                 data_matricula=self.hoje)
        def nomes(data):
            r = self.client.get(self.url("chamada", self.turma.pk), {"data": data})
            return [m.aluno.nome for m in r.context["matriculas"]]
        self.assertEqual(nomes(self.hoje), ["Érica Souza", "Novato"])
        self.assertEqual(nomes(self.hoje - timedelta(days=1)), ["Érica Souza"])

    def test_percentual_ignora_justificada_e_gera_alerta(self):
        for n, status in enumerate("PFFJ"):
            self.chamar(self.hoje - timedelta(days=n), status)
        r = self.client.get(self.url("relatorio_baixa"))
        self.assertEqual([m.percentual for m in r.context["linhas"]], [33.3])
        self.assertNotContains(r, "98888")
        r = self.client.get(self.url("relatorio_baixa"), {"limite": 75, "inicio": self.hoje})
        self.assertEqual(r.context["linhas"], [])

    def test_mapa_e_planilha(self):
        self.chamar(self.hoje, "P")
        self.aluno.nome = "=SOMA(A1)"
        self.aluno.save()
        filtro = {"turma": self.turma.pk, "mes": self.hoje.month, "ano": self.hoje.year}
        r = self.client.get(self.url("relatorio_mapa"), filtro)
        self.assertEqual(r.context["linhas"][0].marcas, ["P"])
        r = self.client.get(self.url("relatorio_mapa"), {**filtro, "formato": "csv"})
        self.assertIn("'=SOMA(A1);P;1;0;0;100,0", r.content.decode("utf-8-sig"))

    def test_excluir_chamada_de_outro_professor(self):
        self.chamar(self.hoje, "P")
        aula = Aula.objects.get()
        self.client.force_login(self.outro)
        self.assertEqual(self.client.post(self.url("chamada_excluir", aula.pk)).status_code, 404)
        self.client.force_login(self.prof)
        self.client.post(self.url("chamada_excluir", aula.pk))
        self.assertFalse(Aula.objects.exists())
