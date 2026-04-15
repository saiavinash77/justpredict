create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.contest_config (
  id text primary key default 'main',
  contest_open boolean not null default true,
  deadline timestamptz not null default (timezone('utc', now()) + interval '7 days'),
  verification_date timestamptz not null default (timezone('utc', now()) + interval '14 days'),
  results_published boolean not null default false,
  reward_description text not null default 'Top 10 closest predictors win scholarships!',
  announcement text not null default 'Submit your predictions before results drop!',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.predictions (
  id uuid primary key default gen_random_uuid(),
  hall_ticket text not null unique,
  name text not null,
  dob date,
  year_of_study text not null check (year_of_study in ('1st Year', '2nd Year')),
  district text,
  parent_phone text,
  student_group text not null check (student_group in ('MPC', 'BiPC', 'CEC', 'HEC')),
  writing_eamcet boolean not null default false,
  eamcet_estimated_score integer,
  predicted_scores jsonb not null,
  actual_scores jsonb,
  error_score integer,
  verified_status text not null default 'PENDING'
    check (verified_status in ('PENDING', 'VERIFIED', 'FAILED', 'INVALID')),
  verification_queued_at timestamptz,
  submitted_at timestamptz not null default timezone('utc', now()),
  verified_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_predictions_verified_error
  on public.predictions (verified_status, error_score);

create index if not exists idx_predictions_queue
  on public.predictions (verified_status, verification_queued_at);

drop trigger if exists contest_config_set_updated_at on public.contest_config;
create trigger contest_config_set_updated_at
before update on public.contest_config
for each row execute function public.set_updated_at();

drop trigger if exists predictions_set_updated_at on public.predictions;
create trigger predictions_set_updated_at
before update on public.predictions
for each row execute function public.set_updated_at();

insert into public.contest_config (id)
values ('main')
on conflict (id) do nothing;

alter table public.contest_config enable row level security;
alter table public.predictions enable row level security;
