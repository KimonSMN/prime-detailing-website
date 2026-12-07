import "../styles/home.css";
import hero from "../assets/home/hero.png";
import paint from "../assets/home/paint.png";
import ceramic from "../assets/home/ceramic.png";
import full from "../assets/home/full.png";
import SiteNavigation from "../components/SiteNavigation";
import SiteFooter from "../components/SiteFooter";
import { emailLink } from "../lib/contact";

const services = [
  {
    title: "Paint Correction",
    image: paint,
    description:
      "Eliminate swirl marks, deep scratches and oxidation. Multi-stage machine polishing restores mirror clarity and depth to your vehicle's clear coat.",
  },
  {
    title: "Ceramic Coating",
    image: ceramic,
    description:
      "Ultra-durable, nano-ceramic protection engineered to guard against UV rays, chemicals, and environmental contaminants with intense hydrophobic shine.",
  },
  {
    title: "Full Detail",
    image: full,
    description:
      "An exhaustive reconditioning program. Complete exterior decontamination combined with deep interior sanitization to reset your vehicle to showroom standard.",
  },
];

export default function HomePage() {
  return (
    <div className="redesign-home">
      <header className="hero" id="home">
        <img className="hero-image" src={hero} alt="" fetchPriority="high" />
        <SiteNavigation />
        <div className="hero-copy wrap">
          <h1>
            <span>Protect.</span>
            <span>Restore.</span>
            <span>Perfect.</span>
          </h1>
          <p>Detailing in Athens</p>
        </div>
        <a className="explore" href="#about">
          SCROLL TO EXPLORE
        </a>
      </header>

      <main>
        <section className="about wrap rule" id="about">
          <h2 className="eyebrow">ABOUT PRIME DETAILING</h2>
          <p>
            We bring every vehicle to life through craftsmanship and precision.
            Trusted by owners who demand perfection, protection, and
            uncompromising quality.
          </p>
          <a className="home-outline eyebrow" href="#contact">
            WHO WE ARE
          </a>
        </section>

        <section className="services wrap rule" id="services">
          <h2 className="eyebrow">SERVICES COLLECTION</h2>
          {services.map(({ title, image, description }, index) => (
            <article className="service" key={title}>
              <div className="service-copy">
                <span className="service-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
                <a href={emailLink(`Enquiry about ${title}`)}>
                  INQUIRE ABOUT SERVICE →
                </a>
              </div>
              <div className="service-media">
                <img src={image} alt="" loading="lazy" />
              </div>
            </article>
          ))}
        </section>

        <section className="stories wrap rule" id="collection">
          <h2 className="eyebrow">CLIENT STORIES</h2>
          <span className="story-index">01 / 01</span>
          <div className="story-picture" aria-hidden="true" />
          <figure>
            <blockquote>
              “ I took my new Volvo XC40 and I was completely satisfied! The car
              was polished and ceramic coated and the result speaks for itself!!
              I highly recommend them. ”
            </blockquote>
            <figcaption>
              Giorgos Georgas <small>LAWYER</small>
            </figcaption>
          </figure>
        </section>

        <section className="contact wrap rule" id="contact">
          <p className="eyebrow">WHERE PRECISION MEETS PERFECTION</p>
          <h2>
            Every exceptional finish begins
            <br /> with understanding
          </h2>
          <a
            className="solid"
            href={emailLink("Prime Detailing appointment enquiry")}
          >
            → GET IN TOUCH
          </a>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
