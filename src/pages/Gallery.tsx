import React, { useEffect, useState, useMemo } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Skeleton } from "@/components/ui/skeleton";
import ProjectGalleryModal from "@/components/ProjectGalleryModal";
import { groupProjects, Project } from "@/components/groupProjects";

const INITIAL_VISIBLE = 4;
const LOAD_MORE_STEP = 4;
const COLLECTION_PAGE_SIZE = 6;

// List the 4 projects you want to feature first (use folder names)
const FEATURED_PROJECTS = [
  "Defender",
  "Audi R8",
  "Volvo XC40 Ceramic Coated",
  "GLC 220d",
];

export default function Gallery({ variant = "gallery" }: { variant?: "gallery" | "collection" }) {
  const isCollection = variant === "collection";
  const [items, setItems] = useState<ManifestItem[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [visibleCount, setVisibleCount] = useState(isCollection ? COLLECTION_PAGE_SIZE : INITIAL_VISIBLE);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadImages() {
      setLoading(true);
      setItems([]);

      try {
        // 1. Get folders (projects)
        const { data: folders, error } = await supabase.storage
          .from("images")
          .list("", { limit: 100 });

        if (error || !folders) {
          console.error("Error fetching folders:", error);
          if (isMounted) setItems([]);
          return;
        }

        // Keep featured folders first, then sort the rest alphabetically.
        const featuredOrder = new Map(
          FEATURED_PROJECTS.map((name, index) => [name, index]),
        );

        folders.sort((a, b) => {
          const aName = a.name ?? "";
          const bName = b.name ?? "";
          const aFeaturedRank =
            featuredOrder.get(aName) ?? Number.MAX_SAFE_INTEGER;
          const bFeaturedRank =
            featuredOrder.get(bName) ?? Number.MAX_SAFE_INTEGER;

          if (aFeaturedRank !== bFeaturedRank) {
            return aFeaturedRank - bFeaturedRank;
          }

          return aName.localeCompare(bName);
        });

        // 2. Loop each folder
        for (const folder of folders) {
          if (!folder.name) continue;

          const { data: files, error: filesError } = await supabase.storage
            .from("images")
            .list(folder.name);

          if (filesError || !files) {
            console.error("Error fetching files:", filesError);
            continue;
          }

          // Sort images alphabetically
          files.sort((a, b) => a.name.localeCompare(b.name));

          // Use Promise.all to create signed URLs for private bucket
          const mapped: ManifestItem[] = await Promise.all(
            files.map(async (file) => {
              const path = `${folder.name}/${file.name}`;
              const { data: signedData, error: signedError } =
                await supabase.storage.from("images").createSignedUrl(path, 60); // URL valid for 60 seconds

              if (signedError || !signedData) {
                console.error("Error creating signed URL:", signedError);
                return null;
              }

              return {
                id: path,
                src: signedData.signedUrl,
                alt: folder.name,
                project: {
                  id: folder.name,
                  title: folder.name,
                },
              };
            }),
          );

          const folderItems = mapped.filter(Boolean) as ManifestItem[];

          if (!isMounted || folderItems.length === 0) {
            continue;
          }

          // Append each folder as soon as it is ready so cards render progressively.
          setItems((prev) => [...prev, ...folderItems]);
        }
      } catch (err) {
        console.error("Gallery load error:", err);
        if (isMounted) setItems([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadImages();

    return () => {
      isMounted = false;
    };
  }, []);

  // Group projects
  const projects = useMemo(() => {
    const grouped = groupProjects(items);

    // Featured first
    const featured = FEATURED_PROJECTS.map((id) =>
      grouped.find((p) => p.id === id),
    ).filter(Boolean) as Project[];

    const others = grouped.filter((p) => !FEATURED_PROJECTS.includes(p.id));

    return [...featured, ...others];
  }, [items]);

  const visibleProjects = projects.slice(0, visibleCount);
  const hasMore = visibleCount < projects.length;
  const skeletonCount = isCollection && loading ? visibleCount - visibleProjects.length : 0;

  return (
    <section className={isCollection
      ? "mx-auto w-[91%] max-w-[1650px] pb-16 pt-6 sm:pt-8"
      : "px-4 py-14 md:py-20 bg-background"}>
      {isCollection && (
        <h1 className="mb-8 border-b-2 border-white/40 pb-5 text-[clamp(3rem,4.6vw,5.5rem)] font-medium leading-[1.14] tracking-tight sm:mb-12">
          Our<br />Work.
        </h1>
      )}
      {loading && !isCollection && (
        <div className="text-center text-muted-foreground">
          Loading gallery...
        </div>
      )}

      <>
        <div className={isCollection
          ? "grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3"
          : "max-w-6xl mx-auto grid gap-6 grid-cols-1 md:grid-cols-2"}
          aria-busy={skeletonCount > 0 || undefined}>
          {visibleProjects.map((project, idx) => {
            const cover = project.items[0];

            if (isCollection) {
              return (
                <button
                  key={project.id}
                  type="button"
                  aria-label={`View ${project.title} project photos`}
                  onClick={() => setActiveProject(project)}
                  className="group relative block aspect-square w-full touch-manipulation overflow-hidden bg-white/5 text-left focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <img
                    src={cover.src}
                    alt=""
                    loading={idx < 3 ? "eager" : "lazy"}
                    decoding="async"
                    className="absolute inset-0 size-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black via-black/40 to-transparent p-[7%] text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100">
                    <h2 className="text-xl font-bold leading-tight">{project.title}</h2>
                    <p className="mt-1 text-xs text-white/75">{project.items.length} {project.items.length === 1 ? "photo" : "photos"}</p>
                  </div>
                </button>
              );
            }

            return (
              <div
                key={project.id}
                role="button"
                tabIndex={0}
                onClick={() => setActiveProject(project)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    setActiveProject(project);
                  }
                }}
                className="
                  group
                  relative
                  overflow-hidden
                  rounded-2xl
                  border
                  bg-card
                  text-left
                  cursor-pointer
                  touch-manipulation
                  focus:outline-none
                  hover:border-secondary-hover
                  hover:border-2
                  transition
                "
              >
                <ResponsivePicture
                  item={cover}
                  eager={idx < 2}
                  className="w-full h-auto object-cover"
                />

                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity" />

                <div className="pointer-events-none absolute bottom-0 left-0 right-0 text-white bg-black/60 px-4 py-3 backdrop-blur-sm">
                  <h3 className="text-lg font-bold leading-tight">
                    {project.title}
                  </h3>
                  <p className="text-sm opacity-80">
                    {project.items.length} photos
                  </p>
                </div>
              </div>
            );
          })}
          {Array.from({ length: skeletonCount }, (_, index) => (
            <Skeleton
              key={index}
              aria-hidden="true"
              className="aspect-square rounded-none bg-white/[.07] motion-reduce:animate-none"
            />
          ))}
        </div>

        {!loading && projects.length === 0 && (
          <div className="mt-8 text-center text-muted-foreground">
            No gallery projects available.
          </div>
        )}

        {/* Load more */}
        {hasMore && (
          <div className="mt-12 flex justify-center">
            <button
              onClick={() =>
                setVisibleCount((c) =>
                  Math.min(c + (isCollection ? COLLECTION_PAGE_SIZE : LOAD_MORE_STEP), projects.length),
                )
              }
              className={isCollection
                ? "min-h-11 border border-white/35 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-black focus-visible:outline focus-visible:outline-white"
                : `
                rounded-xl
                border
                border-secondary
                px-6
                py-3
                text-secondary
                font-semibold
                hover:bg-secondary
                hover:text-black
                transition
              `}
            >
              Load more
            </button>
          </div>
        )}

        {activeProject && (
          <ProjectGalleryModal
            title={activeProject.title}
            items={activeProject.items}
            onClose={() => setActiveProject(null)}
          />
        )}
      </>
    </section>
  );
}

export type ManifestItem = {
  id: string;
  src: string;
  alt: string;
  project?: { id: string; title: string };
};

export function ResponsivePicture({
  item,
  eager = false,
  className,
}: {
  item: ManifestItem;
  eager?: boolean;
  className?: string;
}) {
  return (
    <img
      src={item.src}
      alt={item.alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      className={className}
      style={{
        width: "100%",
        height: "auto",
        display: "block",
      }}
    />
  );
}
