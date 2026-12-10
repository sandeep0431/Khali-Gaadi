import Link from "next/link";
import { Phone, ArrowRight } from "lucide-react";

export default function HomePage() {
  return (
    <main className="container">
      <div className="landing-grid" style={{ marginTop: 12 }}>
        <section style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <h1>
            Trucks leave full and come back empty. Khali Gaadi finds them a load
            with one missed call.
          </h1>

          <div
            className="panel"
            style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}
          >
            <p>
              <strong>1. Missed call and Odia voice note.</strong> A driver on
              a basic keypad phone calls once, presses 1 to consent, and speaks
              where they are and where they are heading.
            </p>
            <p>
              <strong>2. Route match by SMS.</strong> The system matches open
              loads within 30 km on Odisha corridors and texts one offer at a
              time. The driver replies YES or NO.
            </p>
            <p>
              <strong>3. Human-approved contact reveal.</strong> Numbers stay
              masked until an ops reviewer checks vehicle verification and
              clicks Reveal contacts.
            </p>
          </div>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link href="/sim" className="btn btn-primary">
              <Phone size={16} aria-hidden="true" />
              Open phone simulator
            </Link>
            <Link href="/driver" className="btn">
              Smartphone voice
            </Link>
            <Link href="/trader" className="btn">
              Post a load
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/ops" className="btn">
              Open ops dashboard
            </Link>
          </div>
        </section>

        <aside aria-label="Phone simulator preview">
          <div className="phone-shell">
            <div className="phone-speaker" />
            <div className="phone-lcd" style={{ minHeight: 200 }}>
              <div className="phone-lcd-header">
                <span>KHALI GAADI</span>
                <span>90XXXXXX01</span>
              </div>
              <div className="phone-msg">
                New SMS (1)
              </div>
              <div className="phone-msg plate-enter">
                Load <span className="plate">M-123</span>: 2 t rice, Cuttack to
                Khurda, ₹3,200. Pickup by 02:30 pm. Reply YES M123 or NO M123
              </div>
              <div className="phone-msg phone-msg-in">
                &gt; YES M123
              </div>
              <div className="phone-msg">
                Accepted M123. Ops will confirm and send trader number shortly.
              </div>
            </div>
            <div className="phone-actions">
              <Link href="/sim" className="phone-key phone-key-call">
                <Phone size={15} aria-hidden="true" />
                Try live
              </Link>
              <Link href="/sim" className="phone-key phone-key-rec">
                Record
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
