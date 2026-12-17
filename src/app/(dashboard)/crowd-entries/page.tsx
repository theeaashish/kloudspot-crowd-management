import { CrowdEntriesView } from "@/features/dashboard/crowd-entries-view";

export const instant = false;
export const metadata = { title: "Crowd entries | Kloudspot" };

export default function CrowdEntries() {
  return <CrowdEntriesView />;
}
