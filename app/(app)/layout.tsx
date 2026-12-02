import { TopBar } from "@/components/TopBar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopBar />
      <div className="mx-auto max-w-5xl px-4 py-4">{children}</div>
    </>
  );
}
