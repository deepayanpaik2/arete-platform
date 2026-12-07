import { redirect } from "next/navigation";
import { getViewerSummary } from "@/lib/server-data";

export const dynamic = "force-dynamic";

export default async function MyProfileRedirectPage() {
  const viewer = await getViewerSummary();
  if (!viewer) {
    redirect("/login?next=/profile");
  }
  redirect(`/profile/${encodeURIComponent(viewer.profile.username)}`);
}
