import { email, emailLink } from "../lib/contact";

export default function SiteFooter() {
  return (
    <footer className="mx-auto w-[86%] max-w-[1650px] pt-[max(30px,3.7vw)] pb-[max(22px,3.4vw)] max-[700px]:w-[90%] [&_a:hover]:text-white [&_a:hover]:underline">
      <div className="grid grid-cols-[1.3fr_1.2fr_1fr_1fr] gap-x-[3%] text-sm text-[#9f9f9f] max-[700px]:grid-cols-1 min-[430px]:max-[700px]:grid-cols-2 max-[700px]:gap-x-3 max-[700px]:gap-y-6 [&_h2]:mb-[.35em] [&_h2]:text-white [&_h2]:text-xl [&_li]:leading-[2.5] [&_p]:[overflow-wrap:anywhere] [&_p+h2]:mt-[2em]">
        <div>
          <h2>PRIME DETAILING</h2>
          <p className="leading-[2.5]">
            Instagram
            <br />
            Facebook
            <br />
            Youtube
          </p>
          <h2>CONTACT US</h2>
          <p className="leading-[2.5]">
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
        <div>
          <h2>PRIVATE JOURNAL</h2>
          <p className="max-w-[16em] leading-tight">
            Receive exclusive guidance on paint preservation and studio news.
          </p>
          <a
            className="mt-[1.1em] flex justify-between gap-2 rounded-[10px] border border-[#4d4d4d] bg-[#191919] px-[.75em] py-[.55em] text-[#9f9f9f]"
            href={emailLink("Private Journal subscription request")}
          >
            Subscribe by email <span className="text-[#ffc327]" aria-hidden="true">→</span>
          </a>
        </div>
      </div>
      <div className="mt-[max(30px,5.2vw)] flex flex-wrap justify-between gap-4 text-xs text-[#9f9f9f]">
        <span>© 2026 Prime Detailing Ltd. All rights reserved.</span>
        <div className="flex flex-wrap gap-[1.5em]">
          <span>Privacy Policy</span>
          <span>Terms of Service</span>
          <span>Warranty Terms</span>
        </div>
      </div>
    </footer>
  );
}
