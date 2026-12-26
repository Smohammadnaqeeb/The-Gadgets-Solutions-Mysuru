import Link from "next/link";
import { ChevronRight } from "lucide-react";

export type Crumb = { href?: string; label: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-titanium-500">
        {items.map((c, i) => (
          <li key={c.label} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight aria-hidden className="size-3.5" />}
            {c.href ? (
              <Link href={c.href} className="hover:text-titanium-200">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-titanium-300">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({
  title,
  intro,
  crumbs,
  children,
}: {
  title: React.ReactNode;
  intro?: React.ReactNode;
  crumbs?: Crumb[];
  children?: React.ReactNode;
}) {
  return (
    <header className="border-b border-graphite-800">
      <div className="container-page pb-14 pt-10 sm:pt-14">
        {crumbs && <Breadcrumbs items={[{ href: "/", label: "Home" }, ...crumbs]} />}
        <h1 className="type-machined mt-6 max-w-4xl text-h1 text-white">{title}</h1>
        {intro && <p className="prose-page mt-5 text-lg leading-relaxed text-titanium-400">{intro}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </header>
  );
}
