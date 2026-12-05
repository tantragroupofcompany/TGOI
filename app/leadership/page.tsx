import { permanentRedirect } from "next/navigation";
export default function LegacyLeadership() {
  permanentRedirect("/about");
}
