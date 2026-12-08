export const CATEGORIES = [
  { name: "Cement", image: "/products/cement.svg", bg: "#FDE7D9", fg: "#C2410C" },
  { name: "Steel", image: "/products/steel.svg", bg: "#DCE6F5", fg: "#3245B8" },
  { name: "Tiles", image: "/products/tiles.svg", bg: "#D7F0EC", fg: "#0F766E" },
  { name: "Pipes", image: "/products/pipes.svg", bg: "#DBEDFB", fg: "#1D6FB8" },
  { name: "Sanitaryware", image: "/products/sanitaryware.svg", bg: "#E9E4FB", fg: "#6D28D9" },
  { name: "Adhesives", image: "/products/adhesives.svg", bg: "#FCEFC7", fg: "#A16207" },
  { name: "Electrical", image: "/products/electrical.svg", bg: "#FADCE5", fg: "#BE185D" },
  { name: "Hardware", image: "/products/hardware.svg", bg: "#DDEBD6", fg: "#3F6212" },
  { name: "Paints", image: "/products/paints.svg", bg: "#FBDCD2", fg: "#B4400F" },
] as const;

export type CategoryName = (typeof CATEGORIES)[number]["name"];

export function categoryStyle(name: string | null | undefined) {
  return CATEGORIES.find((c) => c.name === name) ?? { name: name ?? "Other", image: "/products/hardware.svg", bg: "#E7EAF0", fg: "#475569" };
}

export const UNITS = ["bag", "kg", "box", "pc", "coil", "length", "pair", "bucket", "l", "sqft", "ton"] as const;

export type Tone = "blue" | "green" | "amber" | "red" | "violet" | "slate" | "orange" | "teal";

export const ORDER_STATUS: Record<string, { label: string; tone: Tone; step: number; hint: string }> = {
  pending: { label: "New", tone: "amber", step: 0, hint: "Waiting for your confirmation. Stock is not deducted yet." },
  confirmed: { label: "Confirmed", tone: "blue", step: 1, hint: "Stock deducted. Ready to pack." },
  packed: { label: "Packed", tone: "violet", step: 2, hint: "Packed and waiting for the truck." },
  dispatched: { label: "Out for delivery", tone: "orange", step: 3, hint: "On the way to the customer." },
  delivered: { label: "Delivered", tone: "green", step: 4, hint: "Delivered to the customer." },
  cancelled: { label: "Cancelled", tone: "slate", step: -1, hint: "Cancelled. Any deducted stock was returned." },
};
export const ORDER_FLOW = ["pending", "confirmed", "packed", "dispatched", "delivered"] as const;

export const QUOTE_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "slate" },
  sent: { label: "Sent", tone: "blue" },
  approved: { label: "Approved", tone: "green" },
  converted: { label: "Order created", tone: "violet" },
  rejected: { label: "Rejected", tone: "red" },
};

export const PAYMENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  unpaid: { label: "Unpaid", tone: "red" },
  partial: { label: "Part paid", tone: "amber" },
  paid: { label: "Paid", tone: "green" },
};

export const CHANNELS: Record<string, { label: string; tone: Tone }> = {
  whatsapp: { label: "WhatsApp", tone: "green" },
  voice: { label: "Voice note", tone: "violet" },
  document: { label: "PDF / Document", tone: "blue" },
  image: { label: "Photo", tone: "orange" },
  text: { label: "Typed", tone: "slate" },
};

export const INDIAN_STATES: { name: string; code: string }[] = [
  { name: "Andhra Pradesh", code: "37" }, { name: "Assam", code: "18" }, { name: "Bihar", code: "10" }, { name: "Chhattisgarh", code: "22" },
  { name: "Delhi", code: "07" }, { name: "Goa", code: "30" }, { name: "Gujarat", code: "24" }, { name: "Haryana", code: "06" },
  { name: "Himachal Pradesh", code: "02" }, { name: "Jammu and Kashmir", code: "01" }, { name: "Jharkhand", code: "20" }, { name: "Karnataka", code: "29" },
  { name: "Kerala", code: "32" }, { name: "Madhya Pradesh", code: "23" }, { name: "Maharashtra", code: "27" }, { name: "Odisha", code: "21" },
  { name: "Punjab", code: "03" }, { name: "Rajasthan", code: "08" }, { name: "Tamil Nadu", code: "33" }, { name: "Telangana", code: "36" },
  { name: "Uttar Pradesh", code: "09" }, { name: "Uttarakhand", code: "05" }, { name: "West Bengal", code: "19" },
];
