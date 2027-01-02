package br.com.cca.gestao.anoletivo.api;

import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.valor.Datas;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AnosController {
  /** Na alteração, vale o ano do endereço. */
  record Ano(@NotNull Integer ano, @NotNull String inicio, @NotNull String fim) {}

  private final AnosLetivos anos;

  AnosController(AnosLetivos anos) {
    this.anos = anos;
  }

  @Exige("turmas:ver")
  @GetMapping("/api/anos")
  List<AnosLetivos.Visto> listar() {
    return anos.listar();
  }

  @Exige("ano:editar")
  @PostMapping("/api/anos")
  AnosLetivos.Visto criar(@Valid @RequestBody Ano a) {
    return anos.criar(a.ano(), Datas.obrigatoria(a.inicio()), Datas.obrigatoria(a.fim()));
  }

  @Exige("ano:editar")
  @PutMapping("/api/anos/{ano}")
  AnosLetivos.Visto alterar(@PathVariable int ano, @Valid @RequestBody Ano a) {
    return anos.alterar(ano, Datas.obrigatoria(a.inicio()), Datas.obrigatoria(a.fim()));
  }
}
