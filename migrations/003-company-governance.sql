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
