create policy "publicacoes: ver imagens com sessão" on storage.objects
  for select to authenticated
  using (bucket_id = 'publicacoes');

create index comentarios_autor_idx on public.comentarios (autor);
create index comunidades_criador_idx on public.comunidades (criador);
create index denuncias_utilizador_idx on public.denuncias (utilizador);