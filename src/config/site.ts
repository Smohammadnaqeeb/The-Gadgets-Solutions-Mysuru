/** Site navigation and route map. Business details live in config/business.ts + DB. */

export type NavItem = { href: string; label: string; description?: string };

export const primaryNav: NavItem[] = [
  { href: "/services", label: "Repairs", description: "Every repair we handle, with symptoms and process" },
  { href: "/estimate", label: "Price estimate", description: "Indicative price for your model" },
  { href: "/track", label: "Track repair", description: "Check your repair status" },
  { href: "/our-work", label: "Our work" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export const footerNav: { title: string; items: NavItem[] }[] = [
  {
    title: "Repairs",
    items: [
      { href: "/services", label: "All repairs" },
      { href: "/devices", label: "Find your phone" },
      { href: "/estimate", label: "Price estimate" },
      { href: "/booking", label: "Book a repair" },
    ],
  },
  {
    title: "Customers",
    items: [
      { href: "/track", label: "Track a repair" },
      { href: "/warranty", label: "Check a warranty" },
      { href: "/account", label: "Your account" },
      { href: "/reviews", label: "Reviews" },
    ],
  },
  {
    title: "Company",
    items: [
      { href: "/about", label: "About" },
      { href: "/our-work", label: "Our work" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];
