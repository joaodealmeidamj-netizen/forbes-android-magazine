-- 500 MB grátis por conta.
create or replace function public.limite_nuvem()
returns bigint language sql immutable set search_path = '' as $$
  select 524288000::bigint;
$$;

-- Espaço que a conta com sessão iniciada já usa, pelos ficheiros registados.
create or replace function public.espaco_usado_nuvem()
returns bigint language sql stable security invoker set search_path = '' as $$
  select coalesce(sum(tamanho), 0)::bigint from public.ficheiros_nuvem where dono = (select auth.uid());
$$;

-- Bytes realmente guardados na pasta da conta, no armazenamento "nuvem".
create or replace function public.bytes_guardados_nuvem()
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata->>'size')::bigint), 0)::bigint
  from storage.objects
  where bucket_id = 'nuvem' and name like (select auth.uid())::text || '/%';
$$;

create or replace function public.verificar_espaco_nuvem()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  usado bigint;
begin
  -- Dois envios ao mesmo tempo da mesma conta esperam um pelo outro.
  perform pg_advisory_xact_lock(hashtextextended(new.dono::text, 0));
  select coalesce(sum(tamanho), 0) into usado
    from public.ficheiros_nuvem where dono = new.dono and id <> new.id;
  if usado + new.tamanho > public.limite_nuvem() then
    raise exception 'Espaço da Nuvem cheio: cada conta tem 500 MB grátis.'
      using errcode = 'P0001', hint = 'limite_nuvem';
  end if;
  return new;
end;
$$;

create trigger ficheiros_nuvem_limite
  before insert or update of tamanho, dono on public.ficheiros_nuvem
  for each row execute function public.verificar_espaco_nuvem();

revoke execute on function public.limite_nuvem(), public.espaco_usado_nuvem(),
  public.bytes_guardados_nuvem(), public.verificar_espaco_nuvem() from public, anon;
revoke execute on function public.verificar_espaco_nuvem() from authenticated;
grant execute on function public.limite_nuvem(), public.espaco_usado_nuvem(),
  public.bytes_guardados_nuvem() to authenticated;

-- Conta cheia não envia mais nada para o armazenamento.
alter policy "nuvem: enviar para a minha pasta" on storage.objects
  with check (
    bucket_id = 'nuvem'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.bytes_guardados_nuvem()) < (select public.limite_nuvem())
  );