package br.com.cca.gestao.compartilhado.auditoria;

import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityManagerFactory;
import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import org.hibernate.collection.spi.PersistentCollection;
import org.hibernate.engine.spi.SessionFactoryImplementor;
import org.hibernate.event.service.spi.EventListenerRegistry;
import org.hibernate.event.spi.EventType;
import org.hibernate.event.spi.PostDeleteEvent;
import org.hibernate.event.spi.PostDeleteEventListener;
import org.hibernate.event.spi.PostInsertEvent;
import org.hibernate.event.spi.PostInsertEventListener;
import org.hibernate.event.spi.PostUpdateEvent;
import org.hibernate.event.spi.PostUpdateEventListener;
import org.hibernate.persister.entity.EntityPersister;
import org.springframework.stereotype.Component;

/** Audita toda gravação de entidade. Nenhum módulo precisa lembrar de registrar. */
@Component
class OuvinteDoBanco
    implements PostInsertEventListener, PostUpdateEventListener, PostDeleteEventListener {
  private final transient EntityManagerFactory fabrica;
  private final transient Auditoria auditoria;

  OuvinteDoBanco(EntityManagerFactory fabrica, Auditoria auditoria) {
    this.fabrica = fabrica;
    this.auditoria = auditoria;
  }

  @PostConstruct
  void ligar() {
    EventListenerRegistry eventos =
        fabrica
            .unwrap(SessionFactoryImplementor.class)
            .getServiceRegistry()
            .requireService(EventListenerRegistry.class);
    eventos.appendListeners(EventType.POST_INSERT, this);
    eventos.appendListeners(EventType.POST_UPDATE, this);
    eventos.appendListeners(EventType.POST_DELETE, this);
  }

  @Override
  public void onPostInsert(PostInsertEvent e) {
    simples(Auditoria.Acao.CRIOU, e.getEntity());
  }

  @Override
  public void onPostDelete(PostDeleteEvent e) {
    simples(Auditoria.Acao.EXCLUIU, e.getEntity());
  }

  @Override
  public void onPostUpdate(PostUpdateEvent e) {
    if (!(e.getEntity() instanceof Auditavel a)) return;
    if (e.getOldState() == null)
      throw new IllegalStateException("alteração sem o valor anterior não pode ser auditada");
    List<CampoAuditado> campos = new ArrayList<>();
    String[] nomes = e.getPersister().getPropertyNames();
    for (int i = 0; i < nomes.length; i++) {
      CampoAuditado c =
          Comparador.comparar(
              campo(e.getEntity(), nomes[i]),
              comoEstavaNoBanco(e.getOldState()[i]),
              comoEstaAgora(e.getState()[i]));
      if (c != null) campos.add(c);
    }
    if (!campos.isEmpty()) auditoria.registrar(Auditoria.Acao.ALTEROU, a.registro(), campos);
  }

  @Override
  public boolean requiresPostCommitHandling(EntityPersister persister) {
    return false;
  }

  /** Na criação e na exclusão basta o registro; os campos estão nele ou deixaram de existir. */
  private void simples(Auditoria.Acao acao, Object entidade) {
    if (entidade instanceof Auditavel a) auditoria.registrar(acao, a.registro(), List.of());
  }

  /** A lista é o mesmo objeto antes e depois; o que veio do banco fica na cópia do Hibernate. */
  private static Object comoEstavaNoBanco(Object v) {
    if (!(v instanceof PersistentCollection<?> c)) return v;
    // Lista que ninguém leu não mudou: não vale uma consulta só para dizer isso.
    if (!c.wasInitialized()) return c;
    return c.getStoredSnapshot() instanceof Collection<?> l ? new ArrayList<>(l) : List.of();
  }

  private static Object comoEstaAgora(Object v) {
    return v instanceof PersistentCollection<?> c
            && c.wasInitialized()
            && v instanceof Collection<?> l
        ? new ArrayList<>(l)
        : v;
  }

  private static Field campo(Object entidade, String nome) {
    try {
      return entidade.getClass().getDeclaredField(nome);
    } catch (NoSuchFieldException e) {
      throw new IllegalStateException(e);
    }
  }
}
