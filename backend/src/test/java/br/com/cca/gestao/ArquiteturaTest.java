package br.com.cca.gestao;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition;

@AnalyzeClasses(
    packages = "br.com.cca.gestao",
    importOptions = ImportOption.DoNotIncludeTests.class)
class ArquiteturaTest {
  private static final String RAIZ = "br.com.cca.gestao.";

  @ArchTest
  static final ArchRule dominioNaoConheceWebNemBanco =
      noClasses()
          .that()
          .resideInAPackage("..dominio..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage(
              "..api..",
              "..infra..",
              "..aplicacao..",
              "org.springframework..",
              "jakarta.servlet..");

  @ArchTest
  static final ArchRule rotaNaoAcessaRepositorio =
      noClasses()
          .that()
          .haveSimpleNameEndingWith("Controller")
          .should()
          .dependOnClassesThat()
          .resideInAPackage("..infra..");

  @ArchTest
  static final ArchRule aplicacaoNaoConheceWeb =
      noClasses()
          .that()
          .resideInAnyPackage("..aplicacao..", "..infra..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("..api..", "org.springframework.web..", "org.springframework.http..");

  @ArchTest
  static final ArchRule entidadeNaoSaiPelaRota =
      noClasses()
          .that()
          .resideInAPackage("..api..")
          .should()
          .dependOnClassesThat()
          .areAnnotatedWith("jakarta.persistence.Entity");

  @ArchTest
  static final ArchRule modulosSemCiclo =
      slices().matching(RAIZ + "(*)..").should().beFreeOfCycles();

  /** Um módulo só usa de outro o que está em {@code aplicacao}. */
  @ArchTest
  static final ArchRule portaDosModulos =
      ArchRuleDefinition.classes()
          .should(
              new ArchCondition<JavaClass>("usar só a porta dos outros módulos") {
                @Override
                public void check(JavaClass c, ConditionEvents eventos) {
                  c.getDirectDependenciesFromSelf()
                      .forEach(d -> {
                        String[] de = partes(c);
                        String[] para = partes(d.getTargetClass());
                        boolean outro =
                            para.length > 1
                                && !para[0].equals("compartilhado")
                                && !para[0].equals(de[0]);
                        if (outro && !para[1].equals("aplicacao"))
                          eventos.add(SimpleConditionEvent.violated(c, d.getDescription()));
                      });
                }
              });

  private static String[] partes(JavaClass c) {
    String p = c.getPackageName() + ".";
    return p.startsWith(RAIZ) ? p.substring(RAIZ.length()).split("\\.") : new String[] {""};
  }
}
