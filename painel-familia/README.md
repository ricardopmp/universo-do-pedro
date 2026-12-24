# Universo do Pedro · Área da família

A página pública do convite fica no GitHub Pages. Este projeto hospeda o painel e sua prévia privada. Nenhum dado do painel é copiado automaticamente para o convite público.

## Acesso

Acesse /admin com a senha da família cadastrada na instalação online. O servidor valida cada operação e exige uma sessão válida antes de retornar dados da festa, da prévia privada ou dos backups. A sessão dura até 12 horas. Use **Sair** ao terminar. A criação de senha está fechada na versão hospedada, inclusive para visitantes com uma conta da plataforma. O cadastro inicial de teste está restrito ao ambiente de desenvolvimento.

## Passar os dados do computador para o painel

1. Encerre o programa local com Ctrl+C e guarde uma cópia da pasta. Execute Exportar_Banco.cmd na instalação em uso. Mantenha a pasta criada em Backups em local privado.
2. No painel online, escolha **Importar do computador** e abra o pedro.sqlite dessa cópia verificada. A leitura é feita no navegador com sql.js. Senhas, verificadores de senha, sessões e limites de acesso ficam de fora. A importação abrange cadastros e confirmações, tarefas, fornecedores e pagamentos, ajustes privados e recados em texto. Fotos e vídeos permanecem na pasta Anexos do backup.
3. Compare os totais e marque somente as seções a substituir. Uma seção substituída passa a refletir a cópia escolhida, inclusive nas exclusões. Isso evita duplicar nomes quando os bancos foram criados em separado. Desmarque o que já estiver mais atualizado online. É possível salvar uma cópia JSON antes de continuar.
4. Confirme a troca com a senha do painel online. O servidor rejeita uma prévia desatualizada. Ele arquiva o estado anterior e grava os dados na mesma transação. As últimas três cópias anteriores podem ser recuperadas pelo botão de importação. Cada restauração também cria uma cópia.
5. Confira os totais depois de importar. A transferência é pontual. Para evitar versões divergentes, faça os próximos lançamentos no painel online.

As cópias JSON contêm informações privadas. Não as publique. As fotos, os vídeos, o banco SQLite e as credenciais nunca devem ser enviados ao repositório público.

## Desenvolvimento

Use Node.js 24 e npm ci. npm run dev abre uma prévia local isolada. npm test verifica as regras do painel, o leitor SQLite, o controle de acesso e a restauração. npm run build e npm run check:build validam o Worker e os arquivos compilados. A versão hospedada usa D1 ligado a DB, com migrações em drizzle/. Nunca troque a base ativa por um arquivo de desenvolvimento. O servidor do Vite permite criar uma senha apenas para testes e precisa ficar restrito ao ambiente local.

Os recursos gráficos e as fontes pertencem ao mesmo convite. Veja os créditos de terceiros em licenses/.
