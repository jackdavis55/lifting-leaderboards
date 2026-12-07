import Link from "next/link";

export default function Privacy() {
  return <section className="panel"><h1>Privacy</h1><p>Draft for centre approval.</p>
    <p>Public rankings require opt-in. They share your alias, category bands and scores. Your current profile bodyweight appears only if you separately choose to share it. Showing lift weights alongside relative scores lets others estimate your bodyweight at those attempts.</p>
    <p>Your email, exact age and private lift notes stay outside the public leaderboard.</p>
    <p>In <Link href="/profile">your profile</Link>, you can download your account and lift data, leave the public rankings, or request account deletion. A trusted operator reviews deletion requests. The centre’s retention periods and contact details are pending approval.</p>
  </section>;
}
