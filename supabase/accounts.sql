create table public.study_progress (
 student_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 revision integer not null default 0 check (revision>=0),
 progress jsonb check(progress is null or (jsonb_typeof(progress)='object' and octet_length(progress::text)<180000 and progress::text !~ '[<>&]')),
 saved_at timestamptz default now() not null
);
create table public.sprint_access (
 student_id uuid primary key references auth.users(id) on delete cascade,
 access_until timestamptz not null
);
alter table public.study_progress enable row level security;
alter table public.sprint_access enable row level security;
revoke all on public.study_progress, public.sprint_access from anon, authenticated, public;
grant select on public.study_progress, public.sprint_access to authenticated;
grant insert(student_id),update(revision,progress,saved_at) on public.study_progress to authenticated;
create policy read_own on public.study_progress for select to authenticated using ((select auth.uid())=student_id);
create policy insert_own on public.study_progress for insert to authenticated with check ((select auth.uid())=student_id);
create policy update_own on public.study_progress for update to authenticated using ((select auth.uid())=student_id) with check ((select auth.uid())=student_id);
create policy access_own on public.sprint_access for select to authenticated using ((select auth.uid())=student_id);
create function public.pinpoint_progress(expected integer default null, payload jsonb default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare me uuid:=auth.uid(); rec public.study_progress;
begin
if me is null then raise insufficient_privilege; end if;
insert into public.study_progress(student_id) values(me) on conflict do nothing;
if expected is null then
 select * into rec from public.study_progress where student_id=me;
else
 update public.study_progress set progress=payload,revision=revision+1,saved_at=now() where student_id=me and revision=expected returning * into rec;
 if not found then return jsonb_build_object('conflict',true); end if;
end if;
return jsonb_build_object('revision',rec.revision,'state',rec.progress,'access',exists(select 1 from public.sprint_access where student_id=me and access_until>now()));
end;$$;
revoke execute on function public.pinpoint_progress(integer,jsonb) from public,anon;
grant execute on function public.pinpoint_progress(integer,jsonb) to authenticated;
