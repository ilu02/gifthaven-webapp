import { Link } from 'react-router-dom';
import { portfolio } from '../../data/site';
import { ArrowIcon } from '../Icons';
import { PortfolioPhoto } from '../PortfolioPhoto';

export default function Hero() {
  return <section className="hero wrap" aria-labelledby="hero-title">
    <div className="hero-grid">
      <div className="hero-copy fade-in"><p className="eyebrow">A little detail. A beautiful memory.</p>
        <h1 id="hero-title">Beautiful<br /><em>moments,</em><br />thoughtfully styled.</h1>
        <p className="hero-intro">From intimate dinners and birthday celebrations to picnics, baby showers and unforgettable surprises, GiftHeaven brings your ideas to life.</p>
        <div className="button-row"><Link className="button" to="/plan-your-event">Plan Your Event <ArrowIcon /></Link><Link className="text-link" to="/gallery">View Our Work <ArrowIcon /></Link></div>
      </div>
      <div className="hero-visual fade-in reveal-delay">
        <PortfolioPhoto item={portfolio[0]} className="hero-main" priority />
        <span className="hero-seal" aria-hidden="true">with<br /><em>love</em><small>GIFT HEAVEN</small></span>
        <PortfolioPhoto item={portfolio[2]} className="hero-small" />
        <p className="hero-note"><span /> Thoughtfully styled, just for you</p>
      </div>
    </div>
    <div className="hero-bottom"><p>Event styling & gifting · Lusaka, Zambia</p><a className="scroll-link" href="#beautiful-details">A little more magic <span aria-hidden="true">↓</span></a></div>
  </section>;
}
