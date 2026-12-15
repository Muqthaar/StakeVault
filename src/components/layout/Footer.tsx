import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { ContactDetails } from "@/components/layout/ContactDetails";

const cols = [
  {
    title: "StakeVault",
    items: [
      { href: "/about", label: "About" },
      { href: "/rules", label: "Rules" },
      { href: "/privacy", label: "Privacy" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Explore",
    items: [
      { href: "/projects", label: "Projects" },
      { href: "/register", label: "Create account" },
      { href: "/my-projects", label: "Submit a Project" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="glass mt-16 border-x-0 border-b-0">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-muted">
            Academic virtual investment for student projects. Simulated values
            only. Not real investments.
          </p>
        </div>
        {cols.map((col) => (
          <div key={col.title}>
            <p className="text-sm font-semibold text-foreground">{col.title}</p>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {col.items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="transition-colors duration-250 hover:text-foreground">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <p className="text-sm font-semibold text-foreground">Contact us</p>
          <ContactDetails />
        </div>
      </div>
    </footer>
  );
}
