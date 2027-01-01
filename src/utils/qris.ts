/**
 * Helper untuk membuat payload EMVCo QRIS Dinamis (Standar Bank Indonesia)
 * lengkap dengan checksum CRC-16/CCITT-FALSE.
 */

export interface QrisConfig {
  merchantName?: string;
  merchantCity?: string;
  nmid?: string;
  terminalId?: string;
  amount: number;
  referenceId: string;
}

export const SMARTCANTEEN_MERCHANT = {
  name: 'SMARTCANTEEN SEKOLAH',
  city: 'JAKARTA',
  nmid: 'ID1026000012345',
  terminalId: 'A01',
  postalCode: '12340',
  acquirer: 'ID.CO.SMARTPAY.WWW',
};

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

/**
 * CRC-16/CCITT-FALSE (polynomial 0x1021, initial value 0xFFFF)
 * Sesuai spesifikasi EMVCo & QRIS Bank Indonesia.
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function generateQrisReference(prefix: string = 'SC'): string {
  const now = new Date();
  const timePart = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${timePart}-${rand}`;
}

export function buildQrisPayload({
  merchantName = SMARTCANTEEN_MERCHANT.name,
  merchantCity = SMARTCANTEEN_MERCHANT.city,
  nmid = SMARTCANTEEN_MERCHANT.nmid,
  terminalId = SMARTCANTEEN_MERCHANT.terminalId,
  amount,
  referenceId,
}: QrisConfig): string {
  const cleanAmount = Math.max(0, Math.round(amount));
  const cleanName = merchantName.slice(0, 25).toUpperCase();
  const cleanCity = merchantCity.slice(0, 15).toUpperCase();
  const cleanRef = referenceId.slice(0, 25);

  // Tag 26: Merchant Account Information (Domestic QRIS)
  const merchantAccount =
    tlv('00', SMARTCANTEEN_MERCHANT.acquirer) +
    tlv('01', nmid) +
    tlv('03', 'UMI');

  // Tag 51: National Merchant ID
  const nationalMerchant =
    tlv('00', 'ID.CO.QRIS.WWW') +
    tlv('02', nmid) +
    tlv('03', 'UMI');

  // Tag 62: Additional Data Field Template (Reference + Terminal)
  const additionalData =
    tlv('01', cleanRef) +
    tlv('07', terminalId);

  const withoutCrc =
    tlv('00', '01') + // Payload Format Indicator
    tlv('01', '12') + // Point of Initiation Method: 12 = Dynamic QR
    tlv('26', merchantAccount) +
    tlv('51', nationalMerchant) +
    tlv('52', '5812') + // MCC: Eating Places & Restaurants
    tlv('53', '360') + // Currency: IDR
    (cleanAmount > 0 ? tlv('54', String(cleanAmount)) : '') +
    tlv('58', 'ID') + // Country Code
    tlv('59', cleanName) +
    tlv('60', cleanCity) +
    tlv('61', SMARTCANTEEN_MERCHANT.postalCode) +
    tlv('62', additionalData) +
    '6304';

  const crc = computeCrc16Ccitt(withoutCrc);
  return `${withoutCrc}${crc}`;
}
