const T = (exports.T = {});
const conf = (f) => (v) => f.tocar('botao', v, '[role=alertdialog]');
const D = '[role=dialog]';
const PAG = [
  '/dashboard',
  '/alunos/em-risco',
  '/aniversariantes',
  '/mural',
  '/paineis',
  '/champions',
  '/champions/lancar',
  '/conversation-club',
  '/conversation-club/1',
  '/thematic-class',
  '/calendario',
  '/calendario?visao=semana',
  '/calendario?visao=lista',
  '/calendario/evento/22',
  '/calendario/novo',
  '/materiais',
  '/materiais/1',
  '/materiais/novo',
  '/conta',
  '/alunos',
  '/alunos/1',
  '/alunos/2/editar',
  '/alunos/novo',
  '/alunos/responsaveis',
  '/alunos/responsaveis/1',
  '/alunos/importacao',
  '/professores',
  '/professores/1',
  '/professores/1/editar',
  '/funcionarios/novo',
  '/turmas',
  '/turmas/1',
  '/turmas/1/editar',
  '/horarios',
  '/frequencia',
  '/frequencia/3',
  '/frequencia/reposicoes',
  '/frequencia/1/2027-03-10',
  '/avaliacoes',
  '/avaliacoes/1',
  '/avaliacoes/1/1',
  '/avaliacoes/ano-letivo',
  '/avaliacoes/1/boletim/7',
  '/planejamento',
  '/planejamento/1/2027-03-10',
  '/seguranca',
  '/seguranca/auditoria',
  '/seguranca/acessos',
  '/seguranca/sessoes',
  '/seguranca/backups',
  '/seguranca/lgpd',
  '/seguranca/lgpd/novo',
  '/nada',
];
for (const tema of ['claro', 'escuro'])
  for (let i = 0; i < PAG.length; i += 9)
    T[`páginas ${tema} ${i / 9 + 1}`] = async (f) => {
      await f.entrar('Direção');
      if (tema === 'escuro') await f.tocar('botao', 'Usar tema escuro');
      for (const p of PAG.slice(i, i + 9)) {
        await f.ir(p);
        await f.ok(tema + ' ' + p);
        if (tema === 'claro') await f.foto('p' + p.replace(/\//g, '-'));
      }
    };
T['depois de entrar, abre sempre no dashboard'] = async (f) => {
  await f.ir('/turmas');
  await f.tocar('botao', 'Direção');
  await f.achar('titulo', /^(Bom dia|Boa tarde|Boa noite), /);
  if (!(await f.d.executeScript('return location.pathname')).endsWith('/dashboard'))
    throw new Error('não abriu no dashboard');
};

T['login, senha errada, bloqueio e menu'] = async (f) => {
  await f.ir('/entrar');
  await f.ok('login');
  await f.tocar('botao', 'Español');
  await f.achar('titulo', 'Iniciar sesión');
  await f.tocar('botao', 'Português');
  await f.tocar('botao', 'Usar tema escuro');
  await f.espera(300);
  await f.ok('login escuro');
  await f.foto('login-escuro');
  await f.tocar('botao', 'Usar tema claro');
  await f.escrever('E-mail ou usuário', 'professor@demo.example');
  await f.escrever('Senha', 'errada');
  for (let i = 0; i < 5; i++) {
    await f.tocar('botao', 'Entrar');
    await f.espera(500);
  }
  await f.achar('texto', /Conta bloqueada/);
  await f.entrar('Direção');
  await f.tocar('botao', 'Abrir menu');
  await f.espera(400);
  await f.ok('menu aberto');
  await f.foto('menu');
  await f.tocar('link', 'Turmas', 'nav');
  await f.achar('titulo', 'Turmas');
};
T['conta: idioma, tema, tamanho'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/conta');
  await f.tocar('campo', 'English');
  await f.achar('titulo', 'My account');
  await f.tocar('campo', 'Dark');
  await f.tocar('campo', '125%');
  await f.espera(600);
  await f.ir('/conta');
  await f.achar('titulo', 'My account');
  await f.ok('conta 125% escuro');
  for (const p of ['/frequencia/1/2027-03-10', '/turmas/1', '/horarios', '/alunos/1']) {
    await f.ir(p);
    await f.ok('125% ' + p);
  }
  await f.foto('grande');
};
T['livro: valores próprios em cada prova'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/materiais/1');
  await f.escrever('Quantidade de unidades', '4');
  await f.tocar('texto', 'Cada prova tem seus próprios valores');
  await f.achar('grupo', 'Unidade 3-4');
  const campos = await f.d.executeScript(
    `return [...document.querySelectorAll('[role=group][aria-label="Unidade 3-4"] input')]`,
  );
  // Escrita, mínimo da escrita e oral: 25/16/25 passam a 40/24/10.
  for (const [i, v] of [
    [0, '40'],
    [1, '24'],
    [2, '10'],
  ]) {
    await campos[i].clear();
    await campos[i].sendKeys(v);
  }
  await f.ok('livro com valores por prova');
  await f.foto('livro-prova');
  await f.tocar('botao', 'Salvar e ativar avaliação');
  await conf(f)('Salvar e ativar avaliação');
  await f.achar('texto', 'Avaliação em uso, versão 2');
};
T['livro: criar e ativar avaliação'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/materiais/novo');
  await f.escrever('Livro', 'Livro Safari');
  await f.escrever('Coleção', 'Safari');
  await f.escolher('Idioma', 'Espanhol', 'form');
  await f.escrever('Quantidade de unidades', '10');
  await f.escrever('Unidades por prova', '4');
  await f.achar('texto', /1-4, 5-8, 9-10/);
  for (const [n, nome, pontos] of [
    [1, 'Escrita', '60'],
    [2, 'Oral', '40'],
  ]) {
    await f.tocar('botao', 'Adicionar critério');
    await f.achar('grupo', 'Critério ' + n);
    const g = await f.d.executeScript(
      `const g=[...document.querySelectorAll('[role=group],fieldset')].filter(e=>(e.getAttribute('aria-label')||e.textContent).trim().startsWith('Critério ')||(e.getAttribute('aria-labelledby')&&document.getElementById(e.getAttribute('aria-labelledby'))?.textContent.trim().startsWith('Critério ')));return [...g[arguments[0]].querySelectorAll('input')]`,
      n - 1,
    );
    await g[0].sendKeys(nome);
    await g[1].sendKeys(pontos);
  }
  await f.ok('livro novo');
  await f.foto('livro');
  await f.tocar('botao', 'Salvar e ativar avaliação');
  await conf(f)('Salvar e ativar avaliação');
  await f.achar('texto', 'Avaliação em uso, versão 1');
};
T['aluno menor com responsável, máscara e busca'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/alunos/novo');
  await f.tocar('botao', 'Salvar aluno');
  await f.conta('texto', 'Preencha este campo.', 2);
  await f.escrever('Nome completo', 'Lara Exemplo');
  await f.escrever('Data de nascimento', '2017-01-15');
  await f.escrever('CPF', '12345678900');
  if ((await (await f.achar('campo', 'CPF')).getAttribute('value')) !== '123.456.789-00')
    throw Error('máscara do CPF');
  await f.escrever('CPF', ' ');
  await (await f.achar('campo', 'CPF')).clear();
  await f.tocar('botao', 'Adicionar responsável novo');
  const G = 'fieldset,[role=group]';
  await f.escrever('Nome completo', 'Rosa Exemplo', G);
  await f.escrever('Telefone', '11900001234', G);
  await f.escolher('Parentesco', 'Mãe', G);
  await f.ok('aluno com responsável');
  await f.tocar('botao', 'Salvar aluno');
  await f.achar('titulo', 'Lara Exemplo');
  await f.ir('/alunos?visao=lista');
  await f.escrever('Buscar', '11900001234');
  await f.conta('linha', null, 1);
};
T['alunos em cartões e ficha'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/alunos');
  await f.achar('texto', 'Resultados: 24');
  await f.ok('alunos em cartões');
  await f.foto('alunos-cartoes');
  await f.escrever('Buscar', 'ana clara');
  await f.achar('texto', 'Resultados: 1');
  await f.tocar('link', 'Ana Clara Moura');
  await f.achar('titulo', 'Ana Clara Moura');
  await f.achar('texto', 'Frequência no ano');
  await f.ok('ficha do aluno');
  await f.foto('aluno-ficha');
};
T['professores e funcionários em cartões'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/professores');
  await f.achar('texto', 'Resultados: 3');
  await f.ok('professores em cartões');
  await f.foto('professores-cartoes');
  await f.tocar('link', /Peru/);
  await f.achar('titulo', /Peru/);
  await f.ok('turma aberta pelo cartão do professor');
  await f.ir('/professores');
  await f.tocar('link', 'Renata Vilar');
  await f.achar('titulo', 'Renata Vilar');
  await f.ok('ficha do professor');
  await f.ir('/funcionarios');
  await f.achar('texto', 'Resultados: 3');
  await f.ok('funcionários em cartões');
  await f.tocar('link', 'Lívia Rocha');
  await f.achar('titulo', 'Lívia Rocha');
};
T['aluno: desistência, retorno e nivelamento'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/alunos/1');
  await f.tocar('botao', 'Registrar desistência');
  await conf(f)('Registrar desistência');
  await f.tocar('botao', 'Reativar aluno');
  await conf(f)('Reativar aluno');
  await f.tocar('botao', 'Retomar: Inglês');
  await f.achar(D);
  await f.escolher('Nível identificado', 'B2', D);
  await f.escrever('Resultado', '82%', D);
  await f.escrever('Responsável pelo teste', 'Marcos', D);
  await f.ok('nivelamento');
  await f.foto('nivelamento');
  await f.tocar('botao', 'Salvar idioma', D);
  await f.achar('texto', /começou no livro Passages 1/);
};
T['planilha: modelo e importação'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/alunos/importacao');
  // O driver deste WebKit não informa downloads: confere o arquivo gerado e devolve o próprio modelo à tela.
  await f.d.executeScript(
    `const o=URL.createObjectURL;URL.createObjectURL=b=>{window.__b=b;return o.call(URL,b)};HTMLAnchorElement.prototype.click=function(){window.__nome=this.download}`,
  );
  await f.tocar('botao', 'Baixar planilha modelo');
  const fim = Date.now() + 9000;
  while (!(await f.d.executeScript('return window.__b&&__b.size>1000&&__nome')))
    if (Date.now() > fim) throw Error('modelo não gerado');
    else await f.espera(100);
  await f.d.executeScript(
    `const i=document.querySelector('input[type=file]'),t=new DataTransfer();t.items.add(new File([__b],'alunos.xlsx',{type:__b.type}));i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))`,
  );
  await f.achar('texto', /Prontos para importar: 1 de 1/);
  await f.ok('importação');
  await f.tocar('botao', /^Importar alunos/);
  await f.achar('texto', /Alunos importados: 1/);
};
T['professor: horário e atraso'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/professores/novo');
  await f.escrever('Nome completo', 'Nina Exemplo');
  await f.tocar('campo', 'Espanhol');
  await f.tocar('botao', 'Adicionar horário');
  await f.escolher('Dia', 'Sábado');
  await f.escrever('Início', '10:00');
  await f.escrever('Fim', '12:00');
  await f.ok('professor novo');
  await f.tocar('botao', 'Salvar cadastro');
  await f.achar('titulo', 'Cadastro salvo');
  await f.ok('aviso de acesso');
  await f.tocar('botao', 'Agora não');
  await f.achar('titulo', 'Nina Exemplo');
  await f.tocar('botao', 'Registrar ausência');
  await f.escolher('Tipo', 'Atraso', D);
  await f.escrever('Minutos de atraso', '15', D);
  await f.ok('ausência');
  await f.foto('ausencia');
  await f.tocar('botao', 'Registrar ausência', D);
  await f.achar('texto', /15 min/);
};
T['turma: cadastro, conflito e exceção'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/turmas/nova');
  await f.escrever('Nome da turma', 'Turma Safari');
  await f.escolher('Idioma', 'Inglês', 'form');
  await f.escolher('Livro', 'Interchange 3 (B1)');
  await f.escolher('Professor titular', 'Daniel Nunes');
  await f.escrever('Limite de alunos', '8');
  await f.escrever('Início', '15:00');
  await f.escrever('Fim', '16:00');
  await f.tocar('botao', 'Salvar turma');
  await f.achar('texto', /já dá aula em Colômbia/);
  await f.ok('conflito');
  await f.foto('conflito');
  await conf(f)('Autorizar exceção');
  await f.achar('titulo', 'Turma Safari');
};
T['turma: incluir, transferir e substituir'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/turmas/6');
  const nome = await f.d.executeScript(
    `return document.querySelector('.incluir select').options[1].text`,
  );
  await f.escolher('Aluno para incluir', nome.trim());
  await f.tocar('botao', 'Incluir na turma');
  await f.achar('titulo', 'Alunos (1)');
  await f.tocar('botao', /^Transferir: /);
  await f.achar('campo', 'Nova turma', D);
  const op = await f.d.executeScript(
    `return document.querySelector('[role=dialog] select').options[1].text`,
  );
  await f.escolher('Nova turma', op.trim(), D);
  await f.ok('transferir');
  await f.tocar('botao', 'Transferir', D);
  await f.achar('titulo', 'Alunos (0)');
  await f.ir('/turmas/3');
  await f.tocar('botao', 'Registrar substituição');
  await f.escolher('Professor substituto', 'Caio Mendonça', D);
  await f.escrever('Até', '2027-03-16', D);
  await f.escrever('Motivo', 'Consulta', D);
  await f.ok('substituição');
  await f.foto('substituicao');
  await f.tocar('botao', 'Registrar substituição', D);
  await conf(f)('Autorizar exceção');
  await f.achar('texto', 'Substituto hoje');
};
T['grade: filtro por professor'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/horarios');
  await f.tocar('botao', 'Por professor');
  await f.conta('main cca-cartao-aula a', null, 12);
  await f.ok('por professor');
  await f.tocar('botao', 'Por dia');
  await f.ok('por dia');
  await f.foto('horarios-dia');
  await f.tocar('botao', 'Semana');
  await f.ok('semana');
  await f.escolher('Professor', 'Caio Mendonça');
  await f.conta('main cca-cartao-aula a', null, 4);
  await f.tocar('main cca-cartao-aula a', null);
  await f.achar('titulo', /Colômbia|Jordânia|Argentina|Itália|Peru|Egito/);
};
T['próxima aula, chamada e correção'] = async (f) => {
  await f.entrar('Professor');
  await f.achar('texto', 'Hoje, 14:00–15:30');
  await f.ok('próxima aula');
  await f.foto('proxima');
  await f.tocar('link', 'Abrir aula');
  await f.tocar('botao', 'Salvar aula');
  await f.conta('texto', 'Marque a presença deste aluno.', 4);
  await f.tocar('botao', 'Marcar todos como presentes');
  // Espera o aluno: ao pedir correção, a lista só aparece na atualização seguinte da tela.
  const marca = (aluno, s) =>
    f.d
      .wait(
        () =>
          f.d.executeScript(
            `return [...document.querySelectorAll('.aluno')].find(x=>x.querySelector('strong').textContent.trim()===arguments[0])?.querySelectorAll('input[type=radio]')[arguments[1]] ?? null`,
            aluno,
            ['PRESENTE', 'AUSENTE'].indexOf(s),
          ),
        5000,
        `aluno na chamada: ${aluno}`,
      )
      .then(async (e) => {
        await f.d.executeScript(`arguments[0].scrollIntoView({block:'center'})`, e);
        await e.click();
      });
  await marca('Gabriela Souto', 'AUSENTE');
  await f.escrever('Conteúdo da aula', 'Unidade 3: rotina diária');
  await f.ok('chamada');
  await f.foto('chamada');
  await f.tocar('botao', 'Salvar aula');
  await f.achar('texto', 'Aula dada');
  await f.tocar('botao', 'Pedir correção');
  await marca('Gabriela Souto', 'PRESENTE');
  await f.tocar('botao', 'Enviar para a coordenação');
  await f.achar('texto', 'Aguardando a coordenação');
  await f.ok('aula dada');
  await f.trocar('Coordenação');
  await f.ir('/frequencia');
  await f.conta('cca-lista-correcoes li', null, 2);
  await f.tocar('botao', 'Aprovar', 'cca-lista-correcoes li');
  await f.conta('cca-lista-correcoes li', null, 1);
};
T['justificar falta e sair sem salvar'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/frequencia/1');
  await f.conta('main .linhas li', null, 7);
  const alvo = await f.d.executeScript(
    `const b=JSON.parse(localStorage.CCA_API_SIMULADA);return b.aulas.find(a=>a.turmaId===1&&a.presencas.some(p=>p.situacao==='AUSENTE')).data`,
  );
  await f.ir('/frequencia/1/' + alvo);
  await f.tocar('botao', /^Justificar falta: /);
  await f.escrever('Justificativa', 'Atestado', D);
  await f.tocar('botao', 'Justificar falta', D);
  await f.achar('texto', 'Falta justificada.');
  await f.ir('/turmas/1/editar');
  await f.escrever('Nome da turma', 'Outro');
  await f.tocar('link', 'Cancelar', 'form');
  await conf(f)('Cancelar');
  await f.achar('botao', 'Salvar turma');
};

for (const [nome, w, h] of [
  ['SE 320', 320, 568],
  ['Pro Max 440', 440, 956],
  ['deitado', 844, 390],
])
  for (const m of [0, 1])
    T[`tamanho ${nome} ${m + 1}`] = async (f) => {
      await f.entrar('Direção');
      await f.tamanho(w, h);
      for (const p of PAG.slice(m * 15, m * 15 + 15)) {
        await f.ir(p);
        await f.ok(nome + ' ' + p);
        if (
          [
            '/frequencia/1/2027-03-10',
            '/horarios',
            '/alunos/importacao',
            '/turmas/1/editar',
          ].includes(p)
        )
          await f.foto(nome + p.replace(/\//g, '-'));
      }
    };

T['notas: o professor divide os pontos'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/avaliacoes/5/5');
  await f.achar('texto', 'até 54');
  await f.ok('Espacio Joven com pontos fixos');
  await f.foto('espacio');
  await f.d.executeScript(`
    for (const [chave, texto] of Object.entries(localStorage)) {
      if (!texto.includes('"turmas":[')) continue;
      const banco = JSON.parse(texto);
      const turma = banco.turmas.find((t) => t.id === 5);
      turma.avaliacao.criterios.forEach((c, i) => (c.livre = i > 0));
      for (const linha of turma.avaliacao.porProva)
        for (const valor of linha.slice(1)) valor.pontos = null;
      const dela = banco.avaliacoes.filter((a) => a.turmaId === 5).map((a) => a.id);
      banco.notas = banco.notas.filter((n) => !dela.includes(n.avaliacaoId));
      localStorage.setItem(chave, JSON.stringify(banco));
    }
  `);
  await f.ir('/avaliacoes/5/1');
  await f.achar('titulo', 'Unidade 1');
  await f.escrever('Thematic Class', '30');
  await f.achar('texto', 'Faltam 12');
  await f.escrever('Libro de ejercicios', '12');
  await f.achar('texto', 'Total completo');
  await f.ok('divisão');
  await f.foto('divisao');
  await f.tocar('botao', 'Salvar divisão');
  await f.achar('texto', 'Divisão salva.');
  await f.achar('botao', 'Salvar notas');
  await f.ok('notas depois da divisão');
};
T['notas: lançar, recuperar e boletim'] = async (f) => {
  const campo = (aluno, i) =>
    f.d.executeScript(
      `return [...document.querySelectorAll('.aluno')].find(x=>x.querySelector('strong').textContent.trim()===arguments[0]).querySelectorAll('input')[arguments[1]]`,
      aluno,
      i,
    );
  await f.entrar('Professor');
  await f.ir('/avaliacoes/1');
  await f.tocar('link', 'Unidades 5-6');
  await f.achar('titulo', 'Unidades 5-6');
  await (await campo('Ana Clara Moura', 0)).sendKeys('30');
  await f.tocar('botao', 'Salvar notas');
  await f.achar('texto', 'De 0 a 25, até 2 casas.');
  await f.ok('nota inválida');
  for (const [i, v] of ['12,5', '20', '18', '14', '15'].entries()) {
    const e = await campo('Ana Clara Moura', i);
    await e.clear();
    await e.sendKeys(v);
  }
  await f.tocar('botao', 'Salvar notas');
  await f.achar('texto', 'Abaixo do mínimo em: Prova escrita');
  await f.ok('lançamento');
  await f.foto('lancamento');
  await f.tocar('botao', 'Lançar recuperação: Ana Clara Moura');
  await f.escrever('Nota da recuperação', '18,5', D);
  await f.ok('recuperação');
  await f.foto('recuperacao');
  await f.tocar('botao', 'Salvar recuperação', D);
  await f.achar('texto', /Recuperação 1: 18,5/);
  await f.tocar('botao', 'Editar: Workbook');
  await f.achar('campo', 'Nota máxima', D);
  await f.ok('avaliação');
  await f.foto('avaliacao');
  await f.tocar('botao', 'Cancelar', D);
  await f.ir('/avaliacoes/1/boletim/1');
  await f.achar('titulo', 'Boletim escolar');
  await f.escrever('Observação', 'Boa evolução.');
  await f.tocar('botao', 'Acrescentar observação');
  await f.conta('.folha .itens li', null, 1);
  await f.achar('texto', 'Assinatura da coordenação');
  await f.achar('texto', 'Assinatura dos pais ou responsáveis');
  await f.ok('boletim');
  await f.foto('boletim');
};

T['ano letivo: unidade inicial e fechamento'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/turmas/1');
  await f.tocar('botao', 'Unidade inicial: Ana Clara Moura');
  await f.achar('texto', /ficam opcionais/, D);
  await f.ok('unidade inicial');
  await f.foto('unidade-inicial');
  await f.tocar('botao', 'Salvar unidade', D);
  // Encurta o livro da turma para uma prova só, que já tem todas as notas.
  await f.d.executeScript(
    `const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA'));
     b.turmas[0].avaliacao.unidades = 2;
     localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));`,
  );
  await f.ir('/avaliacoes/1');
  await f.achar('texto', 'Resultado previsto');
  await f.ok('fechamento');
  await f.foto('fechamento');
  for (const acao of ['Finalizar notas', 'Concluir revisão', 'Confirmar resultado']) {
    await f.tocar('botao', acao);
    await f.achar('botao', acao, '[role=alertdialog]');
    await f.ok(acao);
    await f.tocar('botao', acao, '[role=alertdialog]');
  }
  await f.achar('texto', /Resultado confirmado/);
  await f.tocar('link', 'Interchange Intro (anterior)');
  await f.achar('texto', 'Resultado final');
  await f.ok('livro fechado');
  await f.foto('fechado');
  await f.tocar('botao', 'Reabrir notas');
  await f.escrever('Motivo', 'Nota trocada', D);
  await f.ok('reabrir');
  await f.foto('reabrir');
  await f.tocar('botao', 'Reabrir notas', D);
  await f.achar('texto', /Só coordenação e direção podem/);
  await f.ir('/turmas/1');
  await f.achar('texto', 'Livro atual');
  await f.ok('livros da turma');
  await f.foto('turma-livros');
  await f.ir('/avaliacoes/ano-letivo');
  await f.tocar('botao', 'Mudar datas');
  await f.achar('campo', 'Início das aulas', D);
  await f.ok('datas do ano');
  await f.foto('ano-letivo');
};

T['ano letivo: do Guess What para o Interchange'] = async (f) => {
  await f.entrar('Direção');
  await f.d.executeScript(
    `const b = JSON.parse(localStorage.getItem('CCA_API_SIMULADA'));
     b.turmas[0].avaliacao.unidades = 2;
     b.turmas[0].livroId = 11;
     localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(b));`,
  );
  await f.ir('/avaliacoes/1');
  for (const acao of ['Finalizar notas', 'Concluir revisão']) {
    await f.tocar('botao', acao);
    await f.tocar('botao', acao, '[role=alertdialog]');
  }
  await f.tocar('botao', 'Confirmar resultado');
  await f.achar('texto', 'O que acontece com a turma?');
  await f.d.executeScript(`document.querySelector('[role=dialog] .escolha input').click()`);
  await f.achar('texto', 'Próximo livro', D);
  await f.d.executeScript(
    `const s = document.querySelector('[role=dialog] select');
     s.selectedIndex = [...s.options].findIndex((o) => o.text.trim() === 'Interchange Intro');
     s.dispatchEvent(new Event('change', { bubbles: true }));`,
  );
  await f.ok('escolha do livro');
  await f.foto('ultimo-livro');
  await f.tocar('botao', 'Confirmar resultado', D);
  await f.achar('texto', 'Resultado confirmado.');
  await f.ir('/turmas/1');
  await f.achar('texto', 'Mudou de livro: de Guess What III para Interchange Intro');
};

T['turmas: cartões, busca e lista'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/turmas');
  await f.achar('texto', /4 de 5 alunos/);
  await f.achar('texto', /de 150 páginas/);
  await f.ok('cartões');
  await f.foto('turmas-cartoes');
  await f.tocar('botao', 'Lista');
  await f.achar('link', 'Abrir turma: Colômbia');
  await f.ok('lista de turmas');
  await f.tocar('botao', 'Cartões');
  await f.escrever('Buscar', 'renata');
  await f.achar('texto', 'Resultados: 1');
  await f.tocar('link', /Peru/);
  await f.achar('titulo', /Peru/);
};
T['notas e frequência: turmas em cartões'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/avaliacoes');
  await f.achar('texto', 'Média da turma');
  await f.ok('notas em cartões');
  await f.foto('notas-cartoes');
  await f.tocar('link', 'Colômbia');
  await f.achar('titulo', 'Notas de Colômbia');
  await f.ir('/frequencia');
  await f.achar('texto', /Aulas dadas: /);
  await f.ok('frequência em cartões');
  await f.foto('frequencia-cartoes');
  await f.tocar('botao', 'Lista');
  await f.achar('link', 'Ver aulas: Colômbia');
  await f.tocar('botao', 'Cartões');
  await f.tocar('link', 'Colômbia');
  await f.achar('titulo', 'Aulas de Colômbia');
};
T['topo: tela rola com o menu do perfil aberto'] = async (f) => {
  const js = (c) => f.d.executeScript(c);
  const menus = `document.querySelectorAll('[role=menu]').length`;
  await f.entrar('Direção');
  await f.achar('texto', 'Alunos ativos');
  await f.tocar('botao', /Helena Prado/);
  await f.d.wait(() => js(`return ${menus} === 1`), 4000);
  await f.foto('menu-perfil');
  // O dedo precisa cair na página, e não em uma camada por cima dela.
  if (!(await js(`return !!document.elementFromPoint(60, innerHeight * 0.7).closest('main')`)))
    throw new Error('algo cobre a página com o menu aberto');
  await js(`document.querySelector('main').scrollBy(0, 300)`);
  await f.d.wait(() => js(`return ${menus} === 0`), 4000);
  if ((await js(`return document.querySelector('main').scrollTop`)) < 100)
    throw new Error('a página não rolou');
  await f.tocar('botao', /Helena Prado/);
  await f.tocar('texto', 'Minha conta');
  await f.achar('titulo', 'Minha conta');
  await f.ok('minha conta pelo menu');
};
T['reposição: marcar e confirmar'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/frequencia/reposicoes');
  await f.achar('titulo', /Faltas a repor/);
  await f.ok('reposições');
  await f.foto('reposicoes');
  await f.tocar('botao', /^Marcar reposição/);
  await f.escolher('Professor', 'Daniel Nunes');
  await f.escrever('Dia', '2027-03-12', D);
  await f.escrever('Início', '06:00', D);
  await f.escrever('Fim', '06:50', D);
  await f.ok('marcar');
  await f.foto('reposicao-marcar');
  await f.tocar('botao', 'Salvar reposição', D);
  await f.achar('texto', 'Reposição marcada.');
  await f.ok('marcada');
};
T['matrícula: preencher o contrato e assinar'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/matriculas');
  await f.achar('titulo', /^Rematrícula 20/);
  await f.ok('matrículas');
  await f.foto('matriculas');
  await f.tocar('link', /^Renovar: Camila Teixeira/);
  await f.escrever('CPF do responsável', '111.444.777-35');
  await f.escrever('Desconto (R$)', '30,90');
  await f.escrever('Valor do livro (R$)', '250,50');
  await f.ok('novo contrato');
  await f.foto('contrato-campos');
  await f.tocar('botao', 'Conferir contrato');
  await f.achar('titulo', 'Confira o contrato');
  await f.ok('prévia do contrato');
  await f.foto('contrato-previa');
  await f.tocar('botao', 'Emitir e numerar');
  await f.tocar('botao', 'Registrar assinatura');
  await f.ok('assinatura');
  await f.tocar('botao', 'Salvar assinatura', D);
  await f.achar('texto', 'Assinatura registrada.');
  await f.ok('contrato assinado');
};
T['turma: nome e emoji'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/turmas/1/editar');
  await f.tocar('botao', 'Trocar bandeira ou emoji');
  await f.achar('botao', 'bandeira: Brasil', D);
  await f.ok('lista de bandeiras');
  await f.foto('bandeiras');
  await f.escrever('Buscar', 'foguete', D);
  await f.tocar('botao', 'foguete', D);
  await f.d.wait(
    () => f.d.executeScript(`return document.querySelector('.previa').textContent.trim() === '🚀'`),
    4000,
  );
  await f.ok('emoji');
  await f.foto('emoji');
  await f.tocar('botao', 'Salvar turma');
  await f.achar('titulo', '🚀 Colômbia');
  await f.ok('turma com emoji');
};

T['planejamento: planejar, comentar e ajustar'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/planejamento');
  await f.achar('titulo', 'Planejamentos pendentes');
  await f.ok('semana');
  await f.foto('planejamento-semana');
  await f.ir('/planejamento/1/2027-03-15');
  await f.escrever('Conteúdo planejado', 'Unidade 3: rotina');
  await f.tocar('botao', 'Salvar planejamento');
  await f.achar('texto', /Planejada por/);
  await f.escrever('Comentário', 'Inclua uma atividade de escuta.');
  await f.tocar('botao', 'Pedir ajuste');
  await f.achar('texto', 'Pede ajuste');
  await f.ok('ajuste');
  await f.foto('planejamento-ajuste');
  await f.escrever('Objetivos', 'Falar da rotina.');
  await f.tocar('botao', 'Salvar planejamento');
  await f.achar('texto', 'Ajustada');
  await f.ok('ajustada');
};

T['dashboard: gráficos, personalizar e restaurar'] = async (f) => {
  await f.entrar('Direção');
  await f.achar('titulo', 'Alunos por turma');
  await f.ok('dashboard');
  await f.conta('cca-grafico .tela svg', null, 7);
  await f.foto('dashboard');
  await f.tocar('botao', 'Personalizar');
  await f.tocar('botao', 'Remover: Alunos inativos');
  await f.tocar('botao', 'Mover para depois: Alunos ativos');
  await f.ok('personalizar');
  await f.foto('dashboard-personalizar');
  await f.tocar('botao', 'Salvar');
  await f.achar('texto', 'Dashboard salvo.');
  await f.tocar('botao', 'Personalizar');
  await f.achar('botao', 'Adicionar: Alunos inativos');
  await f.tocar('botao', 'Restaurar padrão');
  await f.tocar('botao', 'Restaurar padrão', '[role=alertdialog]');
  await f.achar('texto', 'Dashboard padrão restaurado.');
  await f.ok('restaurado');
};

T['busca geral: achar aluno pelo topo'] = async (f) => {
  await f.entrar('Secretaria');
  await f.tocar('botao', 'Abrir a busca geral');
  await f.escrever('Busca geral', 'bruno sales');
  await f.tocar('opcao', /Bruno Sales/);
  await f.achar('titulo', 'Bruno Sales');
  await f.ok('ficha');
};

T['calendario: criar evento de turma, ver no dia e excluir'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/calendario/novo?data=2027-03-18');
  await f.tocar('botao', 'Salvar evento');
  await f.achar('texto', 'Preencha este campo.');
  await f.escolher('Tipo de evento', 'Thematic Class');
  await f.escrever('Título', 'Aula de culinária');
  await f.tocar('campo', 'Dia inteiro');
  await f.escrever('Hora de início', '14:00');
  await f.escrever('Hora de término', '15:30');
  await f.tocar('campo', 'Só algumas turmas');
  await f.tocar('campo', /Colômbia/);
  await f.ok('formulario');
  await f.tocar('botao', 'Salvar evento');
  await f.achar('titulo', 'Aula de culinária');
  await f.achar('texto', '14:00–15:30');
  await f.ok('evento');
  await f.tocar('link', 'Voltar ao calendário');
  await f.achar('titulo', 'Março de 2027');
  await f.foto('calendario-mes');
  await f.tocar('link', /^18, .*eventos: 1$/);
  await f.tocar('link', /Aula de culinária/);
  await f.tocar('botao', 'Excluir evento');
  await f.tocar('botao', 'Excluir evento', '[role=alertdialog]');
  await f.achar('texto', 'Evento excluído.');
};

T['andamento: páginas na aula, meta na turma e cartão no dashboard'] = async (f) => {
  await f.entrar('Professor');
  await f.achar('titulo', 'Andamento das turmas no livro');
  await f.ir('/frequencia/1/2027-03-10');
  await f.tocar('botao', 'Marcar todos como presentes');
  await f.escrever('Até a página', '151');
  await f.tocar('botao', 'Salvar aula');
  await f.achar('texto', 'Informe uma página deste livro.');
  await f.escrever('Até a página', '60');
  await f.ok('aula com paginas');
  await f.foto('andamento-aula');
  await f.tocar('botao', 'Salvar aula');
  await f.achar('texto', 'Aula dada');
  await f.ir('/turmas/1');
  await f.achar('texto', /60 de 150 páginas/);
  await f.escrever('Meta de páginas por aula', '20');
  await f.tocar('botao', 'Salvar meta');
  await f.achar('texto', 'Meta salva.');
  await f.achar('texto', 'Abaixo da meta');
  await f.ok('turma com meta');
  await f.foto('andamento-turma');
};

T['frequencia: abrir uma aula pela data'] = async (f) => {
  await f.entrar('Professor');
  await f.ir('/frequencia/1');
  await f.escrever('Data da aula', '2027-03-08');
  await f.tocar('botao', 'Abrir aula');
  await f.achar('botao', 'Salvar aula');
};

T['comunicados: publicar, abrir pelo sino e confirmar leitura'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/comunicados/novo');
  await f.tocar('botao', 'Salvar comunicado');
  await f.achar('texto', 'Preencha este campo.');
  await f.escrever('Título', 'Reunião geral');
  await f.escolher('Prioridade', 'Urgente');
  await f.escrever('Conteúdo', 'Todos na sala 2, às 18h.');
  await f.ok('formulario');
  await f.tocar('botao', 'Salvar comunicado');
  await f.achar('titulo', 'Reunião geral');
  await f.ir('/comunicados');
  await f.ok('lista');
  await f.foto('comunicados-lista');
};

T['notificações: sino, marcar todas e preferências'] = async (f) => {
  await f.entrar('Professor');
  await f.tocar('botao', /^Notificações, não lidas/);
  await f.foto('sino');
  await f.tocar('botao', /Manutenção da energia/, '.menu-avisos');
  await f.tocar('botao', 'Confirmar leitura');
  await f.achar('texto', 'Leitura confirmada.');
  await f.ok('comunicado lido');
  await f.tocar('botao', /^Notificações, não lidas/);
  await f.achar('botao', /Manutenção da energia/, '.menu-avisos');
  await f.foto('sino-lida');
  await f.ir('/comunicados');
  await f.tocar('botao', /^Para ler/);
  await f.ok('para ler');
  await f.foto('comunicados-para-ler');
  await f.ir('/notificacoes');
  await f.tocar('botao', 'Marcar todas como lidas');
  await f.achar('botao', 'Notificações');
  await f.tocar('texto', 'Quero ser avisado sobre');
  await f.tocar('campo', 'Eventos próximos');
  await f.achar('texto', 'Preferências salvas.');
  await f.ok('central');
  await f.foto('notificacoes');
};

T['usuários: novo acesso, senha provisória e troca obrigatória'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/usuarios');
  await f.ok('lista');
  await f.foto('usuarios');
  await f.ir('/usuarios/novo');
  const pessoa = await f.achar('campo', 'Pessoa');
  await f.d.executeScript(
    `const e=arguments[0];e.selectedIndex=0;e.dispatchEvent(new Event('change',{bubbles:true}))`,
    pessoa,
  );
  await f.escrever('E-mail', 'nova@demo.example');
  await f.escrever('Nome de usuário', 'nova.pessoa');
  await f.escolher('Cargo', 'Secretaria');
  await f.ok('novo acesso');
  await f.tocar('botao', 'Criar acesso');
  await f.escrever('Confirme sua senha', 'demo-cca-2027');
  await f.ok('confirmar com a senha');
  await f.d.executeScript(
    `document.querySelector('mat-dialog-container button[type=submit]').click()`,
  );
  const senha = await (await f.achar('code')).getText();
  await f.foto('senha-provisoria');
  await f.tocar('botao', 'Já anotei');
  await f.achar('titulo', 'Dados de acesso');
  await f.ok('acesso');
  await f.d.executeScript(
    `const b=JSON.parse(localStorage.CCA_API_SIMULADA);b.sessao=null;localStorage.CCA_API_SIMULADA=JSON.stringify(b)`,
  );
  await f.ir('/entrar');
  await f.escrever('E-mail ou usuário', 'nova@demo.example');
  await f.escrever('Senha', senha);
  await f.tocar('botao', 'Entrar');
  await f.achar('titulo', 'Crie uma nova senha');
  await f.ok('troca obrigatória');
  await f.foto('trocar-senha');
  await f.escrever('Senha atual', senha);
  await f.escrever('Nova senha', 'uma senha bem longa');
  await f.escrever('Repita a nova senha', 'uma senha bem longa');
  await f.tocar('botao', 'Salvar nova senha');
  await f.achar('titulo', /^(Bom dia|Boa tarde|Boa noite), /);
};

T['permissões: mudar um cargo e ver o histórico'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/usuarios/permissoes/COORDENACAO');
  await f.tocar('campo', 'Publicar comunicados');
  await f.tocar('botao', 'Salvar permissões');
  await f.achar('texto', 'Permissões salvas.');
  await f.achar('texto', /de não para sim/);
  await f.ok('permissões');
  await f.foto('permissoes');
};

T['configurações: escola, documentos, regras e idiomas'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/configuracoes');
  await f.ok('índice');
  await f.foto('configuracoes');
  await f.ir('/configuracoes/instituicao');
  await f.escrever('CNPJ', '11222333000181');
  // Uma imagem de verdade, escolhida como o Safari entrega: por um arquivo.
  await f.d.executeAsyncScript(`const fim=arguments[0];const c=document.createElement('canvas');
    c.width=1200;c.height=400;const x=c.getContext('2d');x.fillStyle='#0a3bb0';x.fillRect(0,0,1200,400);
    c.toBlob(b=>{const d=new DataTransfer();d.items.add(new File([b],'logo.png',{type:'image/png'}));
    const e=document.querySelector('input[type=file]');e.files=d.files;
    e.dispatchEvent(new Event('change',{bubbles:true}));fim()})`);
  await f.achar('botao', 'Usar a logo do sistema');
  await f.ok('escola');
  await f.tocar('botao', 'Salvar');
  await f.achar('texto', 'Configurações salvas.');
  await f.ir('/configuracoes/documentos');
  await f.ok('documentos');
  await f.foto('config-documentos');
  await f.ir('/configuracoes/regras');
  await f.escrever(/^Vagas sugeridas/, '12');
  await f.tocar('botao', 'Salvar');
  await f.achar('texto', /de 0 para 12/);
  await f.ok('regras');
  await f.foto('config-regras');
  await f.ir('/configuracoes/idiomas');
  await f.ok('idiomas');
  await f.ir('/configuracoes/seguranca');
  await f.ok('senhas');
};

T['fotos: enquadrar, salvar, mural e própria conta'] = async (f) => {
  await f.entrar('Direção');
  const escolher = () =>
    f.d.executeAsyncScript(`const fim=arguments[0];const c=document.createElement('canvas');
    c.width=900;c.height=1200;const x=c.getContext('2d');x.fillStyle='#ffd6d6';x.fillRect(0,0,900,1200);
    x.fillStyle='#a86d45';x.arc(450,400,220,0,7);x.fill();
    c.toBlob(b=>{const d=new DataTransfer();d.items.add(new File([b],'foto.jpg',{type:'image/jpeg'}));
    const e=document.querySelector('main input[type=file]');e.files=d.files;
    e.dispatchEvent(new Event('change',{bubbles:true}));fim()},'image/jpeg')`);
  const imagem = (onde) =>
    f.d.wait(
      () =>
        f.d.executeScript(
          `return [...document.querySelectorAll(arguments[0])].some(i=>i.complete&&i.naturalWidth===320)`,
          onde + ' cca-avatar img',
        ),
      8000,
    );
  await f.ir('/alunos/1');
  await escolher();
  await f.achar('texto', 'Ajustar a foto');
  await f.ok('recorte');
  await f.foto('foto-recorte');
  await f.tocar('botao', 'Usar esta foto', D);
  await f.achar('texto', 'Foto salva.');
  await imagem('main');
  await f.ir('/mural?turma=1');
  await imagem('main');
  await f.ok('mural da turma');
  await f.foto('mural-turma');
  await f.ir('/conta');
  await escolher();
  await f.tocar('botao', 'Usar esta foto', D);
  await imagem('header');
  await f.ok('conta');
  await f.foto('conta-foto');
};

T['documentos: declaração, certificado e histórico'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/documentos/novo');
  await f.ok('escolher aluno');
  await f.ir('/documentos/novo?aluno=2');
  await f.achar('texto', 'Prévia, sem número');
  await f.ok('prévia');
  await f.foto('documento-previa');
  await f.tocar('campo', /^Certificado/);
  await f.achar('texto', /has successfully completed/);
  await f.achar('texto', 'A1 (Interchange Intro)');
  await f.ok('correção do certificado');
  await f.tocar('botao', 'Emitir e numerar');
  await f.achar('texto', 'No. 0001/2027');
  await f.ok('certificado');
  await f.foto('documento-certificado');
  await f.ir('/documentos/novo?aluno=2');
  await f.tocar('campo', /^Histórico/);
  await f.tocar('botao', 'Emitir e numerar');
  await f.achar('texto', 'Nº 0002/2027');
  await f.achar('texto', /Acompanham os boletins de/);
  await f.achar('titulo', 'Boletim escolar');
  await f.ok('histórico');
  await f.foto('documento-historico');
  await f.ir('/documentos');
  await f.ok('lista');
};

T['relatórios: lista, filtros e planilha'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/relatorios');
  await f.achar('texto', 'Frequência por aluno');
  await f.ok('lista');
  await f.foto('relatorios');
  await f.ir('/relatorios/medias_alunos');
  await f.achar('texto', 'Provas completas');
  await f.tocar('summary');
  await f.escolher('Turma', 'Colômbia');
  await f.achar('texto', 'Colômbia');
  await f.ok('médias');
  await f.foto('relatorio-medias');
  await f.tocar('botao', /^Folha$/);
  await f.achar('texto', /Página 1 de 1/);
  await f.ok('folha');
  await f.foto('relatorio-folha');
  await f.tocar('botao', 'Baixar Excel');
  await f.ok('planilha');
};

T['segurança: duas etapas, sessões e auditoria'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/conta');
  await f.tocar('botao', 'Ligar duas etapas');
  await f.escrever('Confirme sua senha', 'demo-cca-2027');
  await f.tocar('botao', 'Continuar');
  await f.achar('texto', /3\. Digite o código/);
  await f.ok('QR code');
  await f.foto('seguranca-qr');
  await f.escrever('Código de 6 números', '000000');
  await f.tocar('botao', 'Confirmar código');
  await f.achar('texto', /Código incorreto/);
  await f.ir('/alunos/2');
  await f.ir('/seguranca/auditoria');
  await f.achar('texto', 'Consultou');
  await f.ok('auditoria');
  await f.foto('seguranca-auditoria');
  await f.ir('/seguranca/sessoes');
  await f.tocar('botao', /^Encerrar: Marcos/);
  await conf(f)('Encerrar');
  await f.achar('texto', /Sessão encerrada/);
  await f.ok('sessões');
};

T['falhas do sistema: aviso, solução e resolvida, só para o administrador'] = async (f) => {
  await f.entrar('Direção');
  await f.d.executeScript(
    `const b=JSON.parse(localStorage.CCA_API_SIMULADA);b.usuarios.find(u=>u.cargo==='DIRECAO').cargo='ADMINISTRADOR';localStorage.CCA_API_SIMULADA=JSON.stringify(b)`,
  );
  await f.ir('/falhas');
  await f.achar('texto', /Nenhuma falha em aberto/);
  await f.ok('sem falhas');
  await f.tocar('botao', 'Simular uma falha');
  await f.achar('texto', /Algo deu errado nesta tela/);
  await f.achar('titulo', 'Uma tela apresentou defeito');
  // Este erro foi de propósito.
  await f.d.executeScript('__erros.length = 0');
  await f.ok('falha aberta');
  await f.foto('falhas');
  await f.tocar('botao', 'Colocar em andamento');
  await f.achar('texto', /está cuidando desde/);
  await f.tocar('botao', 'Marcar como resolvida');
  await f.escrever('O que foi feito', 'Página recarregada');
  await f.tocar('botao', 'Confirmar solução');
  await f.achar('texto', /Nenhuma falha em aberto/);
  await f.ir('/dashboard');
  await f.achar('texto', /Incidentes resolvidos por mês/);
  await f.ok('cartão com gráfico');
  await f.foto('falhas-cartao');
};

T['privacidade: imagem, pedido, exportação e restauração'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/alunos/2');
  await f.tocar('botao', 'Registrar autorização');
  await f.escolher('Quem autoriza', 'Paula Sales');
  await f.tocar('botao', 'Registrar autorização', 'cca-autorizacao-imagem form');
  await f.achar('texto', 'Autorizada');
  await f.ok('imagem autorizada');
  await f.ir('/seguranca/lgpd/novo?aluno=2');
  await f.achar('texto', 'O que a pessoa pediu');
  await f.tocar('botao', 'Registrar pedido');
  await f.achar('texto', 'Como atender');
  await f.ok('pedido');
  await f.foto('lgpd-pedido');
  await f.tocar('botao', 'Baixar dados em Excel');
  await f.achar('texto', 'Planilha baixada.');
  await f.ir('/seguranca/backups');
  await f.ok('backups');
  await f.foto('backups');
  await f.tocar('botao', /^Restaurar: /);
  await f.achar('texto', /O sistema em uso não muda agora/);
  await f.ok('janela de restauração');
  await f.foto('restaurar');
};

T['dúvidas frequentes: menu, assuntos e pesquisa'] = async (f) => {
  await f.entrar('Professor');
  await f.tocar('botao', 'Abrir menu');
  await f.espera(400);
  await f.tocar('link', 'Dúvidas frequentes');
  await f.achar('titulo', 'Como fazer a chamada?');
  await f.ok('dúvidas frequentes');
  await f.foto('duvidas');
  await f.tocar('botao', /^Notas e boletim/);
  await f.achar('titulo', 'Como lançar a recuperação?');
  await f.ok('dúvidas de notas');
};

T['tutorial: rever pelo menu'] = async (f) => {
  await f.entrar('Professor');
  await f.tocar('botao', 'Abrir menu');
  await f.espera(400);
  await f.ok('menu com o botão');
  await f.foto('tutorial-menu');
  await f.tocar('botao', 'Central de ajuda');
  await f.achar('titulo', /^Boas-vindas/);
  await f.ok('abertura');
  await f.foto('tutorial-abertura');
  await f.tocar('botao', 'Começar o passeio');
  // `textContent`: logo depois da troca, o motor às vezes ainda devolve o texto visível vazio.
  const passo = await f.achar('texto', /^Passo 1 de \d+$/);
  const total = Number((await passo.getAttribute('textContent')).trim().split(' ')[3]);
  if (!(total > 20)) throw Error(`total de paradas: ${total}`);
  await f.ok('primeira parada');
  await f.foto('tutorial-menu-destaque');
  for (let i = 1; i < total; i++) {
    await f.tocar('botao', 'Próximo', D);
    await f.espera(450);
    await f.achar('texto', `Passo ${i + 1} de ${total}`);
    await f.achar('.foco');
    if (i === 8) await f.foto('tutorial-turma');
  }
  await f.achar('titulo', 'Tudo pronto');
  await f.ok('última parada');
  await f.tocar('botao', 'Começar a usar');
  await f.achar('titulo', /^(Bom dia|Boa tarde|Boa noite), /);
};

T['tarefa de casa e observações do professor'] = async (f) => {
  await f.entrar('Professor');
  await f.ir('/frequencia/1/2027-03-10');
  await f.tocar('botao', 'Conferir tarefa de casa');
  await f.tocar('botao', 'Marcar que todos fizeram');
  await f.ok('conferência');
  await f.foto('tarefa');
  await f.tocar('botao', 'Salvar conferência');
  await f.achar('texto', 'Tarefa conferida.');
  await f.ir('/alunos/1');
  await f.tocar('botao', 'Escrever observação');
  await f.escrever('Observação', 'Participou bem hoje.');
  await f.ok('janela da observação');
  await f.foto('observacao');
  await f.tocar('botao', 'Salvar observação', D);
  await f.achar('texto', 'Participou bem hoje.');
  await f.ok('ficha com observações');
};

T['tarefas de casa por turma'] = async (f) => {
  await f.entrar('Professor');
  await f.ir('/turmas/1');
  await f.achar('texto', 'Aguardando a próxima aula');
  await f.tocar('texto', /^fez: .*não fez: \d+$/, 'details');
  await f.ok('tarefa aberta');
  await f.foto('tarefas-turma');
};

T['nota pelas tarefas de casa'] = async (f) => {
  await f.entrar('Professor');
  await f.ir('/frequencia/1/2027-03-10');
  await f.escrever('Página inicial', '42');
  await f.escrever('Página final', '44');
  await f.ok('tarefa com unidade e páginas');
  await f.foto('tarefa-unidade');
  await f.ir('/avaliacoes/1/2');
  await f.achar('texto', /^Pelas tarefas de casa: /);
  await f.ok('nota calculada');
  await f.foto('nota-tarefas');
};

T['painéis na TV'] = async (f) => {
  await f.ir('/entrar');
  await f.tocar('botao', 'Painéis');
  await f.achar('botao', 'Pausar');
  await f.tocar('botao', 'Pausar');
  await f.ok('primeira tela');
  for (const painel of ['aniversariantes', 'avisos', 'champions', 'eventos']) {
    await f.ir('/paineis/tela?painel=' + painel);
    await f.achar('botao', 'Pausar');
    await f.tocar('botao', 'Pausar');
    if (painel === 'aniversariantes') await f.achar('texto', /\d+ anos/);
    await f.ok(painel);
    await f.foto('tv-' + painel);
  }
  await f.tocar('botao', 'Sair');
  await f.achar('botao', 'Direção');
};

T['avisos dos painéis e pontos do Champions'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/paineis');
  await f.ok('controle da TV');
  await f.foto('tv-controle');
  await f.tocar('botao', 'Novo aviso');
  await f.escrever('Texto do aviso', 'Feira de livros no sábado.');
  await f.ok('janela do aviso');
  await f.tocar('botao', 'Salvar aviso', D);
  await f.achar('texto', 'Feira de livros no sábado.');
  await f.ir('/champions/lancar');
  await f.tocar('botao', /Egito/);
  await f.ok('pontos');
  await f.foto('tv-pontos');
  await f.tocar('botao', 'Salvar pontos');
  await f.achar('texto', 'Pontos salvos.');
};

T['nota da Thematic Class dá pontos no Champions'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/champions/lancar');
  await f.tocar('botao', /Colômbia/);
  await f.achar('texto', /(da Thematic Class|na Thematic Class desta semana)/);
  await f.ok('pontos automáticos');
  await f.foto('thematic-champions');
  await f.ir('/champions');
  await f.achar('texto', 'Histórico geral: todas as turmas');
  await f.tocar('botao', 'Mostrar mais pontos');
  await f.ok('histórico geral ao abrir');
  await f.ir('/champions/historico');
  await f.achar('texto', /Encontro da Conversation Club/);
  await f.ok('histórico de pontos');
  await f.ir('/champions/historico?periodo=1');
  await f.tocar('botao', 'Todas as turmas juntas');
  await f.achar('texto', /Encontro da Conversation Club/);
  await f.foto('champions-historico');
};

T['Conversation Club'] = async (f) => {
  await f.entrar('Secretaria');
  await f.ir('/conversation-club');
  await f.ok('encontros');
  await f.foto('clube-lista');
  await f.tocar('botao', 'Novo encontro');
  await f.ok('janela do encontro');
  await f.foto('clube-janela');
  await f.tocar('botao', 'Cancelar', D);
  await f.ir('/conversation-club/5');
  await f.escrever('Pesquisar aluno', 'gabri');
  await f.tocar('texto', 'Gabriela Souto');
  await f.achar('texto', 'Presença de Gabriela Souto salva.');
  await f.tocar('botao', /Venceu a dinâmica/);
  await f.achar('texto', '15 pontos');
  await f.ok('presença');
  await f.foto('clube-presenca');
};

T['Conversation Club no início do professor'] = async (f) => {
  await f.entrar('Professor');
  await f.achar('titulo', 'Sua Conversation Club');
  await f.ok('início');
  await f.foto('clube-professor');
  await f.tocar('link', /^Abrir Conversation Club/);
  await f.achar('texto', 'Pesquisar aluno');
};

T['coordenação que dá aula'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/usuarios/1');
  await f.escolher('Cargo', 'Coordenador/Professor');
  await f.tocar('botao', 'Salvar dados de acesso');
  await f.escrever('Confirme sua senha', 'demo-cca-2027');
  await f.d.executeScript(
    `document.querySelector('mat-dialog-container button[type=submit]').click()`,
  );
  await f.achar('texto', /Cargo de acesso mudou para Coordenador\/Professor/);
  await f.trocar('Coordenador/Professor');
  await f.achar('titulo', 'Sua próxima aula');
  await f.ok('início');
  await f.foto('coordenacao-professora');
};

T['gerador de documentos'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/gerador');
  await f.achar('texto', 'Preenche livro, professor, dias e alunos.');
  await f.ok('lista de presença');
  await f.foto('gerador-lista');
  for (const doc of [
    'Conversation Club',
    'Diário do professor',
    'Tabela de notas',
    'Tabela de notas gerais',
    'Avaliação da Thematic Class',
    'Para aulas',
    'Solicitação de livros',
    'Calendário escolar',
    'Materiais para professores',
  ]) {
    await f.tocar('.tipo', doc);
    await f.ok(doc);
  }
  await f.escrever('Material', 'Cartolina azul');
  await f.tocar('botao', 'Incluir material');
  await f.achar('botao', 'Apagar: Cartolina azul');
  await f.foto('gerador-materiais');
};

T['páginas do livro em PDF'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/materiais/1');
  await f.achar('titulo', 'PDF do livro');
  const pdf = require('fs')
    .readFileSync(require('path').join(__dirname, 'livro-ficticio.pdf'))
    .toString('base64');
  await f.d.executeScript(
    `const b=Uint8Array.from(atob(arguments[0]),c=>c.charCodeAt(0)),i=document.querySelector('cca-pdf-do-livro input[type=file]'),t=new DataTransfer();t.items.add(new File([b],'livro-ficticio.pdf',{type:'application/pdf'}));i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))`,
    pdf,
  );
  await f.achar('texto', 'livro-ficticio.pdf');
  await f.ok('PDF no perfil do livro');
  await f.ir('/gerador');
  await f.tocar('.tipo', 'Páginas do livro');
  await f.achar('titulo', 'Passages 2');
  await f.ok('um lugar para cada livro');
  await f.foto('gerador-estante');
  await f.ir('/gerador?livro=1');
  await f.tocar('botao', 'Só pares');
  await f.achar('texto', 'Páginas marcadas: 6');
  await f.d.executeScript("document.querySelector('cca-miniatura').scrollIntoView()");
  await f.d.wait(
    () => f.d.executeScript("return !!document.querySelector('cca-miniatura img')?.naturalWidth"),
    15000,
  );
  await f.ok('páginas do livro');
  await f.foto('gerador-paginas-do-livro');
  // Aba bloqueada: o PDF fica no botão de baixar.
  await f.d.executeScript('window.open=()=>null');
  await f.tocar('botao', 'Imprimir páginas marcadas');
  await f.d.wait(() => f.d.executeScript("return !!document.querySelector('a[download]')"), 20000);
  const folhas = await f.d.executeAsyncScript(
    "const fim=arguments[0];fetch(document.querySelector('a[download]').href).then(r=>r.text()).then(t=>fim(t.startsWith('%PDF-')&&t.match(/DCTDecode/g).length))",
  );
  if (folhas !== 6) throw new Error(`folhas no PDF: ${folhas}`);
  await f.ok('PDF das páginas');
};

T['provas do livro em PDF'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/materiais/1');
  await f.achar('titulo', 'Unidades 15-16');
  const pdf = require('fs')
    .readFileSync(require('path').join(__dirname, 'livro-ficticio.pdf'))
    .toString('base64');
  await f.d.executeScript(
    `const b=Uint8Array.from(atob(arguments[0]),c=>c.charCodeAt(0)),c=document.querySelector('cca-provas-do-livro'),i=c.querySelector('input[type=file]'),t=new DataTransfer();i.click=()=>{};c.querySelectorAll('li')[1].querySelector('button').click();t.items.add(new File([b],'prova-ficticia.pdf',{type:'application/pdf'}));i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))`,
    pdf,
  );
  await f.achar('texto', 'prova-ficticia.pdf');
  await f.ok('provas no perfil do livro');
  await f.ir('/gerador?livro=1&prova=3-4');
  await f.achar('texto', /^Páginas marcadas: [1-9]/);
  await f.ok('prova no gerador');
  await f.foto('gerador-prova');
};
T['gabarito: envia, vê na tela de notas e remove'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/gerador?livro=1&prova=1-2&parte=gabaritos');
  await f.achar('texto', /^O gabarito das unidades 1-2/);
  const pdf = require('fs')
    .readFileSync(require('path').join(__dirname, 'livro-ficticio.pdf'))
    .toString('base64');
  await f.d.executeScript(
    `const b=Uint8Array.from(atob(arguments[0]),c=>c.charCodeAt(0)),i=document.querySelector('cca-paginas-do-livro input[type=file]'),t=new DataTransfer();t.items.add(new File([b],'gabarito-ficticio.pdf',{type:'application/pdf'}));i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))`,
    pdf,
  );
  await f.achar('texto', /^Páginas marcadas: [1-9]/);
  await f.ok('gabarito no gerador');
  await f.foto('gerador-gabarito');
  await f.ir('/avaliacoes/1/1');
  await f.tocar('botao', /^Ver gabarito/);
  await f.achar('titulo', /^Gabarito · /, '[role=dialog]');
  await f.d.wait(
    () => f.d.executeScript("return !!document.querySelector('[role=dialog] img')?.naturalWidth"),
    15000,
  );
  await f.ok('gabarito na tela de notas');
  await f.foto('notas-gabarito');
  await f.tocar('botao', 'Fechar', '[role=dialog]');
  await f.ir('/gerador?livro=1&prova=1-2&parte=gabaritos');
  await f.tocar('botao', 'Remover PDF');
  await f.tocar('botao', 'Remover PDF', '[role=alertdialog]');
  await f.achar('texto', /^O gabarito das unidades 1-2/);
};
T['turmas de teste, uma por livro'] = async (f) => {
  await f.ir('/entrar');
  await f.d.executeScript("localStorage.SO_ESCOLA='1';localStorage.CCA_EXEMPLOS='teste'");
  await f.tocar('botao', 'Apagar tudo e recomeçar');
  await f.tocar('botao', 'Apagar tudo e recomeçar', '[role=alertdialog]');
  await f.achar('texto', 'O sistema voltou ao início.');
  await f.tocar('botao', 'Direção');
  await f.achar('titulo', /^(Bom dia|Boa tarde|Boa noite), /);
  for (const rota of ['', 'turmas/47', 'alunos/3', 'avaliacoes/47', 'avaliacoes/47/boletim/3']) {
    await f.ir('/' + rota);
    await f.achar('titulo', null);
    await f.ok(rota || 'início');
  }
  await f.ir('/turmas');
  await f.achar('texto', 'Resultados: 66');
  await f.foto('turmas-de-teste');
};

T['Thematic Class: dia, unidade e notas'] = async (f) => {
  await f.ir('/entrar');
  await f.d.executeScript("localStorage.SO_ESCOLA='1';localStorage.CCA_EXEMPLOS='teste'");
  await f.tocar('botao', 'Apagar tudo e recomeçar');
  await f.tocar('botao', 'Apagar tudo e recomeçar', '[role=alertdialog]');
  await f.achar('texto', 'O sistema voltou ao início.');
  await f.tocar('botao', 'Direção');
  await f.achar('titulo', /^(Bom dia|Boa tarde|Boa noite), /);
  await f.ir('/thematic-class');
  await f.ok('lista');
  await f.foto('thematic-lista');
  await f.tocar('botao', 'Definir dias');
  await f.escrever('Data', '2027-02-17', D);
  await f.tocar('botao', 'Adicionar data');
  await f.escrever('Data', '2027-02-18', D);
  await f.tocar('botao', 'Adicionar data');
  await f.tocar('botao', 'Marcar todas da lista');
  await f.ok('janela de dias');
  await f.foto('thematic-dias');
  await f.tocar('botao', 'Cancelar', D);
  await f.ir('/turmas/47');
  await f.tocar('botao', 'Marcar Thematic Class');
  await f.escrever('Tema (opcional)', 'Heroes');
  await f.tocar('texto', /^15-16/);
  await f.ok('janela da turma');
  await f.tocar('botao', 'Salvar Thematic Class');
  await f.achar('texto', 'Thematic Class salva.');
  await f.ok('perfil da turma');
  await f.tocar('link', /^Lançar notas: Heroes/);
  await f.achar('titulo', 'Heroes');
  await f.ok('notas');
  await f.foto('thematic-notas');
};

T['só com o cadastro da escola'] = async (f) => {
  await f.ir('/entrar');
  await f.d.executeScript("localStorage.SO_ESCOLA='1';localStorage.CCA_EXEMPLOS='escola'");
  await f.tocar('botao', 'Apagar tudo e recomeçar');
  await f.tocar('botao', 'Apagar tudo e recomeçar', '[role=alertdialog]');
  await f.achar('texto', 'O sistema voltou ao início.');
  await f.tocar('botao', 'Direção');
  await f.achar('titulo', /^(Bom dia|Boa tarde|Boa noite), /);
  await f.ok('início');
  for (const rota of ['alunos', 'professores', 'turmas', 'turmas/1', 'frequencia', 'avaliacoes']) {
    await f.ir('/' + rota);
    await f.achar('titulo', null);
    await f.ok(rota);
  }
  await f.ir('/turmas');
  await f.achar('texto', 'Resultados: 46');
  await f.foto('escola-turmas');
};

T['solicitações: pedir, atender e concluir'] = async (f) => {
  await f.entrar('Professor');
  await f.ir('/solicitacoes/nova?livro=2&prova=3-4');
  await f.escrever('Quantidade de cópias', '12');
  await f.escrever('Detalhes', 'Frente e verso.');
  await f.ok('pedido');
  await f.foto('solicitacao-nova');
  await f.tocar('botao', 'Enviar solicitação');
  await f.achar('titulo', 'Imprimir prova 3-4 · Interchange 1');
  await f.trocar('Secretaria');
  await f.achar('texto', 'Nova solicitação de Daniel Nunes.');
  await f.ok('cartão');
  await f.foto('solicitacao-cartao');
  await f.tocar('link', /^Imprimir prova 3-4/);
  await f.tocar('botao', 'Começar a atender');
  await f.achar('texto', 'Solicitação em andamento.');
  await f.ok('atender');
  await f.foto('solicitacao-atender');
  await f.tocar('botao', 'Concluir');
  await f.achar('texto', 'Solicitação concluída.');
  await f.ir('/solicitacoes');
  await f.achar('titulo', 'Encerradas');
  await f.ok('lista');
  await f.trocar('Professor');
  await f.ok('cartão do professor');
  await f.foto('solicitacao-professor');
  await f.tocar('botao', /^Finalizar/);
  await f.achar('texto', 'Solicitação finalizada.');
  await f.achar('texto', 'Precisa de uma prova impressa ou de algum material? Peça por aqui.');
};

T['aula: cronômetro em tela cheia'] = async (f) => {
  await f.entrar('Professor');
  await f.ir('/frequencia/1/2027-03-10');
  await f.tocar('botao', 'Cronômetro');
  await f.achar('titulo', 'Cronômetro');
  await f.ok('escolha do tempo');
  await f.foto('cronometro-janela');
  await f.escrever('Minutos', '0');
  await f.escrever('Segundos', '4');
  // O relógio dos testes é parado; a contagem precisa dele andando.
  await f.d.executeScript(
    `const inicio=Date.now(),z=performance.now();Date.now=()=>inicio+performance.now()-z`,
  );
  await f.tocar('botao', 'Iniciar cronômetro');
  await f.achar('texto', 'Tempo esgotado!');
  // Toque de verdade: falha se a aula, em tela cheia, estiver por cima.
  await f.tocar('botao', 'Parar o alarme');
  await f.ok('contagem');
  await f.foto('cronometro-fim');
  await f.tocar('botao', 'Fechar');
};

T['dashboard: filtros do andamento no livro'] = async (f) => {
  await f.entrar('Direção');
  await f.achar('titulo', 'Andamento das turmas no livro');
  for (const [campo, opcao] of [
    ['Ordenar por', 'Mais páginas feitas'],
    ['Professor', 'Daniel Nunes'],
    ['Ordenar por', 'Todos'],
    ['Ordenar por', 'Ordem alfabética (Z a A)'],
  ]) {
    await f.tocar('lista', campo);
    await f.tocar('opcao', opcao);
  }
  await f.tocar('botao', /^Ver mais.*Andamento das turmas/);
  await f.achar('botao', /^Ver menos.*Andamento das turmas/);
  await f.ok('andamento');
  await f.tocar('botao', /^Ver menos.*Andamento das turmas/);
  await f.achar('botao', /^Ver mais.*Andamento das turmas/);
};

T['voltar: página anterior em qualquer tela'] = async (f) => {
  await f.entrar('Direção');
  await f.ir('/calendario/novo');
  await f.tocar('botao', 'Voltar para a página anterior');
  await f.achar('titulo', 'Março de 2027');
  await f.ok('calendario');
  await f.tocar('botao', 'Voltar para a página anterior');
  await f.achar('titulo', /^(Bom dia|Boa tarde|Boa noite), /);
};

T['formandos: filtro em alunos e em turmas'] = async (f) => {
  await f.entrar('Direção');
  // A turma 1 e os seus alunos passam ao último livro.
  await f.d.executeScript(`
    const b=JSON.parse(localStorage.CCA_API_SIMULADA),t=b.turmas.find(t=>t.id===1);t.livroId=6;
    const ids=t.vinculos.filter(v=>!v.fim).map(v=>v.alunoId);
    for(const a of b.alunos)for(const p of a.percursos)if(ids.includes(a.id)&&p.idioma==='Inglês')p.livroId=6;
    localStorage.CCA_API_SIMULADA=JSON.stringify(b)`);
  await f.ir('/alunos');
  await f.escolher('Situação', 'Formandos');
  await f.achar('texto', 'Resultados: 4');
  await f.ok('alunos formandos');
  await f.ir('/turmas');
  await f.escolher('Situação', 'Formandas');
  await f.achar('texto', 'Resultados: 1');
  await f.ok('turmas formandas');
  await f.escolher('Situação', 'Formadas');
  await f.achar('texto', 'Resultados: 0');
};

T['próximo livro: solicitar e ver como solicitado'] = async (f) => {
  await f.entrar('Secretaria');
  // A turma 1 passa de 80% do livro.
  await f.d.executeScript(`
    const b=JSON.parse(localStorage.CCA_API_SIMULADA),t=b.turmas.find(t=>t.id===1);
    b.livros.find(l=>l.id===t.livroId).paginas=100;
    b.aulas.filter(a=>a.turmaId===1&&a.ciclo===t.ciclo).forEach((a,n)=>a.paginas=n?null:{de:1,ate:90});
    localStorage.CCA_API_SIMULADA=JSON.stringify(b)`);
  await f.ir('/');
  await f.achar('texto', 'Precisam solicitar: 4');
  await f.ok('cartao do livro');
  await f.ir('/materiais/solicitacao-de-livro');
  await f.ok('proximo livro');
  await f.foto('proximo-livro');
  await f.tocar('botao', /^Solicitar livro/);
  await f.escrever('Valor pago (R$)', '189,90');
  await f.escolher('Forma de pagamento', 'Pix');
  await f.ok('pedido do livro');
  await f.foto('proximo-livro-janela');
  await f.tocar('botao', 'Confirmar solicitação');
  await f.achar('texto', 'Livro solicitado.');
  await f.tocar('botao', /^1\s*Livro solicitado/);
  await f.achar('texto', 'R$ 189,90');
  await f.ok('livro solicitado');
};
