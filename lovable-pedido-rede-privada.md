# Pedido ao Lovable: rede social sem perfis (anónimo, bloquear, denunciar)

O código da app e do servidor (`src/routes/api/public/rede.*`) já está feito para este esquema.
Falta só a base de dados. Cola isto no chat do Lovable, **antes** de publicar o código:

> Aplica esta alteração à base de dados da rede social. Não mudes mais nada.

```sql
-- 1. Publicar e comentar como anónimo (só artigos e perguntas)
alter table public.publicacoes add column anonimo boolean not null default false;
alter table public.comentarios add column anonimo boolean not null default false;
alter table public.publicacoes
  add constraint anonimo_so_em_foruns_e_perguntas check (not anonimo or tipo in ('artigo', 'pergunta'));
grant insert (anonimo) on public.publicacoes to authenticated;
grant insert (anonimo) on public.comentarios to authenticated;

-- 2. Quem escreveu fica só no servidor: o acesso direto do telefone deixa de ler "autor"
--    (senão qualquer pessoa com sessão descobria o autor de uma publicação anónima)
revoke select on public.publicacoes from authenticated;
revoke select on public.comentarios from authenticated;
grant select (id, tipo, titulo, texto, imagem_caminho, comunidade_id, resolvida,
              estrelas_total, comentarios_total, criado_em, anonimo)
  on public.publicacoes to authenticated;
grant select (id, publicacao_id, texto, melhor_resposta, criado_em, anonimo)
  on public.comentarios to authenticated;
revoke select on public.autores from authenticated;   -- os nomes só saem pelo servidor

-- 3. Bloquear pessoas (só o servidor lê e escreve; o telefone nunca vê quem)
create table public.bloqueios (
  bloqueador uuid not null references public.perfis(id) on delete cascade,
  bloqueado  uuid not null references public.perfis(id) on delete cascade,
  criado_em  timestamptz not null default now(),
  primary key (bloqueador, bloqueado),
  check (bloqueador <> bloqueado)
);
create index bloqueios_bloqueado_idx on public.bloqueios (bloqueado);
alter table public.bloqueios enable row level security;
revoke all on public.bloqueios from anon, authenticated;
grant all on public.bloqueios to service_role;

-- 4. Denunciar comentários (as denúncias de publicações ficam como estão)
alter table public.denuncias alter column publicacao_id drop not null;
alter table public.denuncias
  add column comentario_id uuid references public.comentarios(id) on delete cascade;
alter table public.denuncias
  add constraint denuncia_de_uma_coisa check ((publicacao_id is null) <> (comentario_id is null));
create unique index denuncias_comentario_unica
  on public.denuncias (comentario_id, utilizador) where comentario_id is not null;
create index denuncias_comentario_idx on public.denuncias (comentario_id);

-- 5. Fotografia de perfil nas publicações (o servidor escolhe e guarda; o telefone só envia o ficheiro)
alter table public.perfis add column avatar_caminho text;
```

Depois de colar o SQL, pede também: **cria um bucket de armazenamento público chamado `avatares`**
(só imagens, até 5 MB, sem políticas para `authenticated`: os envios são feitos pelo servidor com endereços
assinados). Os nomes dos ficheiros são aleatórios e não contêm o ID da pessoa.

## Notas

- Depois de aplicar, o Lovable regenera `src/integrations/supabase/types.ts`. O código funciona com ou sem isso
  (usa um cliente sem tipos nas tabelas que ganharam colunas).
- Apagar publicações e comentários, ler autores, bloquear e denunciar comentários passam pelo servidor
  (cliente de administração), por isso não dependem de o `revoke select` afetar as regras de RLS.
  Convém testar, depois de aplicar, que: criar publicação, comentar, dar estrela, guardar e denunciar
  publicação continuam a funcionar.
- Se o Lovable preferir, o passo 2 pode ser feito com uma vista `publicacoes_publicas` sem a coluna `autor`.
