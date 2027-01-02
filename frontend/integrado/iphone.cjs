/**
 * As telas oficiais com o servidor, no motor do Safari, em tamanho de iPhone e de iPad.
 * Precisa do ensaio ligado e já com a turma Colômbia: bash integrado/rodar.sh --iphone
 */
const { fone } = require('../safari/fone.cjs');
require('fs').mkdirSync(__dirname + '/../safari/fotos', { recursive: true });
const SENHA = 'uma-senha-de-teste';
const HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const SAUDACAO = /^(Bom dia|Boa tarde|Boa noite), /;

const entrar = async (f, cargo) => {
  await f.ir('/entrar');
  await f.escrever('E-mail ou usuário', `${cargo}@teste.local`);
  await f.escrever('Senha', SENHA);
  await f.tocar('botao', 'Entrar');
  await f.achar('titulo', SAUDACAO);
  // Sem o cookie, a primeira consulta devolve à entrada.
  await f.espera(1500);
  await f.achar('titulo', SAUDACAO);
};
const abrir = async (f, telas) => {
  for (const t of telas) {
    await f.ir(t);
    const onde = await f.d.executeScript('return location.pathname');
    if (onde !== t) throw Error(`${t} levou a ${onde}`);
    await f.ok(t);
  }
};

const T = {
  'professor no iPhone: aula, solicitação e aviso na hora para a secretaria': async (f, outro) => {
    await entrar(f, 'professor');
    await f.ok('início do professor');
    const s = await outro();
    await entrar(s, 'secretaria');
    await f.ir(`/frequencia/1/${HOJE}`);
    await f.ok('chamada');
    await f.ir('/solicitacoes/nova');
    await f.tocar('.tipo', 'Outro assunto');
    await f.escrever('Assunto', 'Projetor da sala 2');
    await f.escrever('Detalhes', 'Não liga.');
    await f.ok('nova solicitação');
    await f.tocar('botao', 'Enviar solicitação');
    await f.achar('titulo', /Projetor da sala 2/);
    // Bem antes dos 30 segundos da consulta de reserva.
    await s.achar('texto', /Projetor da sala 2/, 'main', 0, 5000);
    await s.ok('início da secretaria');
  },
  'busca do topo e ficha do aluno': async (f) => {
    await entrar(f, 'direcao');
    await f.tocar('botao', 'Abrir a busca geral');
    await f.escrever('Busca geral', 'lara');
    await f.tocar('opcao', /Lara Exemplo/);
    await f.achar('titulo', 'Lara Exemplo');
    await f.ok('ficha do aluno');
    await abrir(f, ['/turmas/1', '/avaliacoes/1', '/avaliacoes/1/boletim/1', '/calendario']);
  },
  'telas da direção no iPad': async (f) => {
    await f.tamanho(820, 1030);
    await entrar(f, 'direcao');
    await abrir(f, ['/dashboard', '/alunos', '/champions', '/matriculas', '/documentos']);
    await abrir(f, ['/usuarios', '/seguranca', '/configuracoes', '/relatorios']);
  },
};

(async () => {
  let ruins = 0;
  await Promise.all(
    Object.entries(T).map(async ([nome, teste], i) => {
      const abertos = [];
      const novo = async (n) => {
        const f = await fone(n);
        abertos.push(f);
        return f;
      };
      try {
        await teste(await novo(i + 1), () => novo(4));
        const achados = abertos.flatMap((f) => f.achados);
        if (achados.length) throw Error(achados.join('\n   '));
        console.log(`passou: ${nome}`);
      } catch (e) {
        ruins++;
        console.log(`FALHOU: ${nome}\n   ${e.message.slice(0, 1500)}`);
        for (const [n, f] of abertos.entries())
          await f.foto(`FALHA integrado ${i + 1}-${n}`).catch(() => {});
      } finally {
        for (const f of abertos) await f.fechar();
      }
    }),
  );
  process.exit(ruins ? 1 : 0);
})();
