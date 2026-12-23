-- =====================================================================
-- Omnia: rede social (publicações, perguntas, comentários, estrelas,
-- guardados, comunidades e denúncias)
-- =====================================================================

-- ---------- 1. Tabelas ----------
create table public.comunidades (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check (nome ~ '^[a-z0-9-]{3,30}$'),
  descricao text not null default '' check (char_length(descricao) <= 200),
  criador uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  membros_total int not null default 0,
  criado_em timestamptz not null default now()
);

create table public.membros_comunidade (
  comunidade_id uuid not null references public.comunidades(id) on delete cascade,
  utilizador uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  primary key (comunidade_id, utilizador)
);
create index membros_comunidade_utilizador_idx on public.membros_comunidade (utilizador);

create table public.publicacoes (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  tipo text not null check (tipo in ('foto', 'artigo', 'pergunta')),
  titulo text check (titulo is null or char_length(titulo) between 1 and 120),
  texto text not null default '' check (char_length(texto) <= 5000),
  imagem_caminho text,
  comunidade_id uuid references public.comunidades(id) on delete set null,
  resolvida boolean not null default false,
  estrelas_total int not null default 0,
  comentarios_total int not null default 0,
  criado_em timestamptz not null default now(),
  constraint foto_com_imagem check (tipo <> 'foto' or imagem_caminho is not null),
  constraint titulo_obrigatorio check (tipo = 'foto' or titulo is not null),
  constraint imagem_na_pasta_do_autor check (imagem_caminho is null or imagem_caminho like autor::text || '/%'),
  constraint foto_ou_texto check (tipo <> 'foto' or imagem_caminho is not null or char_length(texto) > 0)
);
create index publicacoes_recentes_idx on public.publicacoes (criado_em desc);
create index publicacoes_comunidade_idx on public.publicacoes (comunidade_id, criado_em desc);
create index publicacoes_autor_idx on public.publicacoes (autor, criado_em desc);

create table public.comentarios (
  id uuid primary key default gen_random_uuid(),
  publicacao_id uuid not null references public.publicacoes(id) on delete cascade,
  autor uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 2000),
  melhor_resposta boolean not null default false,
  criado_em timestamptz not null default now()
);
create index comentarios_publicacao_idx on public.comentarios (publicacao_id, criado_em);

create table public.estrelas (
  publicacao_id uuid not null references public.publicacoes(id) on delete cascade,
  utilizador uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  primary key (publicacao_id, utilizador)
);
create index estrelas_utilizador_idx on public.estrelas (utilizador);

create table public.guardados (
  publicacao_id uuid not null references public.publicacoes(id) on delete cascade,
  utilizador uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (publicacao_id, utilizador)
);
create index guardados_utilizador_idx on public.guardados (utilizador, criado_em desc);

create table public.denuncias (
  id uuid primary key default gen_random_uuid(),
  publicacao_id uuid not null references public.publicacoes(id) on delete cascade,
  utilizador uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  motivo text not null default '' check (char_length(motivo) <= 300),
  criado_em timestamptz not null default now(),
  unique (publicacao_id, utilizador)
);

-- Só o nome de quem publica é visível aos outros, nunca o telefone.
create view public.autores as select id, nome from public.perfis;

-- ---------- 2. Permissões ----------
revoke all on public.comunidades, public.membros_comunidade, public.publicacoes, public.comentarios,
  public.estrelas, public.guardados, public.denuncias, public.autores from anon, authenticated;

grant select on public.comunidades, public.publicacoes, public.comentarios, public.autores to authenticated;
grant select on public.membros_comunidade, public.estrelas, public.guardados to authenticated;
grant insert (nome, descricao) on public.comunidades to authenticated;
grant insert (tipo, titulo, texto, imagem_caminho, comunidade_id) on public.publicacoes to authenticated;
grant update (titulo, texto) on public.publicacoes to authenticated;
grant delete on public.publicacoes to authenticated;
grant insert (publicacao_id, texto) on public.comentarios to authenticated;
grant delete on public.comentarios to authenticated;
grant insert (comunidade_id) on public.membros_comunidade to authenticated;
grant delete on public.membros_comunidade to authenticated;
grant insert (publicacao_id) on public.estrelas to authenticated;
grant delete on public.estrelas to authenticated;
grant insert (publicacao_id) on public.guardados to authenticated;
grant delete on public.guardados to authenticated;
grant insert (publicacao_id, motivo) on public.denuncias to authenticated;

grant all on public.comunidades, public.membros_comunidade, public.publicacoes, public.comentarios,
  public.estrelas, public.guardados, public.denuncias, public.autores to service_role;

-- ---------- 3. Funções de apoio e contadores ----------
create function public.minhas_comunidades() returns setof uuid
language sql stable security definer set search_path = public as $$
  select comunidade_id from public.membros_comunidade where utilizador = auth.uid();
$$;

create function public.contar_estrelas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.publicacoes set estrelas_total = estrelas_total + 1 where id = new.publicacao_id;
  else
    update public.publicacoes set estrelas_total = greatest(estrelas_total - 1, 0) where id = old.publicacao_id;
  end if;
  return null;
