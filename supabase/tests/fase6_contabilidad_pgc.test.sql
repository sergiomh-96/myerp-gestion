begin;
select plan(2);

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

do $$
declare
  v_org    text;
  v_emisor text;
  v_fact   text;
begin
  select id into v_org from public.organizaciones limit 1;
  select id into v_emisor from public.emisores where nif = '12345678Z' limit 1;

  insert into public.documentos_venta (organizacion_id, emisor_id, tipo, aplica_irpf, irpf_pct)
  values (v_org, v_emisor, 'factura', true, 15) returning id into v_fact;

  insert into public.documento_lineas (organizacion_id, documento_id, descripcion, cantidad, precio_unitario, iva_pct)
  values (v_org, v_fact, 'Servicio consultoría domótica', 1, 1000, 21);

  perform public.fn_emitir_factura(v_fact);
  perform public.fn_contabilizar_factura_venta(v_fact);
end;
$$;

-- Base 1000, IVA 210, IRPF 150, Total 1060 => DEBE: 430 (1060) + 473 (150) = 1210; HABER: 700 (1000) + 477 (210) = 1210
select is(
  (select sum(debe) from public.apuntes),
  (select sum(haber) from public.apuntes),
  'Partida doble cuadrada: SUM(debe) === SUM(haber)'
);

select is(
  (select sum(debe) from public.apuntes),
  1210.00::numeric(14,2),
  'Suma de apuntes igual a base + IVA (1210.00)'
);

select * from finish();
rollback;
