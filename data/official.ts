// Translate only the superseded seed values; leave customized database records untouched.
export function officialValue(value: string): string {
  const replacements: Record<string, string> = {
    "NILESH J JADAV": "NILESH JADAV",
    "JAYESH J JADAV": "JAYESH JADAV",
    "NAYNA J JADAV": "NAYNA JADAV",
    "[ Founder Full Name ]": "NILESH JADAV",
    "[ CEO & MD Full Name ]": "JAYESH JADAV",
    "[ Chairman Full Name ]": "NAYNA JADAV",
    "info@tantragroup.com": "tantragroupofindustries@yahoo.com",
    "+91 90000 00000": "+91 9099948941",
    "https://www.tantragroup.com": "https://tantragroupofindustries.online",
    "9099948941": "+91 9099948941",
    "9099985145": "+91 9099948941",
    "TANTRAGROUPOFINDUSTIRES@YAHOO.COM": "tantragroupofindustries@yahoo.com",
  };
  return Object.hasOwn(replacements, value) ? replacements[value] : value;
}
export function telephoneHref(phone: string) {
  const digits = phone.replace(/[\s()-]/g, "");
  return "tel:" + (/^\d{10}$/.test(digits) ? "+91" : "") + digits;
}
