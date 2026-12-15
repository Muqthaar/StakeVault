"use client";

import { Button } from "@/components/ui/Button";

export function PrintCertificate() {
  return <Button type="button" onClick={() => window.print()}>Print certificate</Button>;
}
