import "server-only";
import { backendEnabled } from "@/lib/backend-mode";

/** Keep published pages available even when an explicitly enabled backend is down. */
export async function readPublicBackend<T>(
  read: () => Promise<T>,
): Promise<T | null> {
  if (!backendEnabled()) return null;
  try {
    return await read();
  } catch {
    console.warn(
      "Public content database read unavailable; serving versioned content.",
    );
    return null;
  }
}
