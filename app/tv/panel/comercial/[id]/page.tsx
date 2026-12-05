import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { AdBannerForm } from "@/components/panel/ads/ad-banner-form";
import { PanelHeader } from "@/components/panel/panel-header";
import { getPanelAd } from "@/lib/ads/panel";
import { adImageUrl } from "@/lib/ads/queries";
import { isAdSlotId } from "@/lib/ads/types";
import { requireEditorialStaff } from "@/lib/editorial/auth";

export const dynamic = "force-dynamic";

const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Salta" }).format(new Date(iso));

export default async function EditAdPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireEditorialStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const banner = await getPanelAd(id);
  if (!banner || !isAdSlotId(banner.slot)) notFound();

  return (
    <>
      <PanelHeader profile={profile} />
      <main className="shell py-7 sm:py-10">
        <Link href="/tv/panel/comercial" className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-sand">
          <ArrowLeft size={15} aria-hidden />
          Publicidad
        </Link>
        <h1 className="display mt-4 text-[clamp(1.9rem,6vw,3rem)]">Editar campaña</h1>
        <p className="mt-2 text-sm text-fg-muted">{banner.advertiser_name}</p>
        <div className="mt-8">
          <AdBannerForm
            initial={{
              id: banner.id,
              slot: banner.slot,
              advertiser: banner.advertiser_name,
              destination: banner.destination_url,
              alt: banner.alt,
              startsOn: day(banner.starts_at),
              endsOn: day(new Date(Date.parse(banner.ends_at) - 1000).toISOString()),
              title: banner.title ?? "",
              excerpt: banner.excerpt ?? "",
              imageUrl: adImageUrl(banner.image_path),
              mobileImageUrl: banner.image_path_mobile ? adImageUrl(banner.image_path_mobile) : null,
            }}
          />
        </div>
      </main>
    </>
  );
}
