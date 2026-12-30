create table if not exists public.store_admins (
    user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.products (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(btrim(name)) between 1 and 80),
    category text not null default '' check (char_length(category) <= 50),
    description text not null default '' check (char_length(description) <= 1000),
    size text not null check (char_length(btrim(size)) between 1 and 20),
    color text not null default '' check (char_length(color) <= 40),
    stock integer not null default 0 check (stock >= 0),
    price numeric(10, 2) not null check (price > 0),
    image_url text not null default '' check (char_length(image_url) <= 2048),
    image_url_2 text not null default '' check (char_length(image_url_2) <= 2048),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.products
    add column if not exists image_url_2 text not null default '' check (char_length(image_url_2) <= 2048);

create table if not exists public.sales (
    id uuid primary key default gen_random_uuid(),
    product_id uuid references public.products (id) on delete set null,
    name text not null,
    size text not null,
    color text not null default '',
    quantity integer not null check (quantity > 0),
    customer text not null default '' check (char_length(customer) <= 80),
    unit_price numeric(10, 2) not null check (unit_price > 0),
    total numeric(12, 2) not null check (total > 0),
    created_at timestamptz not null default now()
);

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.store_admins
        where user_id = (select auth.uid())
    );
$$;

revoke all on function public.is_store_admin() from public, anon;
grant execute on function public.is_store_admin() to authenticated;

alter table public.store_admins enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;

drop policy if exists "Admins can read their own access" on public.store_admins;
create policy "Admins can read their own access"
    on public.store_admins for select to authenticated
    using ((select auth.uid()) = user_id);

drop policy if exists "Anyone can view available products" on public.products;
create policy "Anyone can view available products"
    on public.products for select to anon, authenticated
    using (stock > 0);

drop policy if exists "Store admins can view all products" on public.products;
create policy "Store admins can view all products"
    on public.products for select to authenticated
    using ((select public.is_store_admin()));

drop policy if exists "Store admins can insert products" on public.products;
create policy "Store admins can insert products"
    on public.products for insert to authenticated
    with check ((select public.is_store_admin()));

drop policy if exists "Store admins can update products" on public.products;
create policy "Store admins can update products"
    on public.products for update to authenticated
    using ((select public.is_store_admin()))
    with check ((select public.is_store_admin()));

drop policy if exists "Store admins can delete products" on public.products;
create policy "Store admins can delete products"
    on public.products for delete to authenticated
    using ((select public.is_store_admin()));

drop policy if exists "Store admins can read sales" on public.sales;
create policy "Store admins can read sales"
    on public.sales for select to authenticated
    using ((select public.is_store_admin()));

create or replace function public.record_sale(p_product_id uuid, p_quantity integer, p_customer text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    selected_product public.products%rowtype;
    new_sale_id uuid;
begin
    if not (select public.is_store_admin()) then
        raise exception 'Acesso não autorizado';
    end if;
    if p_quantity is null or p_quantity < 1 or char_length(coalesce(p_customer, '')) > 80 then
        raise exception 'Dados da venda inválidos';
    end if;

    update public.products
    set stock = stock - p_quantity, updated_at = now()
    where id = p_product_id and stock >= p_quantity
    returning * into selected_product;
    if not found then
        raise exception 'Produto inexistente ou estoque insuficiente';
    end if;

    insert into public.sales (product_id, name, size, color, quantity, customer, unit_price, total)
    values (
        selected_product.id, selected_product.name, selected_product.size, selected_product.color,
        p_quantity, coalesce(p_customer, ''), selected_product.price, selected_product.price * p_quantity
    )
    returning id into new_sale_id;
    return new_sale_id;
end;
$$;

create or replace function public.delete_sale(p_sale_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    selected_sale public.sales%rowtype;
begin
    if not (select public.is_store_admin()) then
        raise exception 'Acesso não autorizado';
    end if;

    select * into selected_sale
    from public.sales
    where id = p_sale_id
    for update;
    if not found then
        raise exception 'Venda não encontrada';
    end if;

    if selected_sale.product_id is not null then
        update public.products
        set stock = stock + selected_sale.quantity, updated_at = now()
        where id = selected_sale.product_id;
    end if;
    delete from public.sales where id = selected_sale.id;
end;
$$;

revoke all on function public.record_sale(uuid, integer, text) from public, anon;
revoke all on function public.delete_sale(uuid) from public, anon;
grant execute on function public.record_sale(uuid, integer, text) to authenticated;
grant execute on function public.delete_sale(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can view product photos" on storage.objects;
create policy "Anyone can view product photos"
    on storage.objects for select to anon, authenticated
    using (bucket_id = 'product-images');

drop policy if exists "Store admins can upload product photos" on storage.objects;
create policy "Store admins can upload product photos"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'product-images' and (select public.is_store_admin()));

drop policy if exists "Store admins can update product photos" on storage.objects;
create policy "Store admins can update product photos"
    on storage.objects for update to authenticated
    using (bucket_id = 'product-images' and (select public.is_store_admin()))
    with check (bucket_id = 'product-images' and (select public.is_store_admin()));

drop policy if exists "Store admins can delete product photos" on storage.objects;
create policy "Store admins can delete product photos"
    on storage.objects for delete to authenticated
    using (bucket_id = 'product-images' and (select public.is_store_admin()));

grant select, insert, update, delete on public.products to anon, authenticated;
grant select on public.sales to authenticated;
grant select on public.store_admins to authenticated;
