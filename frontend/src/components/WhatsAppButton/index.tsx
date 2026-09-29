import { site } from '../../data/site';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { ChatIcon, InstagramIcon } from '../Icons';

export default function WhatsAppButton() {
  const { settings } = useBusinessSettings();
  const verifiedNumber = (settings.whatsapp || site.whatsappNumber).replace(/\D/g, '');
  return <a className="floating-contact" href={verifiedNumber ? `https://wa.me/${verifiedNumber}` : settings.instagram_url || site.instagram} target="_blank" rel="noreferrer">
    {verifiedNumber ? <ChatIcon /> : <InstagramIcon />}{verifiedNumber ? 'Chat on WhatsApp' : 'Let’s talk on Instagram'}
  </a>;
}
