from django.contrib.auth import views as auth
from django.urls import path, reverse_lazy

from . import views as v

urlpatterns = [
    path("entrar/", auth.LoginView.as_view(template_name="escola/login.html",
                                          redirect_authenticated_user=True), name="login"),
    path("sair/", auth.LogoutView.as_view(), name="logout"),
    path("minha-senha/", v.MinhaSenha.as_view(success_url=reverse_lazy("painel")), name="senha"),
    path("", v.painel, name="painel"),
    path("alunos/", v.alunos, name="alunos"),
    path("alunos/novo/", v.aluno_form, name="aluno_novo"),
    path("alunos/<int:pk>/", v.aluno, name="aluno"),
    path("alunos/<int:pk>/editar/", v.aluno_form, name="aluno_editar"),
    path("cursos/", v.cursos, name="cursos"),
    path("cursos/novo/", v.curso_form, name="curso_novo"),
    path("cursos/<int:pk>/editar/", v.curso_form, name="curso_editar"),
    path("turmas/", v.turmas, name="turmas"),
    path("turmas/nova/", v.turma_form, name="turma_nova"),
    path("turmas/<int:pk>/", v.turma, name="turma"),
    path("turmas/<int:pk>/editar/", v.turma_form, name="turma_editar"),
    path("turmas/<int:pk>/encerrar/", v.turma_encerrar, name="turma_encerrar"),
    path("turmas/<int:pk>/chamada/", v.chamada, name="chamada"),
    path("chamadas/<int:pk>/excluir/", v.chamada_excluir, name="chamada_excluir"),
    path("matriculas/nova/", v.matricula_nova, name="matricula_nova"),
    path("matriculas/<int:pk>/encerrar/", v.matricula_encerrar, name="matricula_encerrar"),
    path("relatorios/", v.relatorio_mapa, name="relatorio_mapa"),
    path("relatorios/baixa-frequencia/", v.relatorio_baixa, name="relatorio_baixa"),
    path("relatorios/matriculas/", v.relatorio_matriculas, name="relatorio_matriculas"),
    path("equipe/", v.equipe, name="equipe"),
    path("equipe/nova-pessoa/", v.usuario_novo, name="usuario_novo"),
    path("equipe/<int:pk>/editar/", v.usuario_editar, name="usuario_editar"),
]
