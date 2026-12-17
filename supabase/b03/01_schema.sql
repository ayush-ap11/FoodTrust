-- FoodTrust B03 (Refined against Expo SDK 58 app models).
-- Run once in the DEV project's SQL Editor after checking the app mapping.
-- Requires Supabase roles and auth.users. A name collision aborts this transaction.
begin;
set local lock_timeout = '5s';

create table public.ft_profiles (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete restrict,
 local_id text not null check (btrim(local_id)<>''),
 full_name text, phone text, email text,
 locale text check(locale in ('en','hi','mr')),
 adult_confirmed boolean, role_id text, experience_id text,
 training_status text, fostac_status text,
 is_completed boolean not null default false,
 unique(owner_id,local_id), unique(owner_id,id)
);

create table public.ft_businesses (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, profile_id uuid not null, local_id text not null,
 name text, establishment_type text, established_year integer check(established_year>0),
 handlers integer check(handlers>=0), customer_volume jsonb,
 preparation_location text, services text[] not null default '{}',
 address jsonb not null default '{}' check(jsonb_typeof(address)='object'),
 pin text check(pin ~ '^[1-9][0-9]{5}$'),
 dietary_id text, practices jsonb not null default '{}' check(jsonb_typeof(practices)='object'),
 schedule_mode text,
 needs_schedule_confirmation boolean not null default false,
 schedule_preferences jsonb not null default '{}' check(jsonb_typeof(schedule_preferences)='object'),
 onboarding_step text, onboarding_subview text,
 accuracy_confirmed boolean not null default false,
 completed_at timestamptz,
 unique(owner_id,local_id), unique(owner_id,id),
 foreign key(owner_id,profile_id) references public.ft_profiles(owner_id,id)
);
create index ft_business_profile on public.ft_businesses(owner_id,profile_id);

create table public.ft_hours (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, business_id uuid not null,
 unique(owner_id,business_id,id),
 foreign key(owner_id,business_id) references public.ft_businesses(owner_id,id),
 weekday smallint not null check(weekday between 1 and 7), -- Monday=1
 mode text not null check(mode in ('closed','open','all_day')),
 opens time, closes time, -- local India time, closing earlier means next day
 check((mode='open' and opens is not null and closes is not null and opens<>closes
   and opens<time '24:00' and closes<time '24:00') or
   (mode<>'open' and opens is null and closes is null)),
 unique(owner_id,business_id,weekday)
);

create table public.ft_categories (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, business_id uuid not null,
 unique(owner_id,business_id,id),
 foreign key(owner_id,business_id) references public.ft_businesses(owner_id,id),
 category_id text not null, is_primary boolean not null default false, custom_label text,
 unique(owner_id,business_id,category_id)
);

create table public.ft_foods (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, business_id uuid not null,
 unique(owner_id,business_id,id),
 foreign key(owner_id,business_id) references public.ft_businesses(owner_id,id),
 food_id text not null, custom_label text not null default '',
 unique(owner_id,business_id,food_id,custom_label)
);

create table public.ft_registrations (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, business_id uuid not null,
 unique(owner_id,business_id,id),
 foreign key(owner_id,business_id) references public.ft_businesses(owner_id,id),
 declaration text not null default '',
 client_status text not null default 'NOT_PROVIDED',
 licence_number text check(licence_number ~ '^[0-9]{14}$'),
 registered_name text, registered_address jsonb, issued_on date, validity_mode text,
 printed_expiry date, application_reference text, vendor_reference text, authority text,
 details jsonb not null default '{}',
 accuracy_confirmed boolean not null default false,
 last_step text,
 confirmed_at timestamptz,
 unique(owner_id,business_id)
);

create table public.ft_documents (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, business_id uuid not null,
 local_id text check(local_id is null or btrim(local_id)<>''),
 unique(owner_id,business_id,id),
 unique(owner_id,business_id,local_id),
 foreign key(owner_id,business_id) references public.ft_businesses(owner_id,id),
 kind text not null, registration_id uuid, original_name text,
 client_status text not null default 'SAVED_LOCALLY',
 metadata jsonb not null default '{}',
 bucket text not null, object_path text not null, mime text not null,
 size_bytes bigint not null check(size_bytes>0), unique(bucket,object_path),
 foreign key(owner_id,business_id,registration_id)
 references public.ft_registrations(owner_id,business_id,id)
);

create table public.ft_assessments (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, business_id uuid not null,
 local_id text check(local_id is null or btrim(local_id)<>''),
 premises_local_id text check(premises_local_id is null or btrim(premises_local_id)<>''),
 unique(owner_id,business_id,id),
 unique(owner_id,business_id,local_id),
 foreign key(owner_id,business_id) references public.ft_businesses(owner_id,id),
 questionnaire_version text, state text not null default 'draft', current_question text,
 applicable_ids text[] not null default '{}',
 completed_categories text[] not null default '{}',
 linked_evidence_ids text[] not null default '{}',
 premises_status text, premises_last_step text,
 started_at timestamptz, completed_at timestamptz
);

