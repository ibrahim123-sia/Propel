import { SearchPage } from "@/components/site/search/search-page";
import { searchMetadata } from "@/features/search/metadata";

/** Per request: the URL decides what renders; data is cached. */
export const instant = false;

const preset = { purpose: "rent" } as const;

export function generateMetadata(props: PageProps<"/[lang]/rent">) {
  return searchMetadata(preset, props.searchParams, props.params);
}

/** Homes for rent (06 §1). */
export default function RentPage(props: PageProps<"/[lang]/rent">) {
  return <SearchPage preset={preset} searchParams={props.searchParams} />;
}
