-- Demos criadas por IA: especificação de design (paleta, tipografia, hero, textos) salva por demonstração.
ALTER TABLE public.site_demonstrations ADD COLUMN IF NOT EXISTS design jsonb;
