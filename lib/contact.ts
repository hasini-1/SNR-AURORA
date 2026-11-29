const query = encodeURIComponent("SNR Aurora Hotel, Guntur, Andhra Pradesh, India");
function mapsLink(value?: string) {
  try {
    const url = new URL(value ?? "");
    if (url.protocol === "https:" && ["www.google.com","maps.google.com","maps.app.goo.gl","www.google.co.in"].includes(url.hostname)) return url.href;
  } catch { /* Use the location search below. */ }
}
export const contact = {
  phone: process.env.HOTEL_CONTACT_PHONE?.trim(),
  email: process.env.HOTEL_CONTACT_EMAIL?.trim(),
  place: mapsLink(process.env.GOOGLE_MAPS_URL),
  search: "https://www.google.com/maps/search/?api=1&query="+query,
  embed: mapsLink(process.env.GOOGLE_MAPS_EMBED_URL) ?? "https://maps.google.com/maps?q="+query+"&output=embed",
};
