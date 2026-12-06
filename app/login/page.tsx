import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CompanyLogo } from "@/components/CompanyLogo";
import { COMPANY_NAME } from "@/lib/business-rules";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/next-path";
import { LoginForm } from "./login-form";

export const metadata = { title: "Log in · Maintenance Checklist" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = safeNextPath((await searchParams).next);
  const session = await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (session) redirect(next);

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-4">
      <div className="w-full max-w-sm">
        <div className="card p-7 shadow-xl">
          <div className="mb-6 flex flex-col items-center text-center">
            <CompanyLogo priority className="mb-5 w-64" />
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Maintenance Checklist
            </h1>
            <p className="mt-1 text-sm text-slate-500">Sign in to continue</p>
          </div>
          <LoginForm next={next} />
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">{COMPANY_NAME}</p>
      </div>
    </main>
  );
}
