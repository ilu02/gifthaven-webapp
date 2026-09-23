import { Link } from 'react-router-dom';
import { ArrowIcon } from '../Icons';

type ServiceCardProps = { name: string; description?: string; index: number; detailed?: boolean };
export default function ServiceCard({ name, description, index, detailed = false }: ServiceCardProps) {
  if (detailed) return <article className="service-detail"><span className="number">{String(index + 1).padStart(2, '0')}</span><div><h3>{name}</h3><p>{description}</p><Link to="/contact" className="text-link">Let’s talk about your idea <ArrowIcon /></Link></div></article>;
  return <Link to="/services" className="service-row"><span>{String(index + 1).padStart(2, '0')}</span><h3>{name}</h3><ArrowIcon /></Link>;
}
