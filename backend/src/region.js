/**
 * Which market this deployment serves. One codebase, two editions:
 *   CLINOVARA_REGION=in (default) — India: ₹, GST receipts, IST, +91, Indian languages, WhatsApp-first.
 *   CLINOVARA_REGION=us           — United States: $, sales-tax-free receipts, US time zones, +1, English/Spanish, SMS-first, HIPAA.
 * It decides the demo clinic, a new clinic's defaults and the public website's copy.
 */
export const REGION = String(process.env.CLINOVARA_REGION || 'in').toLowerCase() === 'us' ? 'us' : 'in';
export const IS_US = REGION === 'us';
/** Default clinic time zone when a clinic has not set one. */
export const REGION_TZ = IS_US ? 'America/Chicago' : 'Asia/Kolkata';
/** Locale for numbers and dates in server-written text (receipts, messages). */
export const REGION_LOCALE = IS_US ? 'en-US' : 'en-IN';
/** Demo staff logins (the owner is DEMO in registry.js). */
export const DEMO_STAFF = IS_US
  ? { frontDesk: { email: 'frontdesk@smilecare.example', name: 'Jessica (Front desk)' }, dentist: { email: 'drchen@smilecare.example', name: 'Dr. David Chen' }, campaignAuthor: 'Jessica Morgan' }
  : { frontDesk: { email: 'frontdesk@smilecare.example', name: 'Kavitha (Front desk)' }, dentist: { email: 'vikram@smilecare.example', name: 'Dr. Vikram Menon' }, campaignAuthor: 'Kavitha Nair' };
/** Fallbacks when a clinic's settings.locale is missing a field. */
export const REGION_CURRENCY = IS_US ? '$' : '₹';
export const REGION_DIAL = IS_US ? '1' : '91';
/** Rewrites India-specific wording in built-in copy for the US edition (WhatsApp-first, EMI, Indian observances). */
export function regionText(s) {
  if (!IS_US || typeof s !== 'string') return s;
  return s.replace(/WhatsApp invitation/g, 'text invitation').replace(/WhatsApp message/g, 'text message').replace(/a WhatsApp/g, 'a text').replace(/WhatsApp/g, 'text')
    .replace(/EMI options/g, 'payment plan and CareCredit options').replace(/EMI help/g, 'payment plan help').replace(/no-cost EMI/g, 'monthly payment plans').replace(/\bEMI\b/g, 'payment plan')
    .replace(/Oral Health Day, school or community camp/g, "Children's Dental Health Month, school or community event").replace(/check-up camp/g, 'check-up event').replace(/6-monthly/g, 'six-month');
}
