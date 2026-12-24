import { useTranslation } from "react-i18next";
import { Helmet } from "react-helmet-async";
import type { ReactNode } from "react";
import SiteNavigation from "./SiteNavigation";
import "@fontsource-variable/inter";

export function StudioPage({
  title,
  children,
  error,
  loading,
}: {
  title: string;
  children: ReactNode;
  error: boolean;
  loading: boolean;
}) {
  const { t } = useTranslation("studio");
  return (
    <div className="min-h-screen bg-[#0d0d0d] font-[family-name:'Inter_Variable',Arial,sans-serif] text-white [overflow-wrap:anywhere]">
      <Helmet>
        <title>{title + " | Prime Detailing"}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div className="sticky top-0 z-10 bg-[#0d0d0d]">
        <SiteNavigation />
      </div>
      <main aria-busy={loading && !error}>
        {error ? (
          <p role="alert" className="p-8">
            {t("error")}
          </p>
        ) : (
          <>
            {loading && (
              <span role="status" className="sr-only">
                {t("loading")}
              </span>
            )}
            {children}
          </>
        )}
      </main>
    </div>
  );
}
