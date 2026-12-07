// Compiled by the repository typecheck; removing the restriction invalidates the test.
import type { CorporateRole, LegacyDatabaseRole } from "../lib/auth/permissions";
type AssertNever<T extends never> = T;
export type LegacyCannotAuthenticate = AssertNever<Extract<LegacyDatabaseRole, CorporateRole>>;