end $$;
create trigger contar_estrelas after insert or delete on public.estrelas
  for each row execute function public.contar_estrelas();

create function public.contar_comentarios() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.publicacoes set comentarios_total = comentarios_total + 1 where id = new.publicacao_id;
  else
    update public.publicacoes set comentarios_total = greatest(comentarios_total - 1, 0) where id = old.publicacao_id;
  end if;
  return null;
end $$;
create trigger contar_comentarios after insert or delete on public.comentarios
  for each row execute function public.contar_comentarios();

create function public.contar_membros() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.comunidades set membros_total = membros_total + 1 where id = new.comunidade_id;
  else
    update public.comunidades set membros_total = greatest(membros_total - 1, 0) where id = old.comunidade_id;
  end if;
  return null;
end $$;
create trigger contar_membros after insert or delete on public.membros_comunidade
  for each row execute function public.contar_membros();

-- Quem cria uma comunidade entra nela automaticamente.
create function public.criador_entra() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.membros_comunidade (comunidade_id, utilizador) values (new.id, new.criador);
  return null;
end $$;
create trigger criador_entra after insert on public.comunidades
  for each row execute function public.criador_entra();

-- Só o autor da pergunta marca a resposta certa.
create function public.marcar_melhor_resposta(comentario uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  pub uuid;
begin
  select c.publicacao_id into pub
  from public.comentarios c
  join public.publicacoes p on p.id = c.publicacao_id
  where c.id = comentario and p.tipo = 'pergunta' and p.autor = auth.uid();
  if pub is null then
    raise exception 'Só o autor da pergunta pode marcar a resposta certa.' using errcode = '42501';
  end if;
  update public.comentarios set melhor_resposta = (id = comentario) where publicacao_id = pub;
  update public.publicacoes set resolvida = true where id = pub;
end $$;

revoke execute on function public.minhas_comunidades(), public.contar_estrelas(), public.contar_comentarios(),
  public.contar_membros(), public.criador_entra(), public.marcar_melhor_resposta(uuid) from public, anon;
grant execute on function public.minhas_comunidades(), public.marcar_melhor_resposta(uuid) to authenticated, service_role;

-- ---------- 4. RLS ----------
alter table public.comunidades enable row level security;
alter table public.membros_comunidade enable row level security;
alter table public.publicacoes enable row level security;
alter table public.comentarios enable row level security;
alter table public.estrelas enable row level security;
alter table public.guardados enable row level security;
alter table public.denuncias enable row level security;

create policy "ver comunidades" on public.comunidades for select to authenticated using (true);
create policy "criar comunidades" on public.comunidades for insert to authenticated
  with check (criador = (select auth.uid()));

create policy "ver as minhas entradas" on public.membros_comunidade for select to authenticated
  using (utilizador = (select auth.uid()));
create policy "entrar numa comunidade" on public.membros_comunidade for insert to authenticated
  with check (utilizador = (select auth.uid()));
create policy "sair de uma comunidade" on public.membros_comunidade for delete to authenticated
  using (utilizador = (select auth.uid()));

create policy "ver publicações" on public.publicacoes for select to authenticated using (true);
create policy "publicar" on public.publicacoes for insert to authenticated
  with check (
    autor = (select auth.uid())
    and (comunidade_id is null or comunidade_id in (select public.minhas_comunidades()))
  );
create policy "editar as minhas publicações" on public.publicacoes for update to authenticated
  using (autor = (select auth.uid())) with check (autor = (select auth.uid()));
create policy "apagar as minhas publicações" on public.publicacoes for delete to authenticated
  using (autor = (select auth.uid()));

create policy "ver comentários" on public.comentarios for select to authenticated using (true);
create policy "comentar" on public.comentarios for insert to authenticated
  with check (autor = (select auth.uid()));
create policy "apagar os meus comentários" on public.comentarios for delete to authenticated
  using (autor = (select auth.uid()));

create policy "ver as minhas estrelas" on public.estrelas for select to authenticated
  using (utilizador = (select auth.uid()));
create policy "dar estrela" on public.estrelas for insert to authenticated
  with check (utilizador = (select auth.uid()));
create policy "tirar a estrela" on public.estrelas for delete to authenticated
  using (utilizador = (select auth.uid()));

create policy "ver os meus guardados" on public.guardados for select to authenticated
  using (utilizador = (select auth.uid()));
create policy "guardar" on public.guardados for insert to authenticated
  with check (utilizador = (select auth.uid()));
create policy "tirar dos guardados" on public.guardados for delete to authenticated
  using (utilizador = (select auth.uid()));

create policy "denunciar" on public.denuncias for insert to authenticated
  with check (utilizador = (select auth.uid()));

-- ---------- 5. Imagens das publicações ----------
-- O bucket 'publicacoes' é criado pela ferramenta de armazenamento, não por SQL.

create policy "publicacoes: enviar para a minha pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'publicacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "publicacoes: alterar a minha pasta" on storage.objects
  for update to authenticated
  using (bucket_id = 'publicacoes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'publicacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "publicacoes: apagar da minha pasta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'publicacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);
