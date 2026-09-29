-- Supabase's optional automatic-RLS helper is an event-trigger function, not
-- an application RPC. It must not be callable through the exposed API schema.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
