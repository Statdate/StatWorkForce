import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy Policy | Stat Workforce" };

const sections = [
  ["Scope", "This notice covers the public Stat Workforce staffing website, staffing inquiries and account registration."],
  ["Information we collect", "When you use the contact form, email, or call us, we may receive your name, email address, phone number, employer or organization, professional specialty, location preferences and any other information you choose to provide. When you sign up, we store your work preferences and a password hash. We use these records to review applications, send invitations and manage access. Hosting and email providers may process technical information such as IP address, browser type, request times and service logs."],
  ["How we use information", "We use information to respond to inquiries, assess potential staffing needs and professional interests, communicate about future opportunities, maintain website security and comply with applicable legal obligations."],
  ["Sharing information", "Information may be processed by service providers supporting website hosting, email, communications and business administration. We may disclose information when legally required or necessary to protect rights or security. We do not sell staffing inquiry information or use it for cross-context behavioral advertising."],
  ["Cookies and online tracking", "The public staffing pages do not intentionally install advertising trackers. Our hosting infrastructure may collect technical logs. The separate workforce system uses session cookies for authentication. The public pages do not implement a separate response to browser Do Not Track signals. Third-party services and external websites may have their own privacy practices."],
  ["Retention and security", "We retain inquiry information as reasonably necessary to respond, maintain business records and meet legal obligations. We aim to limit access to authorized personnel. No internet transmission or storage method is completely secure. Please do not send medical records, patient information, Social Security numbers or identity documents through the contact form or ordinary email."],
  ["Your choices and California privacy", "You may contact us to request access to, correction or deletion of your inquiry information, or to stop receiving nonessential communications. We will evaluate requests under applicable law and may need to verify your identity. Additional statutory rights may apply depending on the circumstances."],
  ["Children", "Our staffing website is intended for adults and professional organizations, not children under 13. Please contact us if you believe a child has supplied personal information."],
  ["Changes to this notice", "We will post revisions on this page with an updated effective date and provide additional notice of material changes where required by law."],
];

export default function Privacy() {
  return <main className="min-h-screen bg-white text-slate-900 font-sans"><header className="bg-[#102940] text-white"><div className="mx-auto max-w-4xl px-6 py-12"><Link href="/" className="text-teal-300 underline">Stat Workforce home</Link><h1 className="mt-6 text-4xl font-bold">Privacy Policy</h1><p className="mt-3 text-slate-300">Effective December 11, 2026</p></div></header><article className="mx-auto max-w-4xl space-y-8 px-6 py-12">{sections.map(([heading,body]) => <section key={heading}><h2 className="mb-3 text-xl font-bold">{heading}</h2><p className="leading-relaxed text-slate-700">{body}</p></section>)}<section><h2 className="mb-3 text-xl font-bold">Contact us</h2><p>Stat Workforce</p><p><a className="text-teal-800 underline" href="mailto:security@statworkforce.com">security@statworkforce.com</a></p><p><a className="text-teal-800 underline" href="tel:+16612353941">(661) 235-3941</a></p></section></article></main>;
}
