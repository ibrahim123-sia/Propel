import { RootDocument, rootMetadata, rootViewport } from "@/components/root-document";
import "../globals.css";

export const generateMetadata = rootMetadata;
export const viewport = rootViewport;

/** The admin's root layout: English, left to right, whatever languages the website offers. */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <RootDocument lang="en" dir="ltr">
      {children}
    </RootDocument>
  );
}
