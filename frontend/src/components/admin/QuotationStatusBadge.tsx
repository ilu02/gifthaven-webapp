import type { QuotationStatus } from '../../types/quotation';
export default function QuotationStatusBadge({ status }: { status: QuotationStatus }) {
  return <span className={`admin-badge quote-${status.toLowerCase()}`}>{status.charAt(0) + status.slice(1).toLowerCase()}</span>;
}
