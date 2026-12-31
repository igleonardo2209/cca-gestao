package br.com.cca.gestao.backups.api;

import br.com.cca.gestao.backups.aplicacao.Backups;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/backups")
class BackupsController {
  private static final String VER = "seguranca:ver";

  private final Backups backups;

  BackupsController(Backups backups) {
    this.backups = backups;
  }

  @Exige(VER)
  @GetMapping
  Backups.Painel painel() {
    return backups.painel();
  }

  @Exige(VER)
  @PostMapping
  Backups.Painel fazer() {
    return backups.fazerAgora();
  }
}
