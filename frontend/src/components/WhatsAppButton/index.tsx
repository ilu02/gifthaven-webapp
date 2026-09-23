import { site } from '../../data/site';
import { ChatIcon, InstagramIcon } from '../Icons';

export default function WhatsAppButton() {
  const verifiedNumber = site.whatsappNumber.replace(/\D/g, '');
  return <a className="floating-contact" href={verifiedNumber ? `https://wa.me/${verifiedNumber}` : site.instagram} target="_blank" rel="noreferrer">
    {verifiedNumber ? <ChatIcon /> : <InstagramIcon />}{verifiedNumber ? 'Chat on WhatsApp' : 'Let’s talk on Instagram'}
  </a>;
}
