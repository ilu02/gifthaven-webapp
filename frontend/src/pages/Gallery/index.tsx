import { portfolio, site } from '../../data/site';
import { PortfolioPhoto } from '../../components/PortfolioPhoto';
import { ArrowIcon } from '../../components/Icons';
import CallToAction from '../../components/CallToAction';

export default function Gallery() {
  return <><div className="wrap"><header className="page-heading split"><div><p className="eyebrow">A few moments from GiftHeaven</p><h1>Every detail,<br /><em>a little story.</em></h1></div><p>A glimpse of our celebrations, from pretty garden picnics to tables made for an evening together.</p></header><div className="collection-notice"><span className="eyebrow">Our collection is growing</span><p>The full gallery is coming soon. Explore these recent details and find more of our work on Instagram.</p></div><section className="gallery-grid" aria-label="Selected GiftHeaven setups">{portfolio.map(item => <article key={item.id} className="gallery-item"><PortfolioPhoto item={item} /><div className="photo-caption"><div><h2>{item.title}</h2><p>{item.category}</p></div></div></article>)}</section><div className="gallery-bottom"><p>Selected details from the GiftHeaven Instagram portfolio.</p><a className="text-link" href={site.instagram} target="_blank" rel="noreferrer">Discover more on Instagram <ArrowIcon /></a></div></div><CallToAction /></>;
}
