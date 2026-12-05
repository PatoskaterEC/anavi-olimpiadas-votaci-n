grant usage on schema anavi to anavi_app;
grant select on all tables in schema anavi to anavi_app;
grant update (revision) on anavi.ediciones to anavi_app;
grant update (bloqueada_en, validada_en) on anavi.jornadas to anavi_app;
grant insert, update on anavi.usuarios, anavi.fichas, anavi.puntajes to anavi_app;
grant insert, delete on anavi.jurado_jornadas, anavi.sesiones to anavi_app;
grant insert, update, delete on anavi.resoluciones_desempate to anavi_app;
grant insert on anavi.auditoria to anavi_app;
