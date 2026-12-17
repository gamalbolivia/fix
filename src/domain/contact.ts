export class ContactError extends Error {}
export type Contact = { email?: string; phone?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Celular boliviano: 8 dígitos que empiezan con 6 o 7, con o sin +591. Devuelve +591XXXXXXXX. */
function normalizePhone(raw: string): string {
  const digits = raw.replace(/[\s\-().]/g, "").replace(/^\+/, "");
  const local = digits.startsWith("591") ? digits.slice(3) : digits;
  if (!/^[67]\d{7}$/.test(local)) throw new ContactError("invalid_phone");
  return `+591${local}`;
}

/** Contacto opcional para seguimiento: al menos un correo o un celular, ambos válidos. */
export function parseContact(input: { email?: string; phone?: string }): Contact {
  const email = input.email?.trim().toLowerCase() ?? "";
  const phone = input.phone?.trim() ?? "";
  if (!email && !phone) throw new ContactError("empty");
  const out: Contact = {};
  if (email) {
    if (!EMAIL.test(email)) throw new ContactError("invalid_email");
    out.email = email;
  }
  if (phone) out.phone = normalizePhone(phone);
  return out;
}
