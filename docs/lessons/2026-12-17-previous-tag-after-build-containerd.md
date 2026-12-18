# Rollback sem `:previous`: a imagem antiga não é marcável por id depois do build

**Sintoma:** no rollback, `Error response from daemon: No such image: platform-monorepo-backend:previous`. O passo
"Marcar as imagens atuais como :previous" tinha rodado sem erro aparente, mas `docker tag <id da imagem do container>`
falha com `No such image: sha256:...`.

**Causa:** o passo vinha depois do build (como no asset da skill `github-selfhosted-deploy` 1.8.0). O build move a
`:latest` para a imagem nova; a antiga fica sem tag e, com o *containerd image store* (Docker Desktop e instalações
novas do Docker Engine), deixa de ser endereçável pelo id de config, mesmo com o container ainda rodando nela.

**Correção:** marcar `:previous` antes do build, a partir da `:latest` que ainda é a do container no ar
(`docker tag repo:latest repo:previous`); o id do container fica só como alternativa quando a `:latest` não bate.

**Como evitar:** ensaiar o rollback localmente (dois deploys seguidos, o segundo com falha forçada) antes de confiar
nele, e testar uma vez em produção com `force_healthcheck_failure`.

**Evidência:** ensaio local do PR #27 (EI-62): falhou com o passo depois do build; com o passo antes, os três serviços
voltaram às imagens exatas do deploy anterior.
