import { expect, Page, test } from '@playwright/test';
import { entrarComo, semProblemas } from './apoio';

const abrir = async (page: Page, isMobile: boolean) => {
  if (isMobile) await page.getByRole('button', { name: 'Abrir menu' }).click();
  await page.getByRole('link', { name: 'Dúvidas frequentes' }).click();
  await expect(page.getByRole('heading', { name: 'Dúvidas frequentes', level: 1 })).toBeVisible();
};
const duvida = (page: Page, pergunta: string) =>
  page
    .getByRole('main')
    .getByRole('listitem')
    .filter({
      has: page.getByRole('heading', { name: pergunta, exact: true }),
    });
const pesquisar = (page: Page, texto: string) =>
  page.getByRole('searchbox', { name: 'O que você quer fazer?' }).fill(texto);

test('do menu ao caminho: pesquisar, ler os passos e ir para a tela', async ({
  page,
  isMobile,
}) => {
  await entrarComo(page, 'Professor');
  await abrir(page, isMobile);
  await expect(duvida(page, 'Como fazer a chamada?')).toBeVisible();
  await semProblemas(page);

  await pesquisar(page, 'como lancar notas');
  const achada = duvida(page, 'Como lançar notas?');
  await expect(achada.getByRole('list', { name: 'Caminho' }).getByRole('listitem')).toHaveText([
    'Avaliações e notas',
    'Selecione a turma',
    'Selecione as unidades',
    'Salvar notas',
  ]);
  await expect(page.getByRole('main').getByRole('heading', { level: 3 }).first()).toHaveText(
    'Como lançar notas?',
  );
  await semProblemas(page);
  await achada.getByRole('link', { name: /^Ir para a tela/ }).click();
  await expect(page).toHaveURL(/avaliacoes$/);
});

test('assuntos, nada encontrado e só o que o cargo pode', async ({ page, isMobile }) => {
  await entrarComo(page, 'Professor');
  await abrir(page, isMobile);
  await expect(page.getByRole('button', { name: /^Usuários e segurança/ })).toHaveCount(0);
  await page.getByRole('button', { name: /^Minha conta/ }).click();
  await expect(duvida(page, 'Como trocar a minha senha?')).toBeVisible();
  await expect(duvida(page, 'Como fazer a chamada?')).toHaveCount(0);
  await pesquisar(page, 'criar acesso ao sistema');
  await expect(duvida(page, 'Como criar o acesso de uma pessoa ao sistema?')).toHaveCount(0);
  await pesquisar(page, 'xyzwq');
  await expect(page.getByText(/^Nada encontrado/)).toBeVisible();
  await semProblemas(page);
  // Escolher um assunto limpa a pesquisa.
  await page.getByRole('button', { name: /^Aulas e chamada/ }).click();
  await expect(duvida(page, 'Como fazer a chamada?')).toBeVisible();
});
