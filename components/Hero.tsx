import Image from "next/image";
import Link from "next/link";
export default function Hero() {
  return (
    <section className="hero-panel">
      <div className="wrap">
        <Image
          src="/logo/official.webp"
          alt="TANTRA GROUP OF INDUSTRIES"
          width={116}
          height={77}
          className="mb-4 rounded bg-white object-contain"
        />
        <div className="kicker">Tantra Group of Industries</div>
        <h1>
          Building businesses.
          <br />
          <em>Creating opportunities.</em>
        </h1>
        <p>
          Discover the businesses, people and ideas that shape our group across
          commerce, technology and services.
        </p>
        <div className="actions">
          <Link className="cta" href="/company">
            Explore our group <span>→</span>
          </Link>
          <Link className="ghost" href="/introduction">
            Our introduction
          </Link>
        </div>
      </div>
    </section>
  );
}
