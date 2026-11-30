-- Mídias da Biblioteca: vídeos (por link, tocados dentro do Zona) e imagens enviadas.
--
-- O app funciona sem esta tabela: a Biblioteca detecta a ausência e mostra a aba
-- Mídias vazia, com um aviso. Rodar esta migration apenas habilita o envio de mídias.
--
-- Cada pessoa só enxerga e altera as próprias mídias (RLS). A ligação com uma
-- partida é opcional e só pode apontar para uma análise da própria pessoa.
-- Apagar a análise NÃO apaga a mídia: ela só perde a ligação.
begin;

create table if not exists public.library_media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('video', 'image')),
  url text not null check (url ~* '^https?://'),
  provider text,
  thumbnail_url text check (thumbnail_url is null or thumbnail_url ~* '^https?://'),
  title text not null check (char_length(title) between 1 and 200),
  analysis_id uuid references public.analyses(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists library_media_user_created_idx on public.library_media (user_id, created_at desc);
create index if not exists library_media_analysis_idx on public.library_media (analysis_id);

alter table public.library_media enable row level security;

drop policy if exists "Usuario le as proprias midias" on public.library_media;
create policy "Usuario le as proprias midias"
  on public.library_media for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Usuario cria as proprias midias" on public.library_media;
create policy "Usuario cria as proprias midias"
  on public.library_media for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and (analysis_id is null or exists (
      select 1 from public.analyses a where a.id = analysis_id and a.user_id = auth.uid()
    ))
  );

drop policy if exists "Usuario altera as proprias midias" on public.library_media;
create policy "Usuario altera as proprias midias"
  on public.library_media for update
  to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (analysis_id is null or exists (
      select 1 from public.analyses a where a.id = analysis_id and a.user_id = auth.uid()
    ))
  );

drop policy if exists "Usuario apaga as proprias midias" on public.library_media;
create policy "Usuario apaga as proprias midias"
  on public.library_media for delete
  to authenticated
  using (user_id = auth.uid());

revoke all on table public.library_media from public, anon;
grant select, insert, update, delete on table public.library_media to authenticated;

notify pgrst, 'reload schema';
commit;