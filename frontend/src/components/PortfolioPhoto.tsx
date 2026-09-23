import type { PortfolioItem } from '../data/site';

export function PortfolioPhoto({ item, className = '' }: { item: PortfolioItem; className?: string }) {
  return <span className={`photo ${className}`}>
    <svg viewBox={item.crop} preserveAspectRatio="xMidYMid slice" role="img" aria-label={item.description}>
      <image href="/images/instagram-portfolio.png" width="750" height="1624" />
    </svg>
  </span>;
}
