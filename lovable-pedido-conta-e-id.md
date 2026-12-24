# Pedido ao Lovable: criar conta com idade e Omnia ID simples (OMN + números)

A app já está pronta para isto (`expo/app/criar-conta.tsx`, `expo/lib/omniaId.ts`, `expo/lib/birth.ts`).
Ao criar a conta, o telefone já envia `data_nascimento` (2001-04-09) e `genero` junto com o nome, e entende
os dois formatos de ID. Falta só a base de dados. Cola isto no chat do Lovable:

> Aplica esta alteração à base de dados da conta. Não mudes mais nada.

```sql
-- 1. Data de nascimento e género ficam no perfil (só o próprio utilizador vê a sua linha; a política já existe)
alter table public.perfis
  add column data_nascimento date,
  add column genero text;
alter table public.perfis
  add constraint perfis_genero_valido check (genero is null or genero in ('Feminino', 'Masculino'));
-- o telefone continua a só poder alterar o nome (grant update (nome) já existe): estas colunas só o gatilho abaixo escreve

-- 2. O ID passa a ser OMN e 7 números, por exemplo OMN4829105
create or replace function public.gerar_omnia_id() returns text
language plpgsql volatile set search_path = public as $$
declare
  novo text;
begin
  loop
    novo := 'OMN' || lpad(floor(random() * 10000000)::int::text, 7, '0');
    exit when not exists (select 1 from public.perfis where omnia_id = novo);
  end loop;
  return novo;
end $$;

-- 3. Criar a conta: guarda a idade e o género e recusa menores de 13 anos
create or replace function public.ao_criar_utilizador() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  pedido text := upper(coalesce(new.raw_user_meta_data ->> 'omnia_id', ''));
  sexo text := nullif(trim(new.raw_user_meta_data ->> 'genero'), '');
  nascimento date;
begin
  begin
    nascimento := (new.raw_user_meta_data ->> 'data_nascimento')::date;
  exception when others then
    nascimento := null;
  end;
  -- versões antigas da app não enviam a data: essas contas continuam a poder ser criadas
  if nascimento is not null and (nascimento > current_date - interval '13 years' or nascimento < date '1900-01-01') then
    raise exception 'idade_minima';
  end if;
  insert into public.perfis (id, nome, telefone, omnia_id, data_nascimento, genero)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), 'Utilizador'),
    split_part(new.email, '@', 1),
    case when pedido ~ '^OMN[0-9]{7}$'
              and not exists (select 1 from public.perfis where omnia_id = pedido)
         then pedido else public.gerar_omnia_id() end,
    nascimento,
    case when sexo in ('Feminino', 'Masculino') then sexo end
  );
  insert into public.definicoes_nuvem (utilizador_id) values (new.id);
  return new;
end $$;

-- 4. As contas que já existem passam também para o ID novo (o telefone lê o ID de novo ao entrar)
update public.perfis set omnia_id = public.gerar_omnia_id() where omnia_id !~ '^OMN[0-9]{7}$';
```

Depois de aplicado, atualiza os tipos gerados (`src/integrations/supabase/types.ts`).

Notas:
- Quem já tinha ID (por exemplo `OMN-7K2P9Q`) passa a ter um novo, só com números. Quem o tinha guardado como amigo
  ou em envios por ID tem de pedir o novo.
- Com 7 números há 10 milhões de IDs. Se passar de metade usada, aumenta-se para 8 números (a app já aceita de 6 a 9).
- A idade mínima também é verificada na app (`expo/lib/birth.ts`); o servidor repete a verificação para quem
  tente criar a conta sem passar pela app.
