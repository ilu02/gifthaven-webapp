import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { BusinessSettingsProvider } from './context/BusinessSettingsContext';
import ErrorBoundary from './components/ErrorBoundary';
import ConfigurationGate from './components/ConfigurationGate';
import './styles/global.css';
import './styles/admin.css';
import './styles/quotation.css';
import './styles/tracking.css';
import './styles/account-menu.css';
import './styles/public-polish.css';
import './styles/admin-polish.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><ErrorBoundary><ConfigurationGate><BrowserRouter><AuthProvider><BusinessSettingsProvider><App /></BusinessSettingsProvider></AuthProvider></BrowserRouter></ConfigurationGate></ErrorBoundary></React.StrictMode>);
