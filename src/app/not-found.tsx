import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[58vh] max-w-2xl items-center py-12">
      <Card variant="gradient-border" className="w-full px-6 py-10 text-center sm:px-12">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary-light text-primary">
          <SearchX className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-primary">404 · Not found</p>
        <h1 className="mt-2 text-3xl font-bold text-foreground">This project trail ends here.</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
          The page may have moved, or the project is no longer available. Head back to the marketplace to keep exploring.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button href="/projects">Explore projects</Button>
          <Link href="/" className="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-muted hover:bg-surface-raised hover:text-foreground">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Home
          </Link>
        </div>
      </Card>
    </div>
  );
}
