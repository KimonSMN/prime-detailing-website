export default function SiteNavigation() {
  return (
    <nav className="navigation" aria-label="Main navigation">
      <a className="brand" href="#home">
        Prime Detailing
      </a>
      <div className="nav-links">
        <a href="#home">HOME</a>
        <a href="#services">SERVICES</a>
        <a href="#collection">COLLECTION</a>
        <a className="home-outline booking" href="#contact">
          Book An Appointment
        </a>
      </div>
    </nav>
  );
}
