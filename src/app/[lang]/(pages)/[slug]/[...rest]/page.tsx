import { notFound } from "next/navigation";

/**
 * Deeper addresses no route matches ("/old-site/listing.php"): the site's helpful 404 with the
 * header, search and popular areas (and the 404 monitor), not the bare global page.
 */
export default function NoSuchPage(): never {
  notFound();
}
