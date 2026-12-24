# Universo do Pedro · Painel da Família

Esta branch contém o **código da versão online 2** do Painel da Família, conferido em 24/12/2026. O painel em produção continua usando o servidor e o banco da instalação online. A branch `main` mantém o [convite público](https://ricardopmp.github.io/universo-do-pedro/).

## Onde encontrar o código

- [Painel da Família](painel-familia/) contém a interface, a API, a configuração de compilação e o arquivo de versões das dependências.
- [Banco de dados](painel-familia/drizzle/) contém a estrutura e as migrações SQL. Os cadastros ficam na instalação da família.
- [Testes](painel-familia/tests/) cobrem confirmações, tarefas, finanças, importação e restauração com dados fictícios.
- [Exportador do Windows](painel-familia/ferramentas/exportacao/) cria uma cópia local para a transferência dos dados. Leia as [instruções de importação](painel-familia/README.md).

## Como testar

Com Node.js 24 e npm, a partir da raiz desta branch, execute os comandos abaixo.

```sh
cd painel-familia
npm ci
npm test
npm run build
npm run check:build
```

Para testar a interface em ambiente isolado, execute `npm run dev` nessa pasta e abra o endereço local mostrado pelo Vite com o caminho `/admin`. A prévia cria uma base SQLite local e permite definir uma senha de teste. Use apenas dados fictícios.

## Como funciona a versão online

A compilação gera `dist/server/index.js`, um Worker com o front-end e a API. A aplicação usa o vínculo `DB` com o banco D1. O processo de publicação, a configuração particular da hospedagem e a criação da senha de produção ficam fora do repositório. Um commit nesta branch não altera o serviço em uso. A senha inicial só pode ser criada no modo de desenvolvimento.

## Transferência do computador

1. Feche o servidor local com **Ctrl+C**. Copie os dois arquivos do [exportador](painel-familia/ferramentas/exportacao/) para a pasta privada onde ficam `Iniciar.cmd` e `pedro.sqlite`.
2. Execute `Exportar_Banco.cmd` com Node.js 24 instalado. Aguarde a confirmação da verificação e guarde a pasta de backup completa em local privado.
3. No painel online, abra **Importar do computador** e baixe uma cópia do painel atual. Selecione o `pedro.sqlite` da nova cópia. Compare os totais antes de confirmar. Cada seção marcada é substituída por inteiro.

**Este repositório é público.** Mantenha senhas, dados de convidados, pagamentos, fotos, vídeos e arquivos de backup fora do Git. A transferência deve ser feita pela tela autenticada do painel.
