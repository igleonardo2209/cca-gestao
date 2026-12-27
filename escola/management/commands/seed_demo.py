import random
from datetime import date, time, timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from escola.models import Aluno, Aula, Curso, Matricula, Presenca, Turma, Usuario

SENHA = "demo-cca-2026"


class Command(BaseCommand):
    help = "Cria dados fictícios para experimentar o sistema (só em desenvolvimento)."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Os dados de demonstração têm senha conhecida: só com CCA_DEBUG=1.")
        if Usuario.objects.exists() or Aluno.objects.exists():
            raise CommandError("O banco já tem dados. Use um banco vazio.")
        sorteio = random.Random(7)
        hoje = timezone.localdate()
        P = Usuario.Papel
        pessoas = [
            Usuario.objects.create_user(login, password=SENHA, first_name=nome,
                                        last_name=sobrenome, papel=papel)
            for login, nome, sobrenome, papel in [
                ("gestao", "Helena", "Prado", P.GESTAO),
                ("secretaria", "Marcos", "Teles", P.SECRETARIA),
                ("prof.ana", "Ana", "Figueira", P.PROFESSOR),
                ("prof.rui", "Rui", "Camargo", P.PROFESSOR)]]
        ana, rui = pessoas[2:]
        cursos = [Curso.objects.create(nome=n, carga_horaria=h)
                  for n, h in [("Inglês", 80), ("Violão", 40), ("Informática", 60)]]
        inicio = hoje - timedelta(days=60)
        turmas = [
            Turma.objects.create(curso=c, nome=n, professor=p, sala=s, dias_semana=d,
                                 hora_inicio=time(h), hora_fim=time(h + 1, 30),
                                 data_inicio=inicio, vagas=v)
            for c, n, p, s, d, h, v in [
                (cursos[0], "Básico A", ana, "Sala 1", [0, 2, 4], 9, 12),
                (cursos[0], "Intermediário", ana, "Sala 1", [1, 3, 5], 14, 10),
                (cursos[1], "Iniciantes", rui, "Sala 3", [1, 3, 6], 16, 8),
                (cursos[2], "Noturna", rui, "Laboratório", [0, 2, 6], 19, 15)]]
        nomes = ["Alice", "Bento", "Caio", "Débora", "Érica", "Fábio", "Gabriela", "Heitor",
                 "Isis", "João", "Karina", "Lucas", "Mirela", "Nathan", "Olívia", "Paulo",
                 "Quésia", "Rafael", "Sílvia", "Tomás", "Úrsula", "Vítor", "Wesley", "Yasmin"]
        sobrenomes = ["Almeida", "Barros", "Cunha", "Duarte", "Esteves", "Farias"]
        for i, nome in enumerate(nomes):
            ano = hoje.year - sorteio.randint(9, 40)
            menor = hoje.year - ano <= 18
            aluno = Aluno.objects.create(
                nome=f"{nome} {sobrenomes[i % 6]}", telefone=f"(11) 90000-{i:04d}",
                data_nascimento=date(ano, sorteio.randint(1, 12), sorteio.randint(1, 28)),
                responsavel_nome=f"Responsável de {nome}" if menor else "",
                responsavel_telefone=f"(11) 90000-1{i:03d}" if menor else "")
            for turma in sorteio.sample(turmas, 2 if i % 4 == 0 else 1):
                if turma.matriculas.count() < turma.vagas:
                    Matricula.objects.create(aluno=aluno, turma=turma, data_matricula=inicio)
        for turma in turmas:
            matriculas = [(m, sorteio.choice([.95, .9, .9, .85, .6]))
                          for m in turma.matriculas.all()]
            for n in range(60):
                dia = inicio + timedelta(days=n)
                if turma.tem_aula_em(dia):
                    aula = Aula.objects.create(turma=turma, data=dia,
                                               registrada_por=turma.professor)
                    Presenca.objects.bulk_create(
                        Presenca(aula=aula, matricula=m,
                                 status="P" if sorteio.random() < chance
                                 else sorteio.choice("FFFJ"))
                        for m, chance in matriculas)
        self.stdout.write(self.style.SUCCESS(
            f"Pronto. Usuários: {', '.join(p.username for p in pessoas)}. Senha: {SENHA}"))
