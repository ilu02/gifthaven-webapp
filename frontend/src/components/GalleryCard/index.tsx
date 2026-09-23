import { Link } from 'react-router-dom';
import type { PortfolioItem } from '../../data/site';
import { ArrowIcon } from '../Icons';
import { PortfolioPhoto } from '../PortfolioPhoto';

export default function GalleryCard({ item, className = 'portfolio-item' }: { item: PortfolioItem; className?: string }) {
  return <Link to="/gallery" className={`${className} photo-hover`} aria-label={`View our work: ${item.title}`}><PortfolioPhoto item={item} /><div className="photo-caption"><div><h3>{item.title}</h3><p>{item.category}</p></div><ArrowIcon /></div></Link>;
}
