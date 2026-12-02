import { useEffect, useState } from "react";
import { getServices } from "../lib/api";
import type { GarageService } from "../types";
import Icon from "../components/Icon";

const highlights = [
  { number: "01", title: "Clear estimates", text: "See the work and cost before repairs begin." },
  { number: "02", title: "Progress you can follow", text: "Stay up to date while your car is with our team." },
  { number: "03", title: "Care that comes back around", text: "Keep service history and reminders in one place." },
];

function categoryName(category: GarageService["category"]) {
  return typeof category === "string" ? category : category.name;
}

export default function PublicHome() {
  const [services, setServices] = useState<GarageService[]>([]);

  useEffect(() => {
    getServices()
      .then((page) => setServices(page.results))
      .catch(() => setServices([]));
  }, []);

  return (
    <main className="public-site">
      <header className="public-header">
        <a className="brand brand-light" href="/" aria-label="Syamz Garage home">
          <span className="brand-mark">S</span>
          <span className="brand-copy"><strong>SYAMZ</strong><small>GARAGE</small></span>
        </a>
        <nav className="public-nav" aria-label="Main navigation">
          <a href="#services">Services</a>
          <a href="#approach">Why Syamz</a>
          <a href="/customer">Customer portal</a>
        </nav>
        <a className="button button-light" href="/customer?book=1">
          Book a service <Icon name="arrow" size={16} />
        </a>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow eyebrow-red">AUTOMOTIVE CARE, MADE CLEAR</span>
          <h1>More confidence<br />in every <em>kilometre.</em></h1>
          <p>Thoughtful maintenance, honest updates and a service history that stays with your car.</p>
          <div className="hero-actions">
            <a className="button button-red" href="/customer?book=1">Book your visit <Icon name="arrow" size={16} /></a>
            <a className="text-link" href="#services">Explore services</a>
          </div>
          <div className="hero-proof">
            <span className="proof-mark"><Icon name="check" size={16} /></span>
            <span><strong>Every step explained</strong><small>Estimates and progress in one place</small></span>
          </div>
        </div>
        <div className="hero-art" aria-label="Abstract red line illustration of a car" role="img">
          <div className="art-glow" />
          <div className="art-ring art-ring-one" />
          <div className="art-ring art-ring-two" />
          <div className="garage-number">SG<span> / </span>01</div>
          <div className="car-line">
            <svg viewBox="0 0 740 300" fill="none" aria-hidden="true">
              <path d="M60 202h68l42-82c18-35 41-54 83-59l176-17c42-4 77 8 105 34l87 81 61 12c29 6 43 19 43 45v23H60z" />
              <path d="M174 124h178l12-67m29-4-11 71h186m-490 79c0-26 21-47 47-47s47 21 47 47m226 0c0-26 21-47 47-47s47 21 47 47" />
              <circle cx="244" cy="251" r="39" />
              <circle cx="558" cy="251" r="39" />
              <path d="m407 58 16-17m-315 128 66-6m501 8-37-10" />
            </svg>
          </div>
          <div className="art-caption"><span className="caption-dot" /> BUILT AROUND YOUR CAR</div>
        </div>
        <div className="hero-footer"><span>SYAMZ GARAGE</span><span>CARE THAT MOVES WITH YOU</span></div>
      </section>

      <section className="service-section section-wrap" id="services">
        <div className="section-heading">
          <div><span className="eyebrow">THE WORKSHOP</span><h2>Care for every<br />part of the journey.</h2></div>
          <p>From a regular service to a complex diagnosis, know what comes next and why it matters.</p>
        </div>
        <div className="service-grid">
          {services.slice(0, 6).map((service, index) => (
            <a className="service-card" href={"/customer?book=" + encodeURIComponent(service.slug)} key={service.id}>
              <span className="service-index">0{index + 1}</span>
              <span className="service-icon"><Icon name={index === 0 ? "wrench" : index === 4 ? "shield" : "car"} size={21} /></span>
              <span className="service-category">{categoryName(service.category)}</span>
              <strong>{service.name}</strong>
              <span className="service-description">{service.description}</span>
              <span className="service-link">View service <Icon name="arrow" size={15} /></span>
            </a>
          ))}
          {services.length === 0 && (
            <div className="service-empty">
              <Icon name="wrench" size={22} />
              <strong>Workshop services</strong>
              <span>The service catalogue is being prepared.</span>
            </div>
          )}
        </div>
        <a className="button button-outline" href="/customer?book=1">Choose a service <Icon name="arrow" size={16} /></a>
      </section>

      <section className="approach-section" id="approach">
        <div className="section-wrap approach-wrap">
          <div className="approach-intro">
            <span className="eyebrow eyebrow-red">A BETTER WORKSHOP EXPERIENCE</span>
            <h2>Good work.<br /><em>No guesswork.</em></h2>
            <p>We keep the details close, so you can make a confident decision at every step.</p>
          </div>
          <div className="approach-list">
            {highlights.map((item) => (
              <article className="approach-item" key={item.number}>
                <span>{item.number}</span><div><h3>{item.title}</h3><p>{item.text}</p></div>
                <Icon name="arrow" size={17} />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="book-banner section-wrap">
        <div><span className="eyebrow eyebrow-red">YOUR NEXT VISIT</span><h2>Let’s take good care<br />of what moves you.</h2></div>
        <a className="button button-red" href="/customer?book=1">Start a booking <Icon name="arrow" size={16} /></a>
      </section>

      <footer className="public-footer">
        <a className="brand brand-light" href="/">
          <span className="brand-mark">S</span>
          <span className="brand-copy"><strong>SYAMZ</strong><small>GARAGE</small></span>
        </a>
        <span>Syamz Garage · Tareeq Al Fakhr Auto Maintenance L.L.C S.P</span>
        <a href="/customer">Customer portal <Icon name="external" size={14} /></a>
      </footer>
    </main>
  );
}
