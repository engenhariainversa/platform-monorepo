# Backend não sobe como `node`: `EACCES: permission denied, mkdir '/app/uploads'`

- **Sintoma:** com a imagem rodando como `USER node`, o backend reinicia em loop com
  `Error: EACCES: permission denied, mkdir '/app/uploads'` em `dist/upload/upload.module.js`, mesmo com
  `UPLOADS_DIR=/app/apps/backend/uploads` no compose.
- **Causa:** `upload.module.ts` montava o caminho com `join(process.cwd(), "uploads")`, ignorando `UPLOADS_DIR`,
  e criava a pasta no import. Como root isso passava despercebido (criava uma pasta vazia na camada gravável); o
  `dest` do Multer nem era usado, porque o controller usa `memoryStorage` e grava sozinho em `UPLOADS_DIR`.
- **Correção:** o módulo só declara o controller; quem cria e usa a pasta é o `upload.controller.ts`, a partir de
  `UPLOADS_DIR`.
- **Como evitar:** caminho de arquivo em runtime sai sempre de uma variável de ambiente lida num lugar só; subir a
  imagem de produção localmente (como `node`) antes de abrir PR que mexe em Dockerfile.
- **Evidência:** confirmado · EI-61 · stack de produção simulada localmente com os quatro serviços `healthy`.
