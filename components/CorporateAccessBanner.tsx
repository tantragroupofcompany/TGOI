import Link from "next/link";
import Image from "next/image";
export default function CorporateAccessBanner() {
  return (
    <aside className="mx-auto flex max-w-7xl items-center gap-4 px-6 py-5">
      <Image src="/images/tgoi-logo.webp" alt="TGOI" width={60} height={40} />
      <Link className="text-sm underline" href="/corporate/login">
        Corporate Access
      </Link>
    </aside>
  );
}
