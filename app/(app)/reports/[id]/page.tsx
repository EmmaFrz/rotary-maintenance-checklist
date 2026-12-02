import { ReportDetailView } from "@/components/ReportDetailView";

export const metadata = { title: "Report · Maintenance Checklist" };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReportDetailView id={id} />;
}
