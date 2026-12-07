import { email, emailLink } from "../lib/contact";

export default function SiteFooter() {
  return (
    <footer className="footer wrap">
      <div className="footer-grid">
        <div>
          <h2>PRIME DETAILING</h2>
          <p>
            Instagram
            <br />
            Facebook
            <br />
            Youtube
          </p>
          <h2>CONTACT US</h2>
          <p>
            <a href="tel:+306939949788">+30 693 994 9788</a>
            <br />
            <a href={`mailto:${email}`}>{email}</a>
          </p>
        </div>
        <div>
          <h2>SERVICES</h2>
          <ul>
            {[
              "Ceramic Coating",
              "Paint Correction",
              "Paint Protection Film (PPF)",
              "Exterior Detailing",
              "Interior Detailing",
            ].map((title) => (
              <li key={title}>
                <a href={emailLink(`Enquiry about ${title}`)}>{title}</a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>PAGES</h2>
          <ul>
            {[
              ["Home", "#home"],
              ["About Us", "#about"],
              ["Services", "#services"],
              ["Collection", "#collection"],
              ["Booking", "#contact"],
            ].map(([label, url]) => (
              <li key={url}>
                <a href={url}>{label}</a>
              </li>
            ))}
          </ul>
        </div>
        <div className="journal">
          <h2>PRIVATE JOURNAL</h2>
          <p>
            Receive exclusive guidance on paint preservation and studio news.
          </p>
          <a
            className="journal-link"
            href={emailLink("Private Journal subscription request")}
          >
            Subscribe by email <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
      <div className="footer-legal">
        <span>© 2026 Prime Detailing Ltd. All rights reserved.</span>
        <div>
          <span>Privacy Policy</span>
          <span>Terms of Service</span>
          <span>Warranty Terms</span>
        </div>
      </div>
    </footer>
  );
}
