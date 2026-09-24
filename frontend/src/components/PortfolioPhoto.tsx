import type { PortfolioItem } from '../data/site';

export function PortfolioPhoto({ item, className = '' }: { item: PortfolioItem; className?: string }) {
  return <span className={`photo ${className}`}>
    <img src={item.image} alt={item.description} loading="lazy" decoding="async" />
  </span>;
}
