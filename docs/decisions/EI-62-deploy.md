# Decisões — EI-62

## 2026-12-17 — Deploy com backup, health pelo proxy, smoke e rollback (PR 4 do EI-57)

- **O `.env` de produção passa a morar só no servidor.** O arquivo atual (escrito pelo workflow antigo a partir dos
  GitHub Secrets) é reaproveitado como está; `deploy/ensure-env.sh` só completa o que faltar e para com o nome da
  variável obrigatória ausente, vazia ou com `JWT_SECRET` < 32. Os secrets do environment `production` no GitHub
  deixam de ser usados e podem ser apagados pelo Pedro depois do primeiro deploy verde.
- **Inspeção do servidor só por sim/não.** O repositório é público e os logs do Actions também. Um workflow
  temporário (removido neste PR) respondeu: nginx é processo do host com upstreams em 127.0.0.1; o projeto compose
  é `platform-monorepo`, imagens `platform-monorepo-<serviço>`, volumes `pgdata` e `uploads`; o nginx local responde
  200 por HTTPS nos três hosts; `JWT_SECRET` com 32+; Docker utilizável e disco com folga.
- **`name: platform-monorepo` e `image:` fixos no compose, iguais aos atuais**: o rollback precisa de nome de imagem
  fixo, e um nome de projeto diferente criaria volumes novos e vazios.
- **Portas publicadas só em 127.0.0.1**: o nginx do host já fala com 127.0.0.1, então nada muda para ele; as apps
  deixam de responder direto pela interface pública do servidor.
- **Health pelo proxy usa TLS local** (`curl --resolve host:443:127.0.0.1`): o nginx redireciona a porta 80.
- **Sem `install-vhost.sh`**: o nginx do host é configurado à mão (`docs/infra/websockets.md`); versionar o vhost fica
  para quando houver acesso ao servidor fora do Actions.
- **O job de testes continua no deploy** até o PR 5 (CI de PR) entrar; aí sai daqui.
- **Purge do `/uploads/` no Cloudflare não foi feito**: não há credencial do Cloudflare no servidor nem nesta máquina.
  Falta um token de API com permissão *Zone → Cache Purge* da zona, ou um purge manual pelo painel (Caching →
  Configuration → Custom Purge pelo prefixo `api.engenhariainversa.com.br/uploads/`, ou Purge Everything).
