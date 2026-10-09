import { useEffect, useMemo, useState } from 'react';
import { portfolio, site } from '../../data/site';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { PortfolioPhoto } from '../../components/PortfolioPhoto';
import { ArrowIcon } from '../../components/Icons';
import CallToAction from '../../components/CallToAction';
import { isSupabaseConfigured } from '../../lib/supabase';
import { galleryImageUrl, getGalleryImages } from '../../services/galleryService';
import type { GalleryImage } from '../../types/database';
import { applyPortfolioOverrides, getPortfolioOverrides } from '../../services/portfolioOverrideService';
import type { PortfolioOverride } from '../../services/portfolioOverrideService';

const preferredCategories = ['Birthdays', 'Baby Showers', 'Picnics', 'Backdrops', 'Dinners', 'Milestones', 'Weddings & Engagements', 'Gift Packaging'];

export default function Gallery() {
  const { settings } = useBusinessSettings();
  const instagram = settings.instagram_url || site.instagram;
  const [managed, setManaged] = useState<GalleryImage[]>([]);
  const [overrides, setOverrides] = useState<PortfolioOverride[]>([]);
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    Promise.allSettled([getGalleryImages(), getPortfolioOverrides()]).then(([images, edits]) => {
      if (!active) return;
      if (images.status === 'fulfilled') setManaged(images.value);
      if (edits.status === 'fulfilled') setOverrides(edits.value);
      if (images.status === 'rejected' || edits.status === 'rejected') setError(true);
    })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const editedPortfolio = useMemo(() => applyPortfolioOverrides(portfolio, overrides), [overrides]);
  const categories = useMemo(() => {
    const available = new Set([...editedPortfolio.map(item => item.category), ...managed.map(item => item.category).filter((value): value is string => Boolean(value))]);
    return ['All', ...preferredCategories.filter(value => available.delete(value)), ...Array.from(available).sort()];
  }, [managed, editedPortfolio]);
  const visibleManaged = category === 'All' ? managed : managed.filter(item => item.category === category);
  const visiblePortfolio = category === 'All' ? editedPortfolio : editedPortfolio.filter(item => item.category === category);
  const visibleCount = visibleManaged.length + visiblePortfolio.length;

  return <>
    <div className="wrap">
      <header className="page-heading split">
        <div><p className="eyebrow">A few moments from GiftHeaven</p><h1>Every detail,<br /><em>a little story.</em></h1></div>
        <p>Explore our celebrations, from garden picnics and baby showers to beautifully styled tables and milestone moments.</p>
      </header>
      <div className="collection-notice"><span className="eyebrow">Our collections</span><p>Browse the moments we have styled, grouped by occasion.</p></div>
      <nav className="collection-filters" aria-label="Filter photos by collection">
        {categories.map(value => <button key={value} type="button" aria-pressed={category === value} onClick={() => setCategory(value)}>{value}</button>)}
      </nav>
      <p className="collection-count" role="status">{visibleCount} {visibleCount === 1 ? 'photo' : 'photos'} {category === 'All' ? 'across all collections' : `in ${category}`}</p>
      {loading && <div className="public-gallery-loading" role="status" aria-label="Loading latest gallery images"><span>Gathering the latest moments…</span><i /><i /><i /></div>}
      {error && <p className="service-state" role="alert">Latest gallery images could not be loaded. The collection below is still available.</p>}
      {visibleCount === 0 ? <p className="gallery-empty" role="status">No photos in this collection yet.</p> : <section className="gallery-grid" aria-label={`${category} GiftHeaven setups`}>
        {visibleManaged.map(item => <article key={item.id} className="gallery-item"><span className="photo"><img src={galleryImageUrl(item.storage_path)} alt={item.description || item.title || 'GiftHeaven event setup'} loading="lazy" /></span><div className="photo-caption"><div><h2>{item.title || 'A GiftHeaven celebration'}</h2><p>{item.category || 'Event styling'}</p></div></div></article>)}
        {visiblePortfolio.map(item => <article key={item.id} className="gallery-item"><PortfolioPhoto item={item} /><div className="photo-caption"><div><h2>{item.title}</h2><p>{item.category}</p></div></div></article>)}
      </section>}
      <div className="gallery-bottom"><p>Selected details from the GiftHeaven portfolio.</p><a className="text-link" href={instagram} target="_blank" rel="noreferrer">Discover more on Instagram <ArrowIcon /></a></div>
    </div>
    <CallToAction />
  </>;
}
