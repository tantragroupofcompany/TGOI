ALTER TABLE companies ADD COLUMN legal_name TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN contact_email TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN contact_number TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN address TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN registration TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN revision TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN proposal TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN archive_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE companies ADD COLUMN approved INTEGER NOT NULL DEFAULT 0;
-- end governance columns (offline importer boundary)
CREATE FUNCTION guard_shoptantra() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (lower(trim(OLD.name))='shoptantra' OR lower(OLD.id)='shoptantra') THEN
   IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Protected company'; END IF;
   IF (NEW.id<>OLD.id OR NEW.name<>OLD.name OR NEW.archived<>0 OR NEW.is_active<>1 OR NEW.status NOT IN ('LIVE','DEVELOPMENT','COMING_SOON')) THEN RAISE EXCEPTION 'Protected company'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER shoptantra_keep BEFORE DELETE OR UPDATE ON companies FOR EACH ROW EXECUTE FUNCTION guard_shoptantra();

-- Execute the entire file in one transaction (psql -1 or the offline importer).
CREATE UNIQUE INDEX IF NOT EXISTS executive_active_role ON corporate_users(role)
 WHERE is_active=1 AND role IN ('FOUNDER','CEO_MD','CHAIRMAN');
ALTER TABLE media_assets ADD COLUMN lifecycle text NOT NULL DEFAULT 'active'
 CHECK (lifecycle IN ('active','pending','deleted'));

-- Writers take a shared row lock until commit; deletion takes the conflicting
-- update lock before inspecting references in a subsequent READ COMMITTED query.
CREATE FUNCTION managed_image_key(ref text) RETURNS text LANGUAGE sql IMMUTABLE STRICT AS $$
 SELECT 'images/' || substring(split_part(split_part(ref,'?',1),'#',1) from '/(?:uploads|api/media)/([-a-zA-Z0-9_.]+)$')
$$;
CREATE FUNCTION guard_media_references() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog,public AS $$
DECLARE profile jsonb := to_jsonb(NEW); draft jsonb; field text; refs text[] := '{}'; ref text; state text;
BEGIN
 FOREACH field IN ARRAY TG_ARGV LOOP
   IF field='proposal' THEN
     draft := NULLIF(profile->>'proposal','')::jsonb;
     refs := refs || ARRAY[draft->>'image',draft->>'logo'];
   ELSE
     refs := array_append(refs, profile->>field);
   END IF;
 END LOOP;
 FOR ref IN SELECT DISTINCT managed_image_key(r) FROM unnest(refs) r WHERE managed_image_key(r) IS NOT NULL ORDER BY 1 LOOP
   SELECT lifecycle INTO state FROM public.media_assets WHERE key=ref FOR SHARE;
   IF state IS DISTINCT FROM 'active' THEN RAISE EXCEPTION USING ERRCODE='TG409', MESSAGE='Unavailable media reference'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER company_media BEFORE INSERT OR UPDATE OF image,logo,proposal ON companies FOR EACH ROW EXECUTE FUNCTION guard_media_references('image','logo','proposal');
CREATE TRIGGER leadership_media BEFORE INSERT OR UPDATE OF photo ON leadership_members FOR EACH ROW EXECUTE FUNCTION guard_media_references('photo');
CREATE TRIGGER editorial_media BEFORE INSERT OR UPDATE OF image ON editorial FOR EACH ROW EXECUTE FUNCTION guard_media_references('image');
CREATE TRIGGER branding_media BEFORE INSERT OR UPDATE OF logo_path,favicon_path ON branding FOR EACH ROW EXECUTE FUNCTION guard_media_references('logo_path','favicon_path');

-- Evaluate references as the migration owner so runtime RLS filters cannot hide a reference.
CREATE FUNCTION guard_media_deletion() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,public AS $$
BEGIN
 IF OLD.lifecycle='active' AND NEW.lifecycle='pending' AND EXISTS (
   SELECT FROM public.companies WHERE NEW.key IN (managed_image_key(logo),managed_image_key(image),
     managed_image_key(NULLIF(proposal,'')::jsonb->>'logo'), managed_image_key(NULLIF(proposal,'')::jsonb->>'image'))
   UNION ALL SELECT FROM public.leadership_members WHERE managed_image_key(photo)=NEW.key
   UNION ALL SELECT FROM public.editorial WHERE managed_image_key(image)=NEW.key
   UNION ALL SELECT FROM public.branding WHERE NEW.key IN (managed_image_key(logo_path),managed_image_key(favicon_path))
 ) THEN RAISE EXCEPTION USING ERRCODE='TG409', MESSAGE='Media is referenced'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER media_delete_guard BEFORE UPDATE OF lifecycle ON media_assets FOR EACH ROW EXECUTE FUNCTION guard_media_deletion();

CREATE TABLE corporate_migrations(version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT current_timestamp);
REVOKE ALL ON corporate_migrations FROM PUBLIC;
INSERT INTO corporate_migrations(version) VALUES(3);
