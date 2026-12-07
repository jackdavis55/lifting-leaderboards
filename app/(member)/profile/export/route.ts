import { supabaseServer } from "@/lib/supabase/server";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const client = await supabaseServer();
  const identity = await client?.auth.getUser();
  const user = identity?.data.user;
  if (!client || identity?.error || !user) {
    return Response.json({ error: "Sign in to download your data." }, { status: 401, headers });
  }

  const { data, error } = await client.rpc("export_my_data");
  if (error || !data) {
    return Response.json({ error: "Your export is temporarily unavailable." }, { status: 503, headers });
  }
  return Response.json({
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email, created_at: user.created_at },
    records: data,
  }, { headers: { ...headers, "Content-Disposition": 'attachment; filename="coxhoe-strength-data.json"' } });
}
