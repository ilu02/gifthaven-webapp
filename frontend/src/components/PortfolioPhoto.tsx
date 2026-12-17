import type { PortfolioItem } from '../data/site';

export function PortfolioPhoto({ item, className = '', priority = false }: { item: PortfolioItem; className?: string; priority?: boolean }) {
  return <span className={`photo ${className}`}>
    <img src={item.image} alt={item.description} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async" />
  </span>;
}
