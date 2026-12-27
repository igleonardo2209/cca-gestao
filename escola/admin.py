from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Aluno, Aula, Curso, Matricula, Presenca, Turma, Usuario


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
    list_display = ["username", "first_name", "papel", "is_active"]
    fieldsets = UserAdmin.fieldsets + (("Escola", {"fields": ["papel"]}),)


admin.site.register([Aluno, Curso, Turma, Matricula, Aula, Presenca])
