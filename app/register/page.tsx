import { AuthForm } from "@/components/auth-form";

export default function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return <AuthForm kind="register" searchParams={searchParams} />;
}
