-- Operator-only, after a verified backup. Preserve independently edited values.
UPDATE contact_details SET phone='9099948941' WHERE id=1 AND phone='9099985145';
UPDATE contact_details SET email='tantragroupofindustries@yahoo.com' WHERE id=1 AND email='TANTRAGROUPOFINDUSTIRES@YAHOO.COM';
UPDATE leadership_members SET full_name='NILESH JADAV' WHERE id='founder' AND full_name='NILESH J JADAV';
UPDATE leadership_members SET full_name='JAYESH JADAV' WHERE id='ceo-md' AND full_name='JAYESH J JADAV';
UPDATE leadership_members SET full_name='NAYNA JADAV' WHERE id='chairman' AND full_name='NAYNA J JADAV';
