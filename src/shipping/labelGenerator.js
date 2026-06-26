/**
 * ZPL (Zebra Programming Language) label generator for thermal printers.
 * Produces a standard 4"x6" shipping label.
 */
function generateZPL({ trackingNumber, customerName, customerAddress, orderId, items }) {
  // Format address lines (split on comma or newline)
  const addrLines = customerAddress.replace(/\r\n/g, '\n').split(/[,\n]/).map(s => s.trim()).filter(Boolean);
  const addrLine1 = addrLines[0] || '';
  const addrLine2 = addrLines.slice(1).join(', ');

  // Build item summary (up to 5 lines)
  const itemSummary = items.slice(0, 5).map(i => `${i.sku} x${i.quantity}`).join('  ');

  // Generate a simple barcode value from tracking number
  const barcode = trackingNumber.replace(/[^A-Z0-9]/gi, '').toUpperCase();

  const zpl = `
^XA
^MMT
^PW812
^LL1218
^LS0

^FO30,30^GB752,2,2^FS
^FO30,40^A0N,28,28^FDWAREHOUSE MANAGEMENT SYSTEM^FS
^FO30,80^GB752,2,2^FS

^FO30,100^A0N,22,22^FDSHIP TO:^FS
^FO30,130^A0N,36,36^FD${esc(customerName)}^FS
^FO30,175^A0N,28,28^FD${esc(addrLine1)}^FS
^FO30,210^A0N,28,28^FD${esc(addrLine2)}^FS

^FO30,260^GB752,2,2^FS
^FO30,270^A0N,22,22^FDORDER: ${esc(orderId)}^FS
^FO30,300^A0N,22,22^FDITEMS: ${esc(itemSummary)}^FS

^FO30,340^GB752,2,2^FS

^FO30,360^A0N,22,22^FDTRACKING:^FS
^FO150,350^BY3,,120
^BCN,120,Y,N,N
^FD${barcode}^FS

^FO30,500^GB752,2,2^FS

^XZ
`.trim();

  return zpl;
}

function esc(str) {
  if (!str) return '';
  // ZPL doesn't support most special chars in text fields; strip carets
  return String(str).replace(/\^/g, '').substring(0, 60);
}

module.exports = { generateZPL };
