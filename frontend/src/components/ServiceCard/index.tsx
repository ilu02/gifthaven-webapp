import { Link } from 'react-router-dom';
import { ArrowIcon } from '../Icons';

type ServiceCardProps = { name: string; description?: string | null; imageUrl?: string | null; index: number; detailed?: boolean };
// Use existing GiftHeaven portfolio photography until an admin sets a service image.
const portfolioImages: Record<string, string> = {
  'Birthday Setup': '/images/birthday-black-gold.jpg',
  'Birthday Setups': '/images/birthday-black-gold.jpg',
  'Dinner Setup': '/images/burgundy-birthday-dinner.jpg',
  'Dinner Setups': '/images/burgundy-birthday-dinner.jpg',
  'Baby Shower': '/images/baby-shower-cream-gold.jpg',
  'Baby Showers': '/images/baby-shower-cream-gold.jpg',
  'Picnic Setup': '/images/garden-picnic-ivory.jpg',
  'Picnics': '/images/garden-picnic-ivory.jpg',
  'Table Setup': '/images/collections/garden-milestone-tables.jpg',
  'Table Setups': '/images/collections/garden-milestone-tables.jpg',
  'Backdrop': '/images/collections/couple-celebration-backdrop.jpg',
  'Backdrops': '/images/collections/couple-celebration-backdrop.jpg',
  'Balloons': '/images/collections/thirtieth-birthday-backdrop.jpg',
  'Flowers': '/images/collections/winney-birthday-table.jpg',
  'Room Décor': '/images/collections/pink-birthday-canopy-wide.jpg',
  'Gift Packaging': '/images/collections/birthday-gift-box.jpg',
  'Full Event Setup': '/images/collections/black-gold-birthday-dinner.jpg',
  'Custom Events': '/images/collections/garden-proposal.jpg',
  'Other': '/images/collections/garden-proposal.jpg',
};
export default function ServiceCard({ name, description, imageUrl, index, detailed = false }: ServiceCardProps) {
  const image = imageUrl || portfolioImages[name];
  if (detailed) return <article className="service-detail"><span className="number">{String(index + 1).padStart(2, '0')}</span><div><div className="service-art">{image ? <img src={image} alt="" loading="lazy" /> : <span aria-hidden="true">GH</span>}</div><h3>{name}</h3>{description && <p>{description}</p>}<Link to="/plan-your-event" className="text-link">Plan with this service <ArrowIcon /></Link></div></article>;
  return <Link to="/services" className="service-row"><span>{String(index + 1).padStart(2, '0')}</span><h3>{name}</h3><ArrowIcon /></Link>;
}
