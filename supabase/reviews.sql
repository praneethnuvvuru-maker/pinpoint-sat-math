create table public.reviews(
 student_id uuid primary key default auth.uid() references auth.users on delete cascade,
 stars smallint not null check(stars between 1 and 5),
 comment text not null check(char_length(btrim(comment)) between 15 and 500),
 approved boolean not null default false,
 submitted_at timestamptz not null default now());
alter table public.reviews enable row level security;
revoke all on public.reviews from public, anon, authenticated;
grant insert(stars,comment) on public.reviews to authenticated;
grant select(stars,comment,submitted_at) on public.reviews to anon,authenticated;
grant all on public.reviews to service_role;
create policy approved_only on public.reviews for select to anon,authenticated using(approved);
create policy submit_after_diagnostic on public.reviews for insert to authenticated with check(student_id=(select auth.uid()) and not approved and exists (select 1 from public.study_progress p where p.student_id=(select auth.uid()) and jsonb_array_length(p.progress->'a')=15));
