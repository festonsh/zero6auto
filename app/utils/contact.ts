/**
 * The dealer's numbers, digits only with the country code ("38344123456"). EMPTY until the client gives the real
 * ones: an invented number would send buyers to a stranger. While empty, every "call" / "WhatsApp" button opens
 * the contact page instead.
 */
export const CONTACT = { phone: '', whatsapp: '' } as const

/** WhatsApp chat link with an optional first message; the contact page while the number is not set. */
export function whatsappHref(text = ''): string {
  if (!CONTACT.whatsapp) return '/kontakt'
  return `https://wa.me/${CONTACT.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
/** `tel:` link; the contact page while the number is not set. */
export function phoneHref(): string {
  return CONTACT.phone ? `tel:+${CONTACT.phone}` : '/kontakt'
}
