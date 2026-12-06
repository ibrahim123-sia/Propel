import { SiteChrome } from "@/components/site/site-chrome";

export default function SiteLayout({ children }: LayoutProps<"/[lang]">) {
  return <SiteChrome>{children}</SiteChrome>;
}
