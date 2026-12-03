# RW VAPER — Plataforma Web de Catálogo Regional & Gestão

Plataforma full-stack desenvolvida para a marca **RW VAPER**, com interface Dark Mode (Preto, Vermelho e Branco/Cinza), controle de estoque para **Pernambuco - PE**, carrinho, checkout com validação de endereço e painel administrativo protegido conectado a banco de dados SQLite persistente.

## Estrutura do Projeto

- `server.ts` — Servidor Express unificado (porta `3000`) com API REST, upload de imagens e Vite middleware em desenvolvimento.
- `server/db.ts` — Inicialização do banco SQLite (`data/rwvaper.db`), esquema relacional e população inicial dos produtos e regiões.
- `server/auth.ts` — Criptografia de senhas (`scrypt`), emissão/validação de tokens HMAC-SHA256 e middleware de proteção administrativa.
- `server/routes/public.ts` — Rotas públicas (`/api/bootstrap`, `/api/products`, `/api/cep/:cep`, `/api/orders`).
- `server/routes/admin.ts` — Rotas protegidas do painel (`/api/admin/*`) com registro automático no histórico de auditoria.
- `src/components/storefront/` — Cabeçalho, janela de seleção de região, banner principal, cards de produtos, detalhes, carrinho, checkout e atendimento.
- `src/components/admin/` — Autenticação administrativa, indicadores com alertas de estoque baixo, CRUD completo de produtos/fotos/variantes/estoques, categorias, regiões, pedidos e auditoria.
- `public/assets/aistudio/` — Logotipo oficial e fotografias originais dos produtos.
- `public/uploads/` — Diretório para novas fotografias enviadas pelo painel administrativo.

## Instalação e Execução

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Configure variáveis de ambiente opcionais (veja `.env.example`):
   - `ADMIN_PASSWORD` *(opcional)*: define uma senha administrativa fixa por variável de ambiente. Se permanecer vazia na primeira execução, o próprio painel solicitará a criação da senha do proprietário na primeira abertura.
   - `SESSION_SECRET` *(opcional)*: segredo de assinatura de sessão em produção.
3. Inicie em modo desenvolvimento:
   ```bash
   npm run dev
   ```
4. Para produção:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Manutenção e Segurança

- **Banco de Dados**: O arquivo `data/rwvaper.db` armazena produtos, categorias, variantes, estoques por região, clientes, pedidos e logs administrativos. Faça backups periódicos da pasta `data/` e de `public/uploads/`.
- **Autenticação**: Todas as rotas `/api/admin/*` exigem cabeçalho `Authorization: Bearer <token>` validado no servidor.
- **Baixa Atômica de Estoque**: Ao confirmar um pedido em `POST /api/orders`, a disponibilidade na região escolhida é validada e debitada dentro de uma transação SQLite.
