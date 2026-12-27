import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";
import type { Language } from "./pages";
import { MetaTags } from "./MetaTags";

function flattenMeta(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((element) =>
    isValidElement<{ children: ReactNode }>(element) && element.type === Fragment
      ? flattenMeta(element.props.children) : [element],
  );
}

export function SiteMetadata({ lang }: { lang: Language }) {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, "") || "/";
  return <Helmet htmlAttributes={{ lang }}>{flattenMeta(MetaTags({ path, lang }))}</Helmet>;
}
