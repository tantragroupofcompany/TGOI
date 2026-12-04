/**
 * TGOI — Leadership public data (Phase 2).
 *
 * Detailed leadership profiles for the /leadership page. All names, photos,
 * and narrative text below are clearly-identified placeholders to be replaced
 * with verified information before public launch. Nothing here invents
 * factual claims about real individuals.
 *
 * This structure is designed to migrate cleanly to a database in Phases 4–5
 * and to support unlimited future leadership members.
 */

export type LeaderProfile = {
  /** Stable identifier used for anchors and as a DB primary key later. */
  id: string;
  /** Short role label shown on the profile (e.g. "FOUNDER"). */
  role: string;
  /** Placeholder full name. */
  name: string;
  /** Path to a published photo, or null to render the placeholder art. */
  photo: string | null;
  /** Accessible description of the photo / placeholder. */
  photoAlt: string;
  /** Professional biography. */
  biography: string;
  /** Heading for the profile's personal insight (varies by role). */
  insightHeading: string;
  /** The personal insight / vision / philosophy / strategy statement. */
  insightStatement: string;
  /** Heading for the leader's message. */
  messageHeading: string;
  /** The leader's message text. */
  message: string;
};

export const founder: LeaderProfile = {
  id: "founder",
  role: "FOUNDER",
  name: "NILESH J JADAV",
  photo: null,
  photoAlt:
    "Professional photo of the Founder of Tantra Group of Industries (placeholder)",
  biography: "Professional biography awaiting publication.",
  insightHeading: "Leadership Vision",
  insightStatement: "",
  messageHeading: "Founder Message",
  message: "Official message awaiting publication.",
};

export const chairman: LeaderProfile = {
  id: "chairman",
  role: "CHAIRMAN",
  name: "NAYNA J JADAV",
  photo: null,
  photoAlt:
    "Professional photo of the Chairman of Tantra Group of Industries (placeholder)",
  biography: "Professional biography awaiting publication.",
  insightHeading: "Leadership Philosophy",
  insightStatement: "",
  messageHeading: "Chairman Message",
  message: "Official message awaiting publication.",
};

export const ceoMd: LeaderProfile = {
  id: "ceo-md",
  role: "CEO & MD",
  name: "JAYESH J JADAV",
  photo: null,
  photoAlt:
    "Professional photo of the CEO & Managing Director of Tantra Group of Industries (placeholder)",
  biography: "Professional biography awaiting publication.",
  insightHeading: "Business Strategy",
  insightStatement: "",
  messageHeading: "Leadership Message",
  message: "Official message awaiting publication.",
};

/** Ordered list used to render the /leadership page sections. */
export const leadershipProfiles: LeaderProfile[] = [founder, chairman, ceoMd];
