import Link from "next/link";
import { logout } from "@/app/auth/actions";
import { ProfileForm } from "@/components/profile-form";
import { memberProfile } from "@/lib/member/data";
import { formatDate } from "@/lib/member/fields";
import { requestAccountDeletion, saveProfile } from "../actions";

export default async function Profile({ searchParams }: { searchParams: Promise<{ saved?: string; status?: string }> }) {
  const [{ profile, client, user }, { saved, status }] = await Promise.all([memberProfile(), searchParams]);
  const [request, admin] = await Promise.all([
    client.from("account_deletion_requests").select("requested_at").eq("user_id", user.id).maybeSingle(),
    client.rpc("is_admin"),
  ]);
  return <div className="grid gap-5">
    <section className="panel">
      <h1>Profile</h1>
      {saved === "1" && <p role="status">Profile saved.</p>}
      {status === "logout-error" && <p role="status">Log out failed. Please try again.</p>}
      {profile ? <ProfileForm action={saveProfile.bind(null, false)} profile={profile} />
        : <p><Link href="/onboarding">Complete your member profile</Link> to record lifts.</p>}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <form action={logout}><button className="button button-secondary" type="submit">Log out</button></form>
        {admin.data === true && <Link href="/admin">Administration</Link>}
      </div>
    </section>
    <section className="panel" id="privacy">
      <h2>Your data</h2>
      <p>Download your account details, profile, lift history and privacy request information.</p>
      {/* Use a direct navigation so the browser handles the attachment response. */}
      <a className="button button-secondary" href="/profile/export" download>Download my data</a>
      <h3 className="mb-2 mt-6 font-bold">Request account deletion</h3>
      {status === "confirm-deletion" && <p role="status">Confirm that you want to request deletion.</p>}
      {status === "deletion-error" && <p role="status">Your request could not be submitted. Please try again.</p>}
      {request.error ? <p role="status">Deletion request status is temporarily unavailable.</p>
        : request.data ? <p role="status">Deletion requested on {formatDate(request.data.requested_at.slice(0, 10))}. Your request is awaiting review.</p>
        : <form action={requestAccountDeletion}>
          <p>The centre reviews deletion requests before removing your account and lift history.</p>
          <label className="choice"><input type="checkbox" name="confirm" value="yes" required />I want to request deletion of my account and lift history</label>
          <button className="button button-secondary" type="submit">Request account deletion</button>
        </form>}
    </section>
  </div>;
}
