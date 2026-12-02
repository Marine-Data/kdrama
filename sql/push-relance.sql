-- KDRAMAtic — notification push « une amie vient de finir un drama que tu as vu ».
-- La fonction send-push (supabase/functions/send-push) prévient les personnes qui la suivent et ont vu le même drama.
create trigger trg_push_mes_visionnages after insert on public.mes_visionnages
  for each row execute function public.trigger_send_push();
