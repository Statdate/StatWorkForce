import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Stat Workforce | Nurse-Led Healthcare Staffing",
  description: "A nurse-led staffing company in development, focused on PACU and perioperative nursing in Southern California.",
};

const button = "inline-flex justify-center rounded-lg px-6 py-3.5 font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-4";
const shell = "mx-auto max-w-6xl px-6 lg:px-10";

export default function Home() {
  return (
    <main className="bg-white text-slate-900 font-sans">
      <header className="border-b border-slate-200">
        <div className={shell + " flex flex-wrap items-center justify-between gap-4 py-5"}>
          <Link href="/" className="flex items-center gap-3 font-bold tracking-tight text-xl"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#102940] text-white" aria-hidden="true">✚</span>STAT<span className="text-teal-700 -ml-2">WORKFORCE</span></Link>
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-5 text-sm font-medium">
            <a href="#nurses">For nurses</a><a href="#hospitals">For hospitals</a><a href="#about">About</a><a href="#contact">Contact</a><Link href="/login" className="rounded-lg border border-slate-300 px-4 py-2">Systems login</Link>
          </nav>
        </div>
      </header>
      <section className="relative overflow-hidden bg-[#102940] text-white">
        <div className={shell + " grid items-center gap-12 py-20 md:grid-cols-2 md:py-28"}>
          <div>
            <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-teal-300">Nurse-led • Southern California</p>
            <h1 className="text-5xl font-bold leading-[1.08] tracking-tight lg:text-7xl">Staffing done differently.</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-200">Built by a nurse, with a focus on transparent compensation, clinical standards and dependable healthcare staffing.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#nurses" className={button + " bg-teal-300 text-[#102940] hover:bg-teal-200"}>Join our nurse network</a>
              <a href="#hospitals" className={button + " border border-slate-400 hover:bg-white/10"}>Hospital inquiries</a>
            </div>
            <p className="mt-5 text-sm text-slate-300">Preparing to launch. Now welcoming preliminary inquiries.</p>
          </div>
          <div className="rounded-3xl border border-white/15 bg-white/5 p-8 md:p-10">
            <svg viewBox="0 0 320 105" className="mb-8 w-full text-teal-300" aria-hidden="true"><path d="M0 55 H70 L90 55 L112 25 L138 90 L166 10 L192 55 H320" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">Our initial specialty focus</p>
            <div className="mt-5 space-y-4 text-2xl font-semibold"><p>PACU</p><p className="border-t border-white/15 pt-4">Pre-operative nursing</p><p className="border-t border-white/15 pt-4">Perioperative nursing</p></div>
          </div>
        </div>
      </section>
      <section aria-label="Our principles" className="border-b border-slate-200 bg-slate-50">
        <div className={shell + " grid grid-cols-2 gap-6 py-8 md:grid-cols-4"}>
          {["Transparent pay","Clinical experience","Direct communication","Nurse-led approach"].map(t=><div key={t} className="flex items-center gap-2 font-semibold"><span className="text-teal-700" aria-hidden="true">✓</span>{t}</div>)}
        </div>
      </section>
      <section className={shell + " grid gap-6 py-20 md:grid-cols-2"}>
        <article id="nurses" className="scroll-mt-8 rounded-2xl border border-slate-200 p-8 lg:p-10">
          <p className="text-sm font-semibold uppercase tracking-widest text-teal-700">For nurses</p>
          <h2 className="mt-4 text-3xl font-bold tracking-tight">Your expertise deserves clarity.</h2>
          <p className="mt-4 leading-relaxed text-slate-600">Our goal is competitive compensation, clear pay-package breakdowns and responsive communication from a team that understands bedside nursing.</p>
          <p className="mt-4 text-sm text-slate-600">Assignments are not yet open. Register your interest in future opportunities by email.</p>
          <a className={button + " mt-6 bg-[#102940] text-white hover:bg-slate-700"} href="mailto:support@statworkforce.com?subject=Nurse%20network%20inquiry&body=Name%3A%0ASpecialty%3A%0APreferred%20location%3A%0A">Email your interest</a>
        </article>
        <article id="hospitals" className="scroll-mt-8 rounded-2xl bg-slate-100 p-8 lg:p-10">
          <p className="text-sm font-semibold uppercase tracking-widest text-teal-700">For hospitals</p>
          <h2 className="mt-4 text-3xl font-bold tracking-tight">Clinical understanding. Staffing with purpose.</h2>
          <p className="mt-4 leading-relaxed text-slate-600">We are developing a focused staffing service for PACU and perioperative departments, with careful screening and direct communication as core priorities.</p>
          <p className="mt-4 text-sm text-slate-600">Contact us to discuss future coverage needs or vendor onboarding requirements.</p>
          <a className={button + " mt-6 bg-[#102940] text-white hover:bg-slate-700"} href="mailto:support@statworkforce.com?subject=Hospital%20staffing%20inquiry&body=Name%3A%0AHospital%20or%20organization%3A%0ADepartment%3A%0A">Email a staffing inquiry</a>
        </article>
      </section>
      <section id="about" className="bg-[#eaf4f3]">
        <div className={shell + " py-16 md:py-20"}>
          <p className="text-sm font-semibold uppercase tracking-widest text-teal-800">Our story</p>
          <h2 className="mt-4 max-w-2xl text-4xl font-bold tracking-tight">Built by a nurse. Designed around better staffing.</h2>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-slate-700">Founded by Anthony Brown, RN, CCRN, a registered nurse since 2013 with approximately ten years of ICU experience and current PACU experience. Stat Workforce is being developed to put clinical understanding, transparency and dependable communication at the center of healthcare staffing.</p>
        </div>
      </section>
      <section id="contact" className={shell + " py-16"}>
        <h2 className="text-3xl font-bold tracking-tight">Start a conversation.</h2>
        <div className="mt-5 flex flex-wrap gap-6 text-teal-800 font-semibold"><a href="tel:+16612353941">(661) 235-3941</a><a href="mailto:support@statworkforce.com">support@statworkforce.com</a></div>
        <p className="mt-4 text-sm text-slate-600">Southern California. Please do not send medical records, identification documents, patient information or other sensitive records by email. Your email will be used to respond to your inquiry.</p>
      </section>
      <footer className="bg-[#102940] text-slate-300"><div className={shell + " flex flex-wrap items-center justify-between gap-4 py-8 text-sm"}><p>© {new Date().getFullYear()} Stat Workforce</p><Link href="/login" className="underline">Stat Workforce Systems login</Link><Link href="/privacy" className="underline">Privacy Policy</Link><p>Staffing services in development.</p></div></footer>
    </main>
  );
}
