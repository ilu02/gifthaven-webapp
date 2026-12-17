import { useState } from 'react';
import type { PublicQuotation } from '../types/quotation';

/** Loads the PDF renderer only when a customer or admin asks for a download. */
export function QuotationDownload({ quote }: { quote: PublicQuotation }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function download() {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const [{ pdf }, { QuotationPDF }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('./QuotationPDFDocument'),
      ]);
      const blob = await pdf(<QuotationPDF quote={quote} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${quote.quote_number}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <span className="quotation-download-control"><button type="button" className="admin-button secondary" disabled={busy} onClick={() => void download()}>{busy ? 'Preparing PDF…' : 'Download PDF'}</button>{error && <span role="alert" className="quotation-download-error">PDF unavailable. Please try again.</span>}</span>;
}
