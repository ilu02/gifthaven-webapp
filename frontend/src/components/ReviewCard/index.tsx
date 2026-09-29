import { useEffect, useState } from 'react';
import { site } from '../../data/site';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { getApprovedReviews } from '../../services/reviewService';
import type { Review } from '../../types/database';
import { ArrowIcon } from '../Icons';

export default function ReviewCard() {
  const { settings } = useBusinessSettings();
  const instagram = settings.instagram_url || site.instagram;
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    getApprovedReviews().then(data => { if (active) setReviews(data); })
      .catch(() => { /* Keep the verified Instagram fallback when reviews are unavailable. */ })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <div className="reviews-copy"><p className="eyebrow">Words from our community</p><h2>The moments.<br /><em>The memories.</em></h2>{loading ? <p role="status">Loading client stories…</p> : reviews.length ? <div className="public-review-list">{reviews.map(item => <blockquote key={item.id}><p>{item.review}</p><footer>{item.rating ? <span aria-label={`${item.rating} out of 5 stars`}>{'★'.repeat(item.rating)} </span> : null}{item.customer_name}</footer></blockquote>)}</div> : <><p>There’s a story behind every celebration. Find client feedback in the Reviews highlight on our Instagram profile.</p><p className="review-placeholder">Client stories will have a home here soon.</p></>}<a className="text-link" href={instagram} target="_blank" rel="noreferrer">Visit our Instagram profile <ArrowIcon /></a></div>;
}
