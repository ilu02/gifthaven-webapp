import { Document, Page, PDFDownloadLink, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { PublicQuotation } from '../types/quotation';
import { formatCurrency, formatEventDate } from '../utils/format';

const s = StyleSheet.create({
  page: { padding: 42, fontFamily: 'Helvetica', color: '#332b28', fontSize: 10, lineHeight: 1.5 },
  brand: { fontSize: 22, letterSpacing: 4, marginBottom: 4, color: '#72524d' },
  kicker: { fontSize: 8, letterSpacing: 2, color: '#8b7970' },
  header: { flexDirection: 'row', justifyContent: 'space-between', borderBottom: '1 solid #d9ccc4', paddingBottom: 20, marginBottom: 23 },
  title: { fontSize: 25, marginBottom: 8 },
  meta: { flexDirection: 'row', gap: 30, marginBottom: 24 },
  metaColumn: { flex: 1 }, label: { fontSize: 8, color: '#82746d', marginBottom: 4, textTransform: 'uppercase' },
  value: { fontSize: 11, marginBottom: 11 },
  row: { flexDirection: 'row', paddingVertical: 9, borderBottom: '1 solid #e7dfda' },
  tableHead: { backgroundColor: '#f2eae4', paddingHorizontal: 8, fontSize: 8, fontWeight: 700 },
  tableCell: { paddingHorizontal: 8 }, description: { flex: 4 }, number: { flex: 1, textAlign: 'right' }, money: { flex: 1.6, textAlign: 'right' },
  totals: { alignSelf: 'flex-end', width: 220, marginTop: 20 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  grandTotal: { fontSize: 15, color: '#72524d', borderTop: '1 solid #bba89c', paddingTop: 10, marginTop: 4 },
  section: { marginTop: 24 }, sectionTitle: { fontSize: 10, fontWeight: 700, marginBottom: 7 },
  body: { fontSize: 9, lineHeight: 1.6 },
  footer: { position: 'absolute', bottom: 32, left: 42, right: 42, fontSize: 8, color: '#9c8d83', borderTop: '1 solid #ded4cc', paddingTop: 9 },
});

export function QuotationPDF({ quote }: { quote: PublicQuotation }) {
  return <Document title={`${quote.quote_number} - GiftHeaven quotation`} author="GiftHeaven" subject="Event quotation">
    <Page size="A4" style={s.page} wrap>
      <View style={s.header}><View><Text style={s.brand}>GIFT HEAVEN</Text><Text style={s.kicker}>EVENTS · DÉCOR · GIFTING</Text></View><View><Text style={s.kicker}>QUOTATION</Text><Text style={s.title}>{quote.quote_number}</Text></View></View>
      <View style={s.meta}><View style={s.metaColumn}><Text style={s.label}>Prepared for</Text><Text style={s.value}>{quote.customer_name}</Text><Text style={s.label}>Event</Text><Text style={s.value}>{quote.event_type}</Text></View><View style={s.metaColumn}><Text style={s.label}>Event date</Text><Text style={s.value}>{formatEventDate(quote.event_date)}</Text><Text style={s.label}>Time and location</Text><Text style={s.value}>{quote.event_time || 'Time to confirm'} · {quote.location}</Text></View></View>
      <View style={[s.row, s.tableHead]}><Text style={s.description}>DESCRIPTION</Text><Text style={s.number}>QTY</Text><Text style={s.money}>UNIT PRICE</Text><Text style={s.money}>TOTAL</Text></View>
      {quote.items.map((item, index) => <View style={s.row} key={`${item.description}-${index}`} wrap={false}><Text style={[s.description, s.tableCell]}>{item.description}</Text><Text style={[s.number, s.tableCell]}>{item.quantity}</Text><Text style={[s.money, s.tableCell]}>{formatCurrency(item.unit_price)}</Text><Text style={[s.money, s.tableCell]}>{formatCurrency(item.line_total)}</Text></View>)}
      <View style={s.totals} wrap={false}><View style={s.totalRow}><Text>Subtotal</Text><Text>{formatCurrency(quote.subtotal)}</Text></View><View style={s.totalRow}><Text>Discount</Text><Text>-{formatCurrency(quote.discount_amount)}</Text></View><View style={s.totalRow}><Text>Tax</Text><Text>{formatCurrency(quote.tax_amount)}</Text></View><View style={[s.totalRow, s.grandTotal]}><Text>TOTAL</Text><Text>{formatCurrency(quote.total)}</Text></View></View>
      <View style={s.section}><Text style={s.label}>Valid until</Text><Text>{formatEventDate(quote.valid_until)}</Text></View>
      {quote.customer_note && <View style={s.section}><Text style={s.sectionTitle}>A note from GiftHeaven</Text><Text style={s.body}>{quote.customer_note}</Text></View>}
      {quote.terms && <View style={s.section}><Text style={s.sectionTitle}>Terms & Conditions</Text><Text style={s.body}>{quote.terms}</Text></View>}
      <Text style={s.footer} fixed>GiftHeaven · Lusaka, Zambia · {quote.quote_number}</Text>
    </Page>
  </Document>;
}

export function QuotationDownload({ quote }: { quote: PublicQuotation }) {
  return <PDFDownloadLink document={<QuotationPDF quote={quote} />} fileName={`${quote.quote_number}.pdf`} className="admin-button secondary">
    {({ loading, error }) => error ? 'PDF unavailable' : loading ? 'Preparing PDF…' : 'Download PDF'}
  </PDFDownloadLink>;
}
