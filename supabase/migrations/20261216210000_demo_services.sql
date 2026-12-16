-- Modo site refeito: serviços reais colhidos do site atual do negócio viram os itens da demo.
ALTER TABLE public.site_demonstrations ADD COLUMN IF NOT EXISTS services jsonb;
