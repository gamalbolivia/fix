import { t } from "@/i18n";
import type { DetailPhoto } from "@/server/report-detail";

/** Fotos del vecino ("antes") y la del municipio al resolver ("después"). */
export function PhotoGallery({ photos }: { photos: DetailPhoto[] }) {
  const before = photos.filter((p) => p.kind === "evidence");
  const after = photos.filter((p) => p.kind === "resolution");
  if (!photos.length) return null;
  const grid = (list: DetailPhoto[], label: string) => (
    <figure className="space-y-1">
      <figcaption className="text-sm font-semibold">{label}</figcaption>
      <ul className="grid grid-cols-2 gap-2">
        {list.map((p, i) => (
          <li key={p.url}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={`${label} ${i + 1}`} className="fix-photo h-36 w-full rounded-xl border-2 border-black object-cover" loading="lazy" />
          </li>
        ))}
      </ul>
    </figure>
  );
  return (
    <section aria-label={t("photosTitle")} className={after.length ? "grid gap-3 sm:grid-cols-2" : ""}>
      {before.length > 0 && grid(before, after.length ? t("photoBefore") : t("photosTitle"))}
      {after.length > 0 && grid(after, t("photoAfter"))}
    </section>
  );
}
