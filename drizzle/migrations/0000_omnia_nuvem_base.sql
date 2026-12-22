-- ---------- 1. Tabelas ----------
create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  telefone text not null unique,
  omnia_id text not null unique,
  criado_em timestamptz not null default now()
);

create table public.ficheiros_nuvem (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  nome text not null,
  pasta text not null default '',
  tipo text,
  tamanho bigint not null default 0 check (tamanho >= 0),
  caminho_storage text not null unique,
  offline boolean not null default false,
  criado_em timestamptz not null default now(),
  constraint caminho_na_pasta_do_dono check (caminho_storage like dono::text || '/%')
);
create index ficheiros_nuvem_dono_idx on public.ficheiros_nuvem (dono, criado_em desc);

create table public.links_partilha (
  id uuid primary key default gen_random_uuid(),
  ficheiro_id uuid not null references public.ficheiros_nuvem(id) on delete cascade,
  dono uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  expira_em timestamptz,
  ativo boolean not null default true
);
create index links_partilha_ficheiro_idx on public.links_partilha (ficheiro_id);
create index links_partilha_dono_idx on public.links_partilha (dono);

create table public.albuns (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  nome text not null
);
create index albuns_dono_idx on public.albuns (dono);

create table public.albuns_ficheiros (
  album_id uuid not null references public.albuns(id) on delete cascade,
  ficheiro_id uuid not null references public.ficheiros_nuvem(id) on delete cascade,
  primary key (album_id, ficheiro_id)
);
create index albuns_ficheiros_ficheiro_idx on public.albuns_ficheiros (ficheiro_id);

create table public.albuns_membros (
  album_id uuid not null references public.albuns(id) on delete cascade,
  utilizador_id uuid not null references public.perfis(id) on delete cascade,
  primary key (album_id, utilizador_id)
);
create index albuns_membros_utilizador_idx on public.albuns_membros (utilizador_id, album_id);

create table public.definicoes_nuvem (
  utilizador_id uuid primary key references public.perfis(id) on delete cascade,
  copia_automatica boolean not null default false,
  so_wifi boolean not null default true
);

-- ---------- 2. Permissões ----------
grant select on public.perfis to authenticated;
grant update (nome) on public.perfis to authenticated;
grant select, insert, update, delete on public.ficheiros_nuvem, public.links_partilha, public.albuns to authenticated;
grant select, insert, delete on public.albuns_ficheiros, public.albuns_membros to authenticated;
grant select, insert, update on public.definicoes_nuvem to authenticated;
grant all on public.perfis, public.ficheiros_nuvem, public.links_partilha, public.albuns,
  public.albuns_ficheiros, public.albuns_membros, public.definicoes_nuvem to service_role;

-- ---------- 3. Funções de apoio (evitam políticas em círculo) ----------
create function public.meus_albuns() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.albuns where dono = auth.uid();
$$;

create function public.albuns_partilhados_comigo() returns setof uuid
language sql stable security definer set search_path = public as $$
  select album_id from public.albuns_membros where utilizador_id = auth.uid();
$$;

create function public.meus_ficheiros() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.ficheiros_nuvem where dono = auth.uid();
$$;

create function public.ficheiros_partilhados_comigo() returns setof uuid
language sql stable security definer set search_path = public as $$
  select af.ficheiro_id from public.albuns_ficheiros af
  join public.albuns_membros m on m.album_id = af.album_id
  where m.utilizador_id = auth.uid();
$$;

create function public.procurar_por_omnia_id(p_omnia_id text)
returns table (id uuid, nome text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome from public.perfis p where p.omnia_id = upper(trim(p_omnia_id));
$$;

create function public.gerar_omnia_id() returns text
language plpgsql volatile set search_path = public as $$
declare
  alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  novo text;
begin
  loop
    novo := 'OMN-';
    for i in 1..6 loop
      novo := novo || substr(alfabeto, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from public.perfis where omnia_id = novo);
  end loop;
  return novo;
end $$;

create function public.ao_criar_utilizador() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  pedido text := upper(coalesce(new.raw_user_meta_data ->> 'omnia_id', ''));
begin
  insert into public.perfis (id, nome, telefone, omnia_id)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), 'Utilizador'),
    split_part(new.email, '@', 1),
    case when pedido ~ '^OMN-[A-HJ-NP-Z2-9]{6}$'
              and not exists (select 1 from public.perfis where omnia_id = pedido)
         then pedido else public.gerar_omnia_id() end
  );
  insert into public.definicoes_nuvem (utilizador_id) values (new.id);
  return new;
end $$;

create trigger ao_criar_utilizador
  after insert on auth.users
  for each row execute function public.ao_criar_utilizador();

