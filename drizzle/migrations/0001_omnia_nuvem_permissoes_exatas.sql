revoke all on public.perfis, public.ficheiros_nuvem, public.links_partilha, public.albuns,
  public.albuns_ficheiros, public.albuns_membros, public.definicoes_nuvem from anon, authenticated;

grant select on public.perfis to authenticated;
grant update (nome) on public.perfis to authenticated;
grant select, insert, update, delete on public.ficheiros_nuvem, public.links_partilha, public.albuns to authenticated;
grant select, insert, delete on public.albuns_ficheiros, public.albuns_membros to authenticated;
grant select, insert, update on public.definicoes_nuvem to authenticated;