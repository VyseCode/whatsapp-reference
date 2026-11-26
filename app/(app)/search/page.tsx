import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { SearchView } from "@/components/SearchView";

export default async function SearchPage(props: PageProps<"/search">) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { q } = await props.searchParams;
  return <SearchView initialQuery={typeof q === "string" ? q : ""} />;
}
