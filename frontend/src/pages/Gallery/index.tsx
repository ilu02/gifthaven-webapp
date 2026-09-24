import { useEffect, useState } from 'react';
import { portfolio, site } from '../../data/site';
import { PortfolioPhoto } from '../../components/PortfolioPhoto';
import { ArrowIcon } from '../../components/Icons';
import CallToAction from '../../components/CallToAction';
import { isSupabaseConfigured } from '../../lib/supabase';
import { galleryImageUrl, getGalleryImages } from '../../services/galleryService';
import type { GalleryImage } from '../../types/database';

export default function Gallery() {
  const [managed, setManaged] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    getGalleryImages().then(data => { if (active) setManaged(data); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <><div className="wrap"><header className="page-heading split"><div><p className="eyebrow">A few moments from GiftHeaven</p><h1>Every detail,<br /><em>a little story.</em></h1></div><p>A glimpse of our celebrations, from pretty garden picnics to tables made for an evening together.</p></header><div className="collection-notice"><span className="eyebrow">Our collection is growing</span><p>Explore these styled moments and find more of our work on Instagram.</p></div>{loading && <p className="service-state" role="status">Loading latest gallery images…</p>}{error && <p className="service-state" role="alert">Latest gallery images could not be loaded. The collection below is still available.</p>}<section className="gallery-grid" aria-label="Selected GiftHeaven setups">{managed.map(item => <article key={item.id} className="gallery-item"><span className="photo"><img src={galleryImageUrl(item.storage_path)} alt={item.description || item.title || 'GiftHeaven event setup'} loading="lazy" /></span><div className="photo-caption"><div><h2>{item.title || 'A GiftHeaven celebration'}</h2><p>{item.category || 'Event styling'}</p></div></div></article>)}{portfolio.map(item => <article key={item.id} className="gallery-item"><PortfolioPhoto item={item} /><div className="photo-caption"><div><h2>{item.title}</h2><p>{item.category}</p></div></div></article>)}</section><div className="gallery-bottom"><p>Selected details from the GiftHeaven portfolio.</p><a className="text-link" href={site.instagram} target="_blank" rel="noreferrer">Discover more on Instagram <ArrowIcon /></a></div></div><CallToAction /></>;
}