create table public.ft_answers (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, business_id uuid not null,
 unique(owner_id,business_id,id),
 foreign key(owner_id,business_id) references public.ft_businesses(owner_id,id),
 assessment_id uuid not null, question_id text not null, answer jsonb not null,
 question_version integer not null default 1 check(question_version>0),
 answered_at timestamptz,
 active boolean not null default true, unique(owner_id,business_id,assessment_id,question_id),
 foreign key(owner_id,business_id,assessment_id)
 references public.ft_assessments(owner_id,business_id,id)
);

create table public.ft_evidence (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, business_id uuid not null,
 local_id text check(local_id is null or btrim(local_id)<>''),
 unique(owner_id,business_id,id),
 unique(owner_id,business_id,local_id),
 foreign key(owner_id,business_id) references public.ft_businesses(owner_id,id),
 assessment_id uuid not null, requirement_id text not null,
 response text not null check(response in ('captured','unavailable','not_applicable','pending')),
 requirement_status text not null default 'not_started',
 evidence_status text not null default 'SAVED_LOCALLY',
 reason text, bucket text, object_path text, thumbnail_path text, captured_at timestamptz,
 location_status text, latitude double precision check(latitude between -90 and 90),
 longitude double precision check(longitude between -180 and 180),
 accuracy_m double precision check(accuracy_m>=0), location_at timestamptz,
 sha256 text check(sha256 ~ '^[a-f0-9]{64}$'), metadata jsonb not null default '{}',
 check((latitude is null)=(longitude is null)),
 check((response='captured' and bucket is not null and object_path is not null and captured_at is not null)
 or (response<>'captured' and bucket is null and object_path is null and thumbnail_path is null)),
 unique(bucket,object_path),
 foreign key(owner_id,business_id,assessment_id)
 references public.ft_assessments(owner_id,business_id,id)
);

-- Separate trusted decisions. Never grant app users write access.
create table public.ft_reviews (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, business_id uuid not null,
 unique(owner_id,business_id,id),
 foreign key(owner_id,business_id) references public.ft_businesses(owner_id,id),
 registration_id uuid not null, decision text not null, reviewed_at timestamptz not null default now(),
 reviewed_version bigint not null check(reviewed_version>0),
 foreign key(owner_id,business_id,registration_id)
 references public.ft_registrations(owner_id,business_id,id)
);

create unique index ft_one_primary on public.ft_categories(owner_id,business_id) where is_primary;
create index ft_doc_registration on public.ft_documents(owner_id,business_id,registration_id);
create index ft_evidence_session on public.ft_evidence(owner_id,business_id,assessment_id);
create index ft_review_registration on public.ft_reviews(owner_id,business_id,registration_id);

create function public.ft_stamp_v1() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
   new.created_at=statement_timestamp();
   new.revision=1;
 else
   if new.id<>old.id or new.owner_id<>old.owner_id then
     raise exception 'Immutable FoodTrust identifier';
   end if;
   new.created_at=old.created_at;
   new.revision=old.revision+1;
 end if;
 new.updated_at=statement_timestamp();
 return new;
end;
$$;
revoke all on function public.ft_stamp_v1() from public,anon,authenticated;

alter table public.ft_profiles
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_profiles
 for each row execute function public.ft_stamp_v1();
alter table public.ft_profiles enable row level security;
revoke all on table public.ft_profiles from public,anon,authenticated;

alter table public.ft_businesses
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_businesses
 for each row execute function public.ft_stamp_v1();
alter table public.ft_businesses enable row level security;
revoke all on table public.ft_businesses from public,anon,authenticated;

alter table public.ft_hours
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_hours
 for each row execute function public.ft_stamp_v1();
alter table public.ft_hours enable row level security;
revoke all on table public.ft_hours from public,anon,authenticated;

alter table public.ft_categories
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_categories
 for each row execute function public.ft_stamp_v1();
alter table public.ft_categories enable row level security;
revoke all on table public.ft_categories from public,anon,authenticated;

alter table public.ft_foods
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_foods
 for each row execute function public.ft_stamp_v1();
alter table public.ft_foods enable row level security;
revoke all on table public.ft_foods from public,anon,authenticated;

alter table public.ft_registrations
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_registrations
 for each row execute function public.ft_stamp_v1();
alter table public.ft_registrations enable row level security;
revoke all on table public.ft_registrations from public,anon,authenticated;

alter table public.ft_documents
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_documents
 for each row execute function public.ft_stamp_v1();
alter table public.ft_documents enable row level security;
revoke all on table public.ft_documents from public,anon,authenticated;

alter table public.ft_assessments
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_assessments
 for each row execute function public.ft_stamp_v1();
alter table public.ft_assessments enable row level security;
revoke all on table public.ft_assessments from public,anon,authenticated;

alter table public.ft_answers
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_answers
 for each row execute function public.ft_stamp_v1();
alter table public.ft_answers enable row level security;
revoke all on table public.ft_answers from public,anon,authenticated;

alter table public.ft_evidence
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_evidence
 for each row execute function public.ft_stamp_v1();
alter table public.ft_evidence enable row level security;
revoke all on table public.ft_evidence from public,anon,authenticated;

alter table public.ft_reviews
 add column created_at timestamptz not null default now(),
 add column updated_at timestamptz not null default now(),
 add column revision bigint not null default 1;
create trigger ft_stamp before insert or update on public.ft_reviews
 for each row execute function public.ft_stamp_v1();
alter table public.ft_reviews enable row level security;
revoke all on table public.ft_reviews from public,anon,authenticated;

commit;
