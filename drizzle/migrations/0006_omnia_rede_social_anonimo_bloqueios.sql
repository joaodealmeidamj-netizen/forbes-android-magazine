-- 1. Publicar e comentar como anónimo (só artigos e perguntas)
alter table public.publicacoes add column anonimo boolean not null default false;
alter table public.comentarios add column anonimo boolean not null default false;
alter table public.publicacoes
  add constraint anonimo_so_em_foruns_e_perguntas
  check (not anonimo or tipo in ('artigo', 'pergunta'));
grant insert (anonimo) on public.publicacoes to authenticated;
grant insert (anonimo) on public.comentarios to authenticated;

-- 2. Quem escreveu fica só no servidor
revoke select on public.publicacoes from authenticated;
revoke select on public.comentarios from authenticated;
grant select (id, tipo, titulo, texto, imagem_caminho, comunidade_id, resolvida,
              estrelas_total, comentarios_total, criado_em, anonimo)
  on public.publicacoes to authenticated;
grant select (id, publicacao_id, texto, melhor_resposta, criado_em, anonimo)
  on public.comentarios to authenticated;
revoke select on public.autores from authenticated;

-- 3. Bloquear pessoas (só o servidor lê e escreve)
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

-- 4. Denunciar comentários
alter table public.denuncias alter column publicacao_id drop not null;
alter table public.denuncias
  add column comentario_id uuid references public.comentarios(id) on delete cascade;
alter table public.denuncias
  add constraint denuncia_de_uma_coisa
  check ((publicacao_id is null) <> (comentario_id is null));
create unique index denuncias_comentario_unica
  on public.denuncias (comentario_id, utilizador) where comentario_id is not null;
create index denuncias_comentario_idx on public.denuncias (comentario_id);

-- 5. Fotografia de perfil
alter table public.perfis add column avatar_caminho text;