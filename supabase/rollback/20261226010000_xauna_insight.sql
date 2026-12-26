-- Removes generated readings and pending claims. Disable the endpoint first.
begin;
drop function public.xauna_insight(uuid,uuid,text,jsonb,uuid,text,text,text,uuid,text);
drop table xauna_private.insights;
delete from xauna_private.action_limits where action in ('insight-request','insight-generate');
commit;
