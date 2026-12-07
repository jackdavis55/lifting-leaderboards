import { logout } from "@/app/auth/actions";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { memberProfile } from "@/lib/member/data";
import { saveProfile } from "../actions";

export default async function Onboarding() {
  const { profile } = await memberProfile();
  if (profile) redirect("/dashboard");

  return <section className="panel">
    <h1>Member setup</h1>
    <p>Complete your profile to record lifts. The draft competition is for adults aged 18 and over.</p>
    <ProfileForm action={saveProfile.bind(null, true)} />
    <form action={logout} className="mt-6"><button className="button button-secondary" type="submit">Log out</button></form>
  </section>;
}
