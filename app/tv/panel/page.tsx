import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { Archive, ArrowLeft, ArrowRight, BarChart3, Edit3, Eye, FileText, Megaphone, Plus, Star, User, Users, X } from "lucide-react";

import { PanelHeader } from "@/components/panel/panel-header";
import { PanelFilterBar } from "@/components/panel/panel-filter-bar";
import { requireEditorialStaff } from "@/lib/editorial/auth";
import { formatPanelDate, STATUS_LABELS } from "@/lib/editorial/format";
import { getEditorialProfiles, getPanelCounts, listPanelArticles, PANEL_PAGE_SIZE } from "@/lib/editorial/panel";
import { isArticleStatus, type ArticleStatus } from "@/lib/editorial/types";
import { getCategories } from "@/lib/editorial/queries";
import { hasStalePriority, priorityGroupOf } from "@/lib/editorial/ranking";

/**
 * Tablero del panel: contadores, filtro por estado, categoría, autor
 * y el listado paginado de todas las publicaciones (borradores y archivadas incluidas).
 *
 * `dynamic = "force-dynamic"` porque acá se ve contenido no publicado: no
 * queremos que quede cacheado en ningún borde.
 */
export const dynamic = "force-dynamic";

const FILTERS: { value: ArticleStatus | "all"; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "draft", label: "Borradores" },
  { value: "published", label: "Publicadas" },
  { value: "archived", label: "Archivadas" },
];

