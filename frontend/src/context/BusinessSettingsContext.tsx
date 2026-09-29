import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { defaultBusinessSettings, getBusinessSettings } from '../services/businessSettingsService';
import type { BusinessSettings } from '../services/businessSettingsService';

type Value = { settings: BusinessSettings; loading: boolean; error: boolean; refresh: () => Promise<void> };
const Context = createContext<Value | null>(null);

export function BusinessSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(defaultBusinessSettings);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  async function refresh() {
    try { setSettings(await getBusinessSettings()); setError(false); }
    catch { setError(true); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);
  return <Context.Provider value={{ settings, loading, error, refresh }}>{children}</Context.Provider>;
}

export function useBusinessSettings(): Value {
  const value = useContext(Context);
  if (!value) throw new Error('BusinessSettingsProvider is missing.');
  return value;
}
