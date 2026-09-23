import { site } from '../../data/site';
import { ArrowIcon } from '../Icons';

export default function ReviewCard() {
  return <div className="reviews-copy"><p className="eyebrow">Words from our community</p><h2>The moments.<br /><em>The memories.</em></h2><p>There’s a story behind every celebration. Find client feedback in the Reviews highlight on our Instagram profile.</p><p className="review-placeholder">Client stories will have a home here soon.</p><a className="text-link" href={site.instagram} target="_blank" rel="noreferrer">Visit our Instagram profile <ArrowIcon /></a></div>;
}
