# Decisões — EI-68

## 2026-12-18 — Staff como população própria (PR 8 do EI-57)

O sistema só tem a população staff: todo usuário é alguém do CMS, não existe login de produto.

- **Tokens do staff separados** (`src/auth/realm.ts`): assinados com `STAFF_JWT_SECRET`, `aud: staff`, `kind:
  session`. O `JwtModule` vai sem segredo padrão. Um token assinado com `JWT_SECRET`, sem `aud`, com outro `aud`
  ou outro `kind` é recusado no HTTP e no websocket. **No deploy, todo mundo precisa entrar de novo** (os tokens
  antigos não têm `aud` nem `kind`).
- **Validade do access continua 7 dias** até o EI-69 trazer o refresh (10 min de access + família de 12 h). Com
  10 min e sem refresh, o CMS deslogaria a equipe o dia todo.
- **Desativar em vez de só excluir**: `users.is_active`. O membro desativado é recusado na próxima requisição
  (a strategy relê o banco), e as chaves de API e os links de apresentador que ele criou param junto. Sem tabela
  de sessões ainda: o EI-69 revoga as famílias de refresh ao desativar.
- **Regras do admin**: ninguém muda o próprio papel, se desativa ou se exclui; o último admin ativo não pode ser
  rebaixado, desativado nem excluído (contagem dentro de transação serializável, para dois admins rebaixando um ao
  outro ao mesmo tempo). Quem tem `users:update` sem ser admin continua sem poder mexer em admin.
- **Matriz de permissões do banco mantida.** A skill usa `STAFF_PERMISSIONS` fixa no código com `@StaffCan`; aqui
  os papéis e permissões são editáveis no CMS (Configurações → Permissões). Trocar pela tabela fixa tiraria essa
  tela, o que é decisão de produto. `RolesGuard` + `@Resource` é o `@StaffCan` deste projeto, e o teste estático de
  mutations já exige um dos dois em toda mutation.
- **Model continua `User`.** Renomear para `StaffUser` (`@@map("users")`) só muda nomes enquanto não houver
  população app; fica para quando o login de produto nascer, junto com a tabela `User` do app.
- **Primeiro admin por `STAFF_BOOTSTRAP_EMAILS`**: `setupAdmin` só aceita e-mail da lista (lista vazia: qualquer
  e-mail em desenvolvimento, ninguém em produção) e só enquanto não houver admin. Produção já tem admin, então
  nada muda lá.
- **Convite por link fica para o EI-70**: depende do provedor de e-mail e do login Google. Até lá, o admin cria o
  membro com senha, como hoje.
