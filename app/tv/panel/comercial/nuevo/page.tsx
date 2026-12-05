import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { AdBannerForm } from "@/components/panel/ads/ad-banner-form";
import { PanelHeader } from "@/components/panel/panel-header";
import { requireEditorialStaff } from "@/lib/editorial/auth";

export const dynamic = "force-dynamic";

export default async function NewAdPage() {
  const profile = await requireEditorialStaff();
  return (
    <>
      <PanelHeader profile={profile} />
      <main className="shell py-7 sm:py-10">
        <Link href="/tv/panel/comercial" className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-sand">
          <ArrowLeft size={15} aria-hidden />
          Publicidad
        </Link>
        <h1 className="display mt-4 text-[clamp(1.9rem,6vw,3rem)]">Nueva campaña</h1>
        <div className="mt-8">
          <AdBannerForm />
        </div>
      </main>
    </>
  );
}
