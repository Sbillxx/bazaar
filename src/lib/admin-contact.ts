export function getAdminWaPhone(): string {
  const raw = (process.env.NEXT_PUBLIC_ADMIN_WA || '6281221102891').replace(/\D/g, '');
  if (!raw) return '6281221102891';
  if (raw.startsWith('0')) return `62${raw.slice(1)}`;
  return raw;
}

export function getAdminWaUrl(message: string): string {
  const phone = getAdminWaPhone();
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
