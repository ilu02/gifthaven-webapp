import { useEffect, useState } from 'react';
import { getActiveServices } from '../services/servicesService';
import type { Service } from '../types/database';

export function useActiveServices(enabled = true) {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    let active = true;
    getActiveServices()
      .then((result) => { if (active) { setServices(result); setLoading(false); } })
      .catch((cause: unknown) => { if (active) { setError(cause instanceof Error ? cause.message : 'Services could not be loaded.'); setLoading(false); } });
    return () => { active = false; };
  }, [enabled]);

  return { services, loading, error };
}
