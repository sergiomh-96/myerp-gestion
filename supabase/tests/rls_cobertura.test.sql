begin;
select plan(2);

-- Red de seguridad: TODAS las tablas del esquema public deben tener RLS activado
select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and not c.relrowsecurity
  ),
  0,
  'Todas las tablas en public tienen ROW LEVEL SECURITY habilitado'
);

-- Y todas deben tener las 4 políticas (SELECT, INSERT, UPDATE, DELETE)
select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and (
        select count(distinct cmd)
        from pg_policies p
        where p.schemaname = 'public'
          and p.tablename = c.relname
          and p.cmd in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
      ) < 4
  ),
  0,
  'Todas las tablas en public tienen políticas explícitas para SELECT, INSERT, UPDATE y DELETE'
);

select * from finish();
rollback;
