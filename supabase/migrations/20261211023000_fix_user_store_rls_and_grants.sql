-- Correcao pos-varredura de QA (10/dez/2026): o banco novo (projeto
-- lwufnkxhrxkwatotuvzg) foi montado sem parte da cadeia de migracoes e derivou:
--   * policies da user_store exigindo is_profile_verified (resquicio da era paga)
--     -> itens de "Meus links" sumiam da lista minutos depois (bug da varredura)
--   * grants de DML faltando para service_role/authenticated
--     -> envio de ticket em /suporte falhava
--   * policy "own sales delete" ausente em closed_sales
-- Esta migracao e idempotente e re-aplica a forma canonica: SemSite e 100%
-- gratis, nenhuma policy pode depender de verificacao/pagamento.

-- 1) user_store: dono puro, sem portao de verificacao
DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_store'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.user_store', p.policyname);
  END LOOP;
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'closed_sales'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.closed_sales', p.policyname);
  END LOOP;
END $$;

CREATE POLICY "own store select" ON public.user_store FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own store insert" ON public.user_store FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own store update" ON public.user_store FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own store delete" ON public.user_store FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 2) closed_sales: dono puro (forma canonica de 20261125173000)
CREATE POLICY "own sales select" ON public.closed_sales FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own sales insert" ON public.closed_sales FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own sales delete" ON public.closed_sales FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 3) Grants de DML que faltavam no rebuild
GRANT ALL ON public.tickets TO service_role;
GRANT ALL ON public.ticket_messages TO service_role;
GRANT ALL ON public.email_log TO service_role;
GRANT ALL ON public.user_store TO service_role;
GRANT ALL ON public.closed_sales TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_store TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.closed_sales TO authenticated;
GRANT SELECT ON public.osm_search_cache TO authenticated;
GRANT UPDATE (read_at) ON public.direct_messages TO authenticated;
