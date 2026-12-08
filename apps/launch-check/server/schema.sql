-- 장터에 올라온 글. db 컨테이너가 처음 뜰 때 자동으로 실행된다.
create table if not exists listings (
  id text primary key,
  status text not null default 'pending' check (status in ('pending', 'published', 'rejected', 'removed')),
  kind text not null check (kind in ('use', 'transfer')),
  name text not null,
  tagline text not null,
  description text not null,
  url text not null,
  price text not null,
  buy_link text not null,
  seller text not null,
  -- 우리가 판매자에게 연락할 때만 쓴다. 공개하지 않는다.
  seller_contact text not null,
  image_url text,
  readiness integer not null,
  stages jsonb not null,
  -- 판매자가 글을 내릴 때 쓰는 열쇠의 해시. 열쇠 자체는 저장하지 않는다.
  edit_token_hash text not null,
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create index if not exists listings_status_published_at on listings (status, published_at desc);

-- 카카오로 가입한 회원. 카카오가 준 번호·별명·사진만 가진다.
create table if not exists users (
  id text primary key,
  kakao_id text not null unique,
  nickname text not null,
  image_url text,
  status text not null default 'active' check (status in ('active', 'blocked')),
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

-- 로그인 상태. 쿠키에 든 열쇠의 해시만 저장한다.
create table if not exists sessions (
  token_hash text primary key,
  user_id text not null references users (id) on delete cascade,
  expires_at timestamptz not null
);

create index if not exists sessions_user_id on sessions (user_id);

alter table listings add column if not exists owner_id text references users (id) on delete set null;

create index if not exists listings_owner_id on listings (owner_id);

-- 날짜별로 몇 번 일어났는지만 센다. 누가, 어떤 주소를 넣었는지는 남기지 않는다.
create table if not exists daily_counts (
  day date not null,
  kind text not null,
  count integer not null default 0,
  primary key (day, kind)
);
