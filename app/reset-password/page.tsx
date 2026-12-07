import { AuthForm } from "@/components/auth-form";

export const dynamic = "force-dynamic";

export default function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return <AuthForm kind="reset" searchParams={searchParams} />;
}