revoke execute on function public.meus_albuns(), public.albuns_partilhados_comigo(),
  public.meus_ficheiros(), public.ficheiros_partilhados_comigo(),
  public.procurar_por_omnia_id(text), public.gerar_omnia_id(),
  public.ao_criar_utilizador() from public, anon;
grant execute on function public.meus_albuns(), public.albuns_partilhados_comigo(),
  public.meus_ficheiros(), public.ficheiros_partilhados_comigo(),
  public.procurar_por_omnia_id(text) to authenticated, service_role;

-- ---------- 4. RLS ----------
alter table public.perfis enable row level security;
alter table public.ficheiros_nuvem enable row level security;
alter table public.links_partilha enable row level security;
alter table public.albuns enable row level security;
alter table public.albuns_ficheiros enable row level security;
alter table public.albuns_membros enable row level security;
alter table public.definicoes_nuvem enable row level security;

create policy "ver o meu perfil" on public.perfis
  for select to authenticated using (id = (select auth.uid()));
create policy "alterar o meu perfil" on public.perfis
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "ver os meus ficheiros e os partilhados comigo" on public.ficheiros_nuvem
  for select to authenticated
  using (dono = (select auth.uid()) or id in (select public.ficheiros_partilhados_comigo()));
create policy "criar ficheiros" on public.ficheiros_nuvem
  for insert to authenticated with check (dono = (select auth.uid()));
create policy "alterar os meus ficheiros" on public.ficheiros_nuvem
  for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "apagar os meus ficheiros" on public.ficheiros_nuvem
  for delete to authenticated using (dono = (select auth.uid()));

create policy "ver os meus links" on public.links_partilha
  for select to authenticated using (dono = (select auth.uid()));
create policy "criar links dos meus ficheiros" on public.links_partilha
  for insert to authenticated
  with check (dono = (select auth.uid()) and ficheiro_id in (select public.meus_ficheiros()));
create policy "alterar os meus links" on public.links_partilha
  for update to authenticated using (dono = (select auth.uid()))
  with check (dono = (select auth.uid()) and ficheiro_id in (select public.meus_ficheiros()));
create policy "apagar os meus links" on public.links_partilha
  for delete to authenticated using (dono = (select auth.uid()));

create policy "ver os meus álbuns e os partilhados comigo" on public.albuns
  for select to authenticated
  using (dono = (select auth.uid()) or id in (select public.albuns_partilhados_comigo()));
create policy "criar álbuns" on public.albuns
  for insert to authenticated with check (dono = (select auth.uid()));
create policy "alterar os meus álbuns" on public.albuns
  for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "apagar os meus álbuns" on public.albuns
  for delete to authenticated using (dono = (select auth.uid()));

create policy "ver ficheiros do álbum" on public.albuns_ficheiros
  for select to authenticated
  using (album_id in (select public.meus_albuns()) or album_id in (select public.albuns_partilhados_comigo()));
create policy "pôr os meus ficheiros no meu álbum" on public.albuns_ficheiros
  for insert to authenticated
  with check (album_id in (select public.meus_albuns()) and ficheiro_id in (select public.meus_ficheiros()));
create policy "tirar ficheiros do meu álbum" on public.albuns_ficheiros
  for delete to authenticated using (album_id in (select public.meus_albuns()));

create policy "ver membros" on public.albuns_membros
  for select to authenticated
  using (album_id in (select public.meus_albuns()) or utilizador_id = (select auth.uid()));
create policy "convidar para o meu álbum" on public.albuns_membros
  for insert to authenticated with check (album_id in (select public.meus_albuns()));
create policy "remover membro ou sair" on public.albuns_membros
  for delete to authenticated
  using (album_id in (select public.meus_albuns()) or utilizador_id = (select auth.uid()));

create policy "ver as minhas definições" on public.definicoes_nuvem
  for select to authenticated using (utilizador_id = (select auth.uid()));
create policy "criar as minhas definições" on public.definicoes_nuvem
  for insert to authenticated with check (utilizador_id = (select auth.uid()));
create policy "alterar as minhas definições" on public.definicoes_nuvem
  for update to authenticated
  using (utilizador_id = (select auth.uid())) with check (utilizador_id = (select auth.uid()));

-- ---------- 5. Armazenamento "nuvem": cada pessoa só na sua pasta ----------
create policy "nuvem: ler a minha pasta" on storage.objects
  for select to authenticated
  using (bucket_id = 'nuvem' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "nuvem: enviar para a minha pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'nuvem' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "nuvem: alterar a minha pasta" on storage.objects
  for update to authenticated
  using (bucket_id = 'nuvem' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'nuvem' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "nuvem: apagar da minha pasta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'nuvem' and (storage.foldername(name))[1] = (select auth.uid())::text);