import { Link } from 'react-router-dom';
import { ArrowIcon } from './Icons';

export default function CallToAction() {
  return <section className="quote-banner"><div className="wrap"><div><p className="eyebrow">It starts with a little inspiration</p><h2>Your idea.<br /><em>Our beautiful creation.</em></h2></div><Link className="button light" to="/plan-your-event">Let’s Plan Something Special <ArrowIcon /></Link></div></section>;
}
