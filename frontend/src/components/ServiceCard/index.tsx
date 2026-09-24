import { Link } from 'react-router-dom';
import { ArrowIcon } from '../Icons';

type ServiceCardProps = { name: string; description?: string | null; imageUrl?: string | null; index: number; detailed?: boolean };
export default function ServiceCard({ name, description, imageUrl, index, detailed = false }: ServiceCardProps) {
  if (detailed) return <article className="service-detail"><span className="number">{String(index + 1).padStart(2, '0')}</span><div><div className="service-art">{imageUrl ? <img src={imageUrl} alt="" loading="lazy" /> : <span aria-hidden="true">GH</span>}</div><h3>{name}</h3>{description && <p>{description}</p>}<Link to="/plan-your-event" className="text-link">Plan with this service <ArrowIcon /></Link></div></article>;
  return <Link to="/services" className="service-row"><span>{String(index + 1).padStart(2, '0')}</span><h3>{name}</h3><ArrowIcon /></Link>;
}
