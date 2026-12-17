import { NewReport } from "@/components/NewReport";

export const metadata = { title: "New Report · Maintenance Checklist" };

export default async function NewReportPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string | string[] }>;
}) {
  const { draft } = await searchParams;
  const draftId = typeof draft === "string" ? draft : undefined;
  return <NewReport key={draftId ?? "new"} draftId={draftId} />;
}
