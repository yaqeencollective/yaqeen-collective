import { redirect } from "next/navigation";

/** Legacy URL — kept so old links and the footer keep working. */
export default function NewsletterPage(): never {
  redirect("/community");
}
