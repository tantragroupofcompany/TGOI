export const governanceColumns =
  "SELECT legal_name,contact_email,contact_number,address,registration,revision,proposal,archive_reason,archived,approved FROM companies LIMIT 0";
export const runtimeGrants = `SELECT 1 AS ready WHERE
    EXISTS (SELECT 1 FROM public.corporate_migrations WHERE version=3)
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='media_assets' AND column_name='lifecycle')
    AND EXISTS (SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('public.executive_active_role') AND indisunique AND indisvalid)
    AND (SELECT count(*) FROM pg_trigger WHERE tgenabled IN ('O','A') AND
      (tgname,tgrelid) IN (('shoptantra_keep','public.companies'::regclass),('company_media','public.companies'::regclass),
      ('media_delete_guard','public.media_assets'::regclass),('leadership_media','public.leadership_members'::regclass),('branding_media','public.branding'::regclass),('editorial_media','public.editorial'::regclass)))=6
    AND current_setting('session_replication_role')='origin'
    AND NOT has_parameter_privilege(current_user,'session_replication_role','SET')
    AND NOT has_schema_privilege('public','CREATE')
    AND NOT EXISTS (SELECT FROM pg_roles WHERE (rolsuper OR rolcreaterole OR rolbypassrls) AND pg_has_role(oid,'MEMBER'))
    AND NOT EXISTS (SELECT FROM pg_database WHERE datname=current_database() AND pg_has_role(datdba,'MEMBER'))
    AND NOT EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND
      (pg_has_role(relowner,'MEMBER') OR has_table_privilege(oid,'TRUNCATE') OR has_table_privilege(oid,'TRIGGER')))
    AND NOT EXISTS (SELECT FROM pg_proc WHERE oid IN ('public.guard_shoptantra()'::regprocedure,'public.guard_media_references()'::regprocedure,'public.guard_media_deletion()'::regprocedure,'public.managed_image_key(text)'::regprocedure) AND pg_has_role(proowner,'MEMBER'))
    AND NOT has_table_privilege('public.corporate_migrations','INSERT,UPDATE,DELETE')
    AND NOT EXISTS (SELECT FROM (VALUES
      ('corporate_users','SELECT,UPDATE'),('corporate_sessions','SELECT,INSERT,UPDATE,DELETE'),
      ('settings','SELECT,INSERT,UPDATE,DELETE'),('companies','SELECT,INSERT,UPDATE'),
      ('submission_limits','SELECT,INSERT,UPDATE,DELETE'),('activity_logs','SELECT,INSERT'),
      ('media_assets','SELECT,INSERT,UPDATE'),('website_links','SELECT,INSERT,UPDATE,DELETE')
    ) AS t(tbl,ops), unnest(string_to_array(ops,',')) AS op WHERE NOT has_table_privilege('public.'||tbl,op))`;
