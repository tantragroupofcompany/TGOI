export function Field({
  name,
  label,
  type = "text",
  value = "",
  optional = false,
}: {
  name: string;
  label: string;
  type?: string;
  value?: string;
  optional?: boolean;
}) {
  return (
    <label>
      {label}
      {type === "textarea" ? (
        <textarea name={name} defaultValue={value} required={!optional} />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value}
          required={!optional}
        />
      )}
    </label>
  );
}
export function Identity() {
  return (
    <>
      <Field name="name" label="Full name" />
      <Field name="email" label="Email" type="email" />
      <Field name="mobile" label="Mobile number" type="tel" />
    </>
  );
}
