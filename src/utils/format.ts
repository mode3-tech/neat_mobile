/**
 * Format kobo (integer) to Naira display string.
 * All monetary values are stored as integers (kobo). Never calculate on frontend.
 */
export const formatNaira = (kobo: number): string => {
  const naira = kobo / 100;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
  }).format(naira);
};

/**
 * Format kobo to Naira, dropping trailing ".00" for whole amounts
 * (e.g. 2000000 → "₦20,000", 1500050 → "₦15,000.50"). For compact UI
 * copy like banners where round figures read better without decimals.
 */
export const formatNairaShort = (kobo: number): string => {
  const naira = kobo / 100;
  const hasFraction = naira % 1 !== 0;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(naira);
};

/**
 * Format whole-naira amounts (not kobo) to display string.
 */
export const formatNairaWhole = (amount: number): string => {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
  }).format(amount);
};

/**
 * Format a whole-naira amount, dropping trailing ".00" (e.g. 1000 → "₦1,000").
 * For dense lists like the VAS product pickers where the decimals are noise.
 */
export const formatNairaWholeShort = (amount: number): string => {
  const hasFraction = amount % 1 !== 0;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
};

/**
 * Format a whole-naira amount as "NGN 60.00" for receipts — always 2 decimals
 * and a plain "NGN " prefix (not the ₦ glyph, which some captured-image/PDF
 * renderers drop).
 */
export const formatNairaDecimal = (amount: number): string =>
  'NGN ' +
  new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

/**
 * Group the integer part of a raw amount string with commas for a TextInput
 * (e.g. "1500000" → "1,500,000", "1500.5" → "1,500.5"). Keep the raw value
 * in state; only pass the result to `value`.
 */
const DECIMAL_SEPARATOR = new Intl.NumberFormat().format(1.1).charAt(1) === ',' ? ',' : '.';
const GROUP_SEPARATOR = DECIMAL_SEPARATOR === ',' ? '.' : ',';

export const formatAmountInput = (raw: string): string => {
  const [whole, fraction] = raw.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, GROUP_SEPARATOR);
  return fraction === undefined ? grouped : `${grouped}${DECIMAL_SEPARATOR}${fraction}`;
};

/**
 * Inverse of `formatAmountInput` for `onChangeText`: drops grouping
 * separators, maps the locale decimal separator (a comma on comma-decimal
 * iOS decimal-pads) to ".", and collapses extra dots so state always matches
 * what `formatAmountInput` renders.
 */
export const sanitizeAmountInput = (text: string, maxDecimals?: number): string => {
  const [whole, ...fractions] = text
    .split(GROUP_SEPARATOR)
    .join('')
    .split(DECIMAL_SEPARATOR)
    .join('.')
    .replace(/[^0-9.]/g, '')
    .split('.');
  if (!fractions.length) return whole;
  const fraction = fractions.join('');
  return `${whole}.${maxDecimals === undefined ? fraction : fraction.slice(0, maxDecimals)}`;
};

/**
 * Capitalize the first character of a string (e.g. "active" → "Active").
 */
export const titleCase = (value: string): string =>
  value.charAt(0).toUpperCase() + value.slice(1);

/**
 * Format an ISO 8601 date string for transaction display.
 * e.g. "2026-04-02T14:17:23+01:00" → "Apr 2nd, 14:17:23"
 */
export const formatTransactionDate = (iso: string): string => {
  const d = new Date(iso);

  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const month = months[d.getMonth()];
  const day = d.getDate();

  const ordinal = (n: number): string => {
    if (n >= 11 && n <= 13) return `${n}th`;
    const last = n % 10;
    if (last === 1) return `${n}st`;
    if (last === 2) return `${n}nd`;
    if (last === 3) return `${n}rd`;
    return `${n}th`;
  };

  const time = [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');

  return `${month} ${ordinal(day)}, ${time}`;
};

/**
 * Format an ISO date string for day-section headers.
 * e.g. "2026-04-03T14:22:00+01:00" → "Thur, 3 Apr 2026"
 */
export const formatSectionDate = (iso: string): string => {
  const d = new Date(iso);
  const days = ['Sun', 'Mon', 'Tues', 'Wed', 'Thur', 'Fri', 'Sat'];
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

/**
 * Format an ISO date string for transaction history rows.
 * e.g. "2026-02-15T15:16:00+01:00" → "Feb 15th, 2026 | 03:16 PM"
 */
export const formatTransactionDateTime = (iso: string): string => {
  const d = new Date(iso);
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const day = d.getDate();

  const ordinal = (n: number): string => {
    if (n >= 11 && n <= 13) return `${n}th`;
    const last = n % 10;
    if (last === 1) return `${n}st`;
    if (last === 2) return `${n}nd`;
    if (last === 3) return `${n}rd`;
    return `${n}th`;
  };

  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;

  return `${months[d.getMonth()]} ${ordinal(day)}, ${d.getFullYear()} | ${String(h12).padStart(2, '0')}:${mins} ${ampm}`;
};

/**
 * Format an ISO timestamp as a friendly cap-expiry label.
 * e.g. "2026-06-05T10:33:00Z" → "11:33 AM today" / "3:33 PM tomorrow".
 * Falls back to a short date ("Jun 7") for dates further out.
 */
export const formatCapExpiry = (iso: string): string => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;

  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  const time = `${h12}:${mins} ${ampm}`;

  // Compare calendar days (ignoring time) to label today/tomorrow.
  const startOfDay = (x: Date) =>
    new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dayDiff = Math.round(
    (startOfDay(d) - startOfDay(new Date())) / 86_400_000,
  );

  if (dayDiff === 0) return `${time} today`;
  if (dayDiff === 1) return `${time} tomorrow`;

  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${time} on ${months[d.getMonth()]} ${d.getDate()}`;
};

/**
 * Format a Nigerian phone number for display.
 */
export const formatPhoneNumber = (phone: string): string => {
  return phone.replace(/^\+234/, '0');
};

/**
 * Format an ISO date string as "YYYY/MM/DD".
 */
export const formatDateSlash = (iso: string): string => {
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}/${mm}/${dd}`;
};

/**
 * Format an ISO date string as "March 21, 2026".
 */
export const formatDateLong = (iso: string): string => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

/**
 * Format a Date as "13 Jan, 2026".
 */
export const formatDateShort = (date: Date): string => {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${date.getDate()} ${months[date.getMonth()]}, ${date.getFullYear()}`;
};
