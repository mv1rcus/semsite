DROP POLICY IF EXISTS "own sales delete" ON public.closed_sales;
REVOKE DELETE ON public.closed_sales FROM authenticated, anon, public;