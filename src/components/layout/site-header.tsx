"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog, NavigationMenu } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { ChevronDown, Menu, Phone, X, UserRound } from "lucide-react";
import { primaryNav } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/layout/wordmark";
import { ServiceIcon } from "@/components/repairs/service-icon";
import { cn } from "@/lib/utils";

export type HeaderRepair = { slug: string; name: string; icon: string | null; short: string };

export function SiteHeader({
  businessName,
  logoUrl,
  repairs = [],
  phone,
}: {
  businessName: string;
  logoUrl?: string | null;
  repairs?: HeaderRepair[];
  /** Display + tel: href, only when a phone number is configured. */
  phone?: { display: string; href: string } | null;
}) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const linkClass = (active: boolean) =>
    cn("relative whitespace-nowrap rounded-md px-3 py-2 text-[0.9375rem] transition-colors", active ? "text-white" : "text-titanium-400 hover:text-white");
  const Underline = () => (
    <motion.span
      layoutId="nav-underline"
      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
      className="absolute inset-x-3 -bottom-0.5 h-px bg-gradient-to-r from-transparent via-electric-400 to-transparent"
    />
  );

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-300",
        scrolled ? "border-graphite-700/80 bg-black/75 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl" : "border-transparent bg-transparent",
      )}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>
      <div className="container-page flex h-16 items-center gap-6">
        <Link href="/" className="shrink-0" aria-label={`${businessName} home`}>
          <Wordmark name={businessName} logoUrl={logoUrl} />
        </Link>

        <NavigationMenu.Root aria-label="Primary" className="relative hidden flex-1 lg:block" delayDuration={80}>
          <NavigationMenu.List className="flex items-center gap-1">
            {primaryNav.map((item) =>
              item.href === "/services" && repairs.length ? (
                <NavigationMenu.Item key={item.href} className="relative">
                  <NavigationMenu.Trigger
                    className={cn(linkClass(isActive(item.href)), "group flex items-center gap-1 outline-none focus-visible:ring-2 focus-visible:ring-electric-400")}
                  >
                    {item.label}
                    <ChevronDown aria-hidden className="size-3.5 transition-transform duration-300 group-data-[state=open]:rotate-180" />
                    {isActive(item.href) && <Underline />}
                  </NavigationMenu.Trigger>
                  <NavigationMenu.Content className="absolute left-0 top-full z-50 mt-2 w-[min(40rem,80vw)] origin-top-left rounded-2xl border border-graphite-700 bg-graphite-950/95 p-3 shadow-2xl shadow-black/60 backdrop-blur-xl data-[state=closed]:animate-[menu-out_160ms_ease-in_forwards] data-[state=open]:animate-[menu-in_240ms_var(--ease-out-expo)]">
                    <ul className="grid grid-cols-2 gap-1">
                      {repairs.slice(0, 8).map((r) => (
                        <li key={r.slug}>
                          <NavigationMenu.Link asChild>
                            <Link href={`/services/${r.slug}`} className="group flex gap-3 rounded-xl p-3 transition-colors hover:bg-graphite-850 focus-visible:bg-graphite-850">
                              <ServiceIcon name={r.icon} size="sm" />
                              <span>
                                <span className="block text-sm font-medium text-white">{r.name}</span>
                                <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-titanium-500">{r.short}</span>
                              </span>
                            </Link>
                          </NavigationMenu.Link>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2 flex items-center justify-between border-t border-graphite-800 px-3 pt-3 text-sm">
                      <NavigationMenu.Link asChild>
                        <Link href="/services" className="text-electric-400 hover:underline">
                          All repairs
                        </Link>
                      </NavigationMenu.Link>
                      <NavigationMenu.Link asChild>
                        <Link href="/devices" className="text-titanium-400 hover:text-white">
                          Find your phone
                        </Link>
                      </NavigationMenu.Link>
                    </div>
                  </NavigationMenu.Content>
                </NavigationMenu.Item>
              ) : (
                <NavigationMenu.Item key={item.href}>
                  <NavigationMenu.Link asChild active={isActive(item.href)}>
                    <Link href={item.href} aria-current={isActive(item.href) ? "page" : undefined} className={linkClass(isActive(item.href))}>
                      {item.label}
                      {isActive(item.href) && <Underline />}
                    </Link>
                  </NavigationMenu.Link>
                </NavigationMenu.Item>
              ),
            )}
          </NavigationMenu.List>
        </NavigationMenu.Root>

        <div className="ml-auto flex items-center gap-2">
          {phone && (
            <a
              href={phone.href}
              className="tabular hidden h-10 items-center gap-2 whitespace-nowrap rounded-md px-3 text-sm text-titanium-300 transition-colors hover:bg-graphite-850 hover:text-white lg:flex"
              aria-label={`Call ${businessName} on ${phone.display}`}
              title={`Call ${phone.display}`}
            >
              <Phone aria-hidden className="size-4 text-electric-400" />
              {/* Full number only where there's room; icon-only otherwise. */}
              <span className="hidden 2xl:inline">{phone.display}</span>
            </a>
          )}
          <Link
            href="/account"
            className="hidden size-10 items-center justify-center rounded-md text-titanium-400 transition-colors hover:bg-graphite-850 hover:text-white sm:flex"
            aria-label="Your account"
          >
            <UserRound className="size-[1.15rem]" />
          </Link>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/booking">Book a repair</Link>
          </Button>

          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-[fade-in_200ms_ease-out]" />
              <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-graphite-700 bg-graphite-950 p-6 data-[state=open]:animate-[slide-in_320ms_var(--ease-out-expo)]">
                <div className="flex items-center justify-between">
                  <Dialog.Title className="text-sm text-titanium-400">Menu</Dialog.Title>
                  <Dialog.Close asChild>
                    <Button variant="ghost" size="icon" aria-label="Close menu">
                      <X />
                    </Button>
                  </Dialog.Close>
                </div>
                <Dialog.Description className="sr-only">Site navigation</Dialog.Description>
                {/* Close the menu when any link inside is followed. */}
                <nav aria-label="Mobile" className="mt-6 flex-1 overflow-y-auto" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
                  <ul className="divide-y divide-graphite-800">
                    {[...primaryNav, { href: "/account", label: "Your account", description: "Bookings, quotations, invoices and warranties" }].map((item, i) => (
                      <li key={item.href} className="menu-item-in" style={{ "--i": i } as React.CSSProperties}>
                        <Link href={item.href} aria-current={isActive(item.href) ? "page" : undefined} className="group flex items-center justify-between gap-3 py-4">
                          <span>
                            <span className={cn("type-wide block text-xl font-semibold", isActive(item.href) ? "text-electric-300" : "text-white")}>{item.label}</span>
                            {item.description && <span className="mt-0.5 block text-sm text-titanium-500">{item.description}</span>}
                          </span>
                          <ChevronDown aria-hidden className="size-4 -rotate-90 text-titanium-500 transition-transform group-active:translate-x-1" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
                {phone && (
                  <Button asChild size="lg" variant="outline" className="menu-item-in mt-6 w-full" style={{ "--i": primaryNav.length + 1 } as React.CSSProperties}>
                    <a href={phone.href}>
                      <Phone /> Call {phone.display}
                    </a>
                  </Button>
                )}
                <Button asChild size="lg" className={cn("menu-item-in w-full", phone ? "mt-3" : "mt-6")} style={{ "--i": primaryNav.length + 2 } as React.CSSProperties}>
                  <Link href="/booking" onClick={() => setOpen(false)}>
                    Book a repair
                  </Link>
                </Button>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
}