export default async function EditorialPanelPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; categoria?: string; q?: string; autor?: string; pagina?: string }>;
}) {
  const profile = await requireEditorialStaff();
  const query = await searchParams;

  const status = isArticleStatus(query.estado ?? "") ? (query.estado as ArticleStatus) : "all";
  const parsedPage = Number.parseInt(query.pagina ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const categoryId = query.categoria?.trim() || null;
  const search = query.q?.trim().slice(0, 80) || null;

  const authorParam = query.autor?.trim() || null;
  const resolvedAuthorId = authorParam === "yo" ? profile.id : authorParam;

  const [counts, result, categories, staffProfiles] = await Promise.all([
    getPanelCounts({ authorId: resolvedAuthorId }),
    listPanelArticles({ status, categoryId, authorId: resolvedAuthorId, search, page, pageSize: PANEL_PAGE_SIZE }),
    getCategories(),
    getEditorialProfiles(),
  ]);

  const activeAuthorName =
    authorParam === "yo" || authorParam === profile.id
      ? `Mis noticias (${profile.displayName})`
      : staffProfiles.find((p) => p.id === authorParam)?.displayName || "Autor seleccionado";

  const filterHref = (value: ArticleStatus | "all", targetPage?: number) => {
    const params = new URLSearchParams();
    if (value !== "all") params.set("estado", value);
    if (categoryId) params.set("categoria", categoryId);
    if (authorParam) params.set("autor", authorParam);
    if (search) params.set("q", search);
    if (targetPage && targetPage > 1) params.set("pagina", String(targetPage));
    const suffix = params.toString();
    return suffix ? `/tv/panel?${suffix}` : "/tv/panel";
  };

  const authorFilterHref = (targetAuthor: string | null) => {
    const params = new URLSearchParams();
    if (status !== "all") params.set("estado", status);
    if (categoryId) params.set("categoria", categoryId);
    if (targetAuthor) params.set("autor", targetAuthor);
    if (search) params.set("q", search);
    const suffix = params.toString();
    return suffix ? `/tv/panel?${suffix}` : "/tv/panel";
  };

  const isFilteringMyNews = authorParam === "yo" || authorParam === profile.id;

  return (
    <>
      <PanelHeader profile={profile} />

      <main className="shell py-7 sm:py-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow text-sand">Administración editorial</p>
            <h1 className="display mt-3 text-[clamp(2rem,7vw,3.4rem)]">Noticias</h1>
            <p className="mt-2 text-sm text-fg-muted">
              Crear, previsualizar, publicar y archivar. Sin asistencia técnica.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
            <Link href="/tv/panel/audiencia" className="btn btn-ghost">
              <BarChart3 size={17} aria-hidden />
              Audiencia
            </Link>
            <Link href="/tv/panel/comercial" className="btn btn-ghost">
              <Megaphone size={17} aria-hidden />
              Publicidad
            </Link>
            {profile.role === "admin" && (
              <Link href="/tv/panel/equipo" className="btn btn-ghost">
                <Users size={17} aria-hidden />
                Equipo
              </Link>
            )}
            <Link href="/tv/panel/notas/nueva" className="btn btn-primary">
              <Plus size={17} aria-hidden />
              Nueva noticia
            </Link>
          </div>
        </div>

        {/* Contadores */}
        <section className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { icon: FileText, value: counts.published, label: "Publicadas" },
            { icon: Edit3, value: counts.draft, label: "Borradores" },
            { icon: Archive, value: counts.archived, label: "Archivadas" },
            { icon: Eye, value: counts.total, label: "Total" },
          ].map(({ icon: Icon, value, label }) => (
            <article key={label} className="card p-4 sm:p-5">
              <Icon size={17} className="text-sand" aria-hidden />
              <p className="mt-4 font-display text-2xl font-semibold">{value}</p>
              <p className="mt-0.5 font-mono text-[0.58rem] uppercase tracking-[0.12em] text-fg-faint">
                {label} {authorParam ? "(filtradas)" : ""}
              </p>
            </article>
          ))}
        </section>

        {/* Barra superior de pestañas: Estado + Acceso rápido 'Mis noticias' */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <nav
            className="flex flex-wrap gap-2 font-mono text-[0.6rem] uppercase tracking-[0.1em]"
            aria-label="Filtrar por estado"
          >
            {FILTERS.map((filter) => (
              <Link
                key={filter.value}
                href={filterHref(filter.value)}
                aria-current={status === filter.value ? "page" : undefined}
                className={
                  "rounded-full border px-3.5 py-2 transition-colors " +
                  (status === filter.value
                    ? "border-sand/60 bg-sand/10 text-sand"
                    : "border-line text-fg-muted hover:border-sand/40 hover:text-fg")
                }
              >
                {filter.label}
              </Link>
            ))}
          </nav>

          {/* Acceso directo a Mis noticias para cualquier redactor/admin */}
          <div className="flex items-center gap-1.5 font-mono text-[0.62rem] uppercase tracking-[0.1em]">
            <Link
              href={authorFilterHref(null)}
              className={
                "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 transition-colors " +
                (!authorParam
                  ? "border-line bg-fg/10 text-fg font-medium"
                  : "border-line text-fg-muted hover:border-sand/40 hover:text-fg")
              }
            >
              Todas
            </Link>
            <Link
              href={authorFilterHref("yo")}
              className={
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-colors " +
                (isFilteringMyNews
                  ? "border-cyan/60 bg-cyan/15 text-cyan font-medium"
                  : "border-line text-fg-muted hover:border-cyan/40 hover:text-cyan")
              }
            >
              <User size={12} />
              Mis noticias
            </Link>
          </div>
        </div>

        {/* Aviso de filtro de autor activo */}
        {authorParam && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-cyan/30 bg-cyan/10 px-4 py-2 text-xs text-cyan">
            <div className="flex items-center gap-2">
              <User size={14} />
              <span>
                Mostrando notas de: <strong>{activeAuthorName}</strong>
              </span>
            </div>
            <Link
              href={authorFilterHref(null)}
              className="inline-flex items-center gap-1 font-mono text-[0.68rem] text-cyan hover:underline"
            >
              <X size={12} />
              Ver todas
            </Link>
          </div>
        )}

        {/* Buscador y selectores de Categoría y Autor con auto-filtro */}
        <PanelFilterBar
          categories={categories}
          staffProfiles={staffProfiles}
          currentUserId={profile.id}
          currentUserDisplayName={profile.displayName}
          isAdmin={profile.role === "admin"}
          search={search}
          categoryId={categoryId}
          authorParam={authorParam}
          status={status}
        />

        <section className="mt-6 overflow-hidden rounded-2xl border border-line bg-midnight/60">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <h2 className="font-display text-sm font-semibold">Publicaciones</h2>
            {status === "published" ? (
              <span className="hidden text-xs text-fg-faint sm:inline">Ordenadas como se ven en el portal</span>
            ) : null}
            <span className="font-mono text-[0.52rem] uppercase tracking-[0.1em] text-fg-faint">
              {result.total} {result.total === 1 ? "nota" : "notas"}
            </span>
          </div>

          {result.items.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-fg-muted">
              No hay notas con este filtro. Empezá con{" "}
              <Link href="/tv/panel/notas/nueva" className="text-sand hover:underline">
                una nueva noticia
              </Link>
              .
            </p>
          ) : (
            <div className="divide-y divide-line">
              {result.items.map((article, index) => {
                const group = priorityGroupOf(article);
                const showGroup =
                  status === "published" && (index === 0 || priorityGroupOf(result.items[index - 1]).key !== group.key);
                return (
                  <Fragment key={article.id}>
                    {showGroup ? (
                      <div className="flex flex-wrap items-baseline gap-x-3 bg-surface/50 px-4 py-2.5 sm:px-5">
                        <h3 className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-sand">
                          {group.label}
                        </h3>
                        <span className="text-xs text-fg-faint">{group.hint}</span>
                      </div>
                    ) : null}
                    <article className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 sm:grid-cols-[84px_minmax(0,1fr)_auto] sm:gap-4 sm:px-5">
                      <div className="relative aspect-square overflow-hidden rounded-lg border border-line bg-surface">
                        {article.featuredImageUrl ? (
                          <Image
                            src={article.featuredImageUrl}
                            alt=""
                            fill
                            sizes="84px"
                            className="object-cover"
                            unoptimized
                          />
                        ) : null}
                      </div>

                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-mono text-[0.52rem] uppercase tracking-[0.1em]">
                          <span className="text-sand">{article.category.name}</span>
                          <span
                            className={
                              "rounded-full px-2 py-0.5 font-mono text-[0.52rem] font-medium " +
                              (article.status === "published"
                                ? "badge-status-published"
                                : article.status === "archived"
                                  ? "badge-status-archived"
                                  : "badge-status-draft")
                            }
                          >
                            {STATUS_LABELS[article.status]}
                          </span>
                          {article.priority !== 3 ? (
                            <span className="text-fg-faint">
                              prioridad {article.priority > 3 ? "alta" : "baja"} ({article.priority})
                            </span>
                          ) : null}
                          {hasStalePriority(article) ? (
                            <span className="text-sand">revisar prioridad</span>
                          ) : null}
                          {article.isFeatured ? (
                            <span className="inline-flex items-center gap-1 text-sand">
                              <Star size={11} fill="currentColor" aria-hidden /> Destacada
                            </span>
                          ) : null}
                        </p>
                        <h3 className="mt-1 line-clamp-2 break-words font-display text-sm font-semibold sm:text-base">
                          {article.title}
                        </h3>
                        <p className="mt-1 font-mono text-[0.52rem] text-fg-faint">
                          {article.status === "published"
                            ? `Publicada ${formatPanelDate(article.publishedAt)}`
                            : `Modificada ${formatPanelDate(article.updatedAt)}`}
                          {article.authorName ? ` · ${article.authorName}` : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/tv/panel/notas/${article.id}/vista-previa`}
                          aria-label={`Previsualizar ${article.title}`}
                          className="grid size-9 place-items-center rounded-full border border-line text-fg-muted hover:border-sand/60 hover:text-fg"
                        >
                          <Eye size={15} aria-hidden />
                        </Link>
                        <Link
                          href={`/tv/panel/notas/${article.id}`}
                          aria-label={`Editar ${article.title}`}
                          className="grid size-9 place-items-center rounded-full border border-line text-fg-muted hover:border-sand/60 hover:text-fg"
                        >
                          <Edit3 size={15} aria-hidden />
                        </Link>
                      </div>
                    </article>
                  </Fragment>
                );
              })}
            </div>
          )}
        </section>

        {result.pageCount > 1 ? (
          <nav
            className="mt-6 flex items-center justify-between gap-4 font-mono text-xs text-fg-muted"
            aria-label="Paginación"
          >
            {result.page > 1 ? (
              <Link href={filterHref(status, result.page - 1)} className="btn btn-ghost">
                <ArrowLeft size={15} aria-hidden />
                Anteriores
              </Link>
            ) : (
              <span />
            )}
            <span>
              Página {result.page} de {result.pageCount}
            </span>
            {result.page < result.pageCount ? (
              <Link href={filterHref(status, result.page + 1)} className="btn btn-ghost">
                Siguientes
                <ArrowRight size={15} aria-hidden />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </main>
    </>
  );
}
