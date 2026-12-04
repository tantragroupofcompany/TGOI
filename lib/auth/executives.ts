import "server-only";
export function executiveAccount(username: unknown, role: unknown) {
  return (
    (role === "FOUNDER" && username === "founder_2026") ||
    (role === "CEO" && username === "ceo_2026") ||
    (role === "CHAIRMAN" && username === "chairman_2026")
  );
}
