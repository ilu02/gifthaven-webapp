import { lazy, Suspense, useEffect, useRef } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import WhatsAppButton from './components/WhatsAppButton';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './components/admin/AdminLayout';
import Home from './pages/Home';
import Services from './pages/Services';
import Gallery from './pages/Gallery';
import PlanEvent from './pages/PlanEvent';
import About from './pages/About';
import Contact from './pages/Contact';
const Tracking = lazy(() => import('./pages/Tracking'));
const Login = lazy(() => import('./pages/Admin/Login'));
const ForgotPassword = lazy(() => import('./pages/Admin/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/Admin/ResetPassword'));
const Dashboard = lazy(() => import('./pages/Admin/Dashboard'));
const Enquiries = lazy(() => import('./pages/Admin/Enquiries'));
const EnquiryDetails = lazy(() => import('./pages/Admin/EnquiryDetails'));
const ManageServices = lazy(() => import('./pages/Admin/ManageServices'));
const ManageGallery = lazy(() => import('./pages/Admin/ManageGallery'));
const ManageReviews = lazy(() => import('./pages/Admin/ManageReviews'));
const Account = lazy(() => import('./pages/Admin/Account'));
const Settings = lazy(() => import('./pages/Admin/Settings'));
const Integrations = lazy(() => import('./pages/Admin/Integrations'));
const Quotations = lazy(() => import('./pages/Admin/Quotations'));
const QuotationEditor = lazy(() => import('./pages/Admin/QuotationEditor'));
const Customers = lazy(() => import('./pages/Admin/Customers'));
const CustomerDetails = lazy(() => import('./pages/Admin/CustomerDetails'));
const Tasks = lazy(() => import('./pages/Admin/Tasks'));
const Suppliers = lazy(() => import('./pages/Admin/Suppliers'));
const Events = lazy(() => import('./pages/Admin/Events'));
const PublicQuotation = lazy(() => import('./pages/PublicQuotation'));

const pageTitles: Record<string, string> = { '/': 'Beautiful moments, thoughtfully styled', '/services': 'Our Services', '/gallery': 'Our Work', '/plan-your-event': 'Plan Your Event', '/about': 'About Us', '/contact': 'Get in Touch', '/admin': 'Admin Dashboard', '/admin/login': 'Admin Sign In', '/admin/forgot-password': 'Reset Admin Password', '/admin/reset-password': 'Choose Admin Password', '/admin/account': 'Account Settings', '/admin/settings': 'Business Settings', '/admin/settings/integrations': 'Integrations', '/admin/enquiries': 'Enquiries', '/admin/quotations': 'Quotations', '/admin/events': 'Events', '/admin/customers': 'Customers', '/admin/tasks': 'Tasks', '/admin/suppliers': 'Suppliers', '/admin/services': 'Manage Services', '/admin/gallery': 'Manage Gallery', '/admin/reviews': 'Manage Reviews' };
const pageDescriptions: Record<string, string> = {
  '/': 'GiftHeaven creates thoughtfully styled celebrations, event décor and gifts in Lusaka, Zambia.',
  '/services': 'Explore GiftHeaven event styling services for birthdays, dinners, baby showers, picnics and more.',
  '/gallery': 'See a selection of GiftHeaven event setups and celebration details.',
  '/about': 'Learn about GiftHeaven and its approach to thoughtful event styling.',
  '/contact': 'Get in touch with GiftHeaven about an event or celebration.',
  '/plan-your-event': 'Tell GiftHeaven about your event and request a tailored quotation.',
};

function AdminRoutes() {
  return <Routes><Route path="/admin/login" element={<Login />} /><Route path="/admin/forgot-password" element={<ForgotPassword />} /><Route path="/admin/reset-password" element={<ResetPassword />} /><Route element={<ProtectedRoute />}><Route element={<AdminLayout />}><Route path="/admin" element={<Dashboard />} /><Route path="/admin/account" element={<Account />} /><Route path="/admin/settings" element={<Settings />} /><Route path="/admin/settings/integrations" element={<Integrations />} /><Route path="/admin/enquiries" element={<Enquiries />} /><Route path="/admin/enquiries/:id" element={<EnquiryDetails />} /><Route path="/admin/quotations" element={<Quotations />} /><Route path="/admin/quotations/:id" element={<QuotationEditor />} /><Route path="/admin/events" element={<Events />} /><Route path="/admin/events/:id" element={<EnquiryDetails />} /><Route path="/admin/customers" element={<Customers />} /><Route path="/admin/customers/:id" element={<CustomerDetails />} /><Route path="/admin/tasks" element={<Tasks />} /><Route path="/admin/suppliers" element={<Suppliers />} /><Route path="/admin/services" element={<ManageServices />} /><Route path="/admin/gallery" element={<ManageGallery />} /><Route path="/admin/reviews" element={<ManageReviews />} /></Route></Route><Route path="*" element={<div className="admin-state">Admin page not found. <Link to="/admin">Go to dashboard</Link></div>} /></Routes>;
}

export default function App() {
  const { pathname } = useLocation();
  const firstRender = useRef(true);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    document.title = `${pageTitles[pathname] || (pathname.startsWith('/track/') ? 'Your Event Request' : pathname.startsWith('/admin/customers/') ? 'Customer Details' : pathname.startsWith('/admin/events/') ? 'Event Preparation' : pathname.startsWith('/admin/enquiries/') ? 'Enquiry Details' : pathname.startsWith('/admin/quotations/') ? 'Quotation' : pathname.startsWith('/quote/') ? 'Your Quotation' : 'Page Not Found')} | GiftHeaven`;
    document.querySelector('meta[name="description"]')?.setAttribute('content', pageDescriptions[pathname] || 'GiftHeaven event styling and gifting in Lusaka, Zambia.');
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robots) { robots = document.createElement('meta'); robots.name = 'robots'; document.head.appendChild(robots); }
    robots.content = pathname.startsWith('/admin') || pathname.startsWith('/track/') || pathname.startsWith('/quote/') ? 'noindex, nofollow' : 'index, follow';
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!firstRender.current) main.current?.focus({ preventScroll: true });
    firstRender.current = false;
  }, [pathname]);
  if (pathname.startsWith('/admin')) return <Suspense fallback={<div className="admin-state" role="status">Loading admin page…</div>}><AdminRoutes /></Suspense>;
  return <><a href="#main" className="skip-link">Skip to content</a><Navbar /><main id="main" ref={main} tabIndex={-1}><Routes><Route path="/" element={<Home />} /><Route path="/services" element={<Services />} /><Route path="/gallery" element={<Gallery />} /><Route path="/plan-event" element={<Navigate to="/plan-your-event" replace />} /><Route path="/plan-your-event" element={<PlanEvent />} /><Route path="/about" element={<About />} /><Route path="/contact" element={<Contact />} /><Route path="/track/:token" element={<Suspense fallback={<div className="wrap section" role="status">Loading your event request…</div>}><Tracking /></Suspense>} /><Route path="/quote/:token" element={<Suspense fallback={<div className="public-quote-state" role="status">Opening quotation…</div>}><PublicQuotation /></Suspense>} /><Route path="*" element={<div className="main-not-found"><p className="eyebrow">A little detour</p><h1>This page<br /><em>is still a daydream.</em></h1><p>Let’s take you back to something beautiful.</p><Link className="button" to="/">Back to Home</Link></div>} /></Routes></main><Footer />{!pathname.startsWith('/track/') && pathname !== '/plan-your-event' && pathname !== '/plan-event' && <WhatsAppButton />}</>;
}
