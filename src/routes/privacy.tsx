import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "Privacy notice · Event Hub SG" }] }),
  component: Privacy,
});

function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-8 px-5 py-10 leading-relaxed">
      <Link to="/" className="inline-flex items-center gap-2 text-sm hover:underline">
        <ArrowLeft className="size-4" /> Back to Event Hub SG
      </Link>
      <header className="space-y-3">
        <ShieldCheck className="size-8 text-cat-tech" />
        <h1 className="text-3xl font-semibold tracking-tight">Privacy notice</h1>
        <p className="text-sm text-muted-foreground">Updated 28 December 2026</p>
        <p>
          You can browse Singapore events without an account. Event Hub SG does not connect to your
          private calendar or collect your registrations. When you follow a ticket or RSVP link, the
          organiser or platform handles your information under its own privacy notice.
        </p>
      </header>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">What stays on your device</h2>
        <p>
          Your theme, panel preferences, alert setting and the IDs of events you’ve seen can be
          saved in your browser. Clear this site’s data to remove them. You can turn off alerts in
          the app or revoke notification permission in your browser settings.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Where event information comes from</h2>
        <p>
          We collect public listings from Luma, Meetup, Eventbrite and venue sites. We use Firecrawl
          and Alexandria to find and enrich listings. Our server checks GitHub for public software
          releases using project names. OpenAI or models accessed through Lovable may process
          listing text to classify and summarise it. These providers may process data outside
          Singapore.
        </p>
        <p>
          We keep past listings, including public organiser names and aggregate attendance figures,
          for event history and analytics. We filter common email, Singapore phone and identity
          number formats. Automated filters can miss details. Use the contact below to request a
          review.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Services your browser contacts</h2>
        <p>
          Lovable and Supabase deliver the site and its data. Our hosting service may record page
          visits, IP addresses, device details and diagnostics to measure use and keep the service
          running. Fonts, event images and map tiles may load from Google Fonts, image providers and
          OpenStreetMap. These services receive your IP address and request details. Their own
          policies govern how long they keep service logs.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Administrator access</h2>
        <p>
          Google, Lovable and Supabase process account information for administrator sign-in. We
          keep the authorised account ID in private storage until access is changed. Authentication
          records may remain with the providers after sign-out. The app keeps access in memory on
          the admin page. Sign out before leaving a shared device.
        </p>
      </section>
      <section className="space-y-2 border-t pt-6">
        <h2 className="text-xl font-semibold">Access, correction and removal</h2>
        <p>
          For privacy questions or a request under Singapore’s Personal Data Protection Act, contact
          the{" "}
          <a
            href="https://github.com/tjh87"
            rel="noreferrer"
            className="underline underline-offset-4"
          >
            Event Hub SG maintainer
          </a>
          . Ask for a private channel before sharing personal details. Never post personal
          information in a public issue. For changes to the original listing, also contact its
          organiser.
        </p>
      </section>
    </main>
  );
}
