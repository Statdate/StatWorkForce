import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import bridge from "./coast/bixby-a1Z70U_3qaI.jpg";
import bridge1200 from "./coast/bixby-1200.webp";
import bridge2000 from "./coast/bixby-2000.webp";
import bridge2880 from "./coast/bixby-2880.webp";
import malibu from "./coast/malibu-GCLKIp9NbLc.jpg";
import malibu900 from "./coast/malibu-900.webp";
import malibu1500 from "./coast/malibu-1500.webp";
import malibu2048 from "./coast/malibu-2048.webp";
import { prisma } from "@/lib/prisma";
import styles from "./staffing.module.css";

export const metadata: Metadata = { title: "Stat Workforce | Travel Nursing & Per Diem", description: "Nurse-led healthcare staffing in Southern California. Explore travel contracts and local per diem shifts." };
export const dynamic = "force-dynamic";

const specialties = ["PACU","PreOp","Perioperative","OR","ICU","Telemetry","Med-Surg","ED","Other"];
const steps = [["01","Create your profile","Tell us about your experience and what you want from your next assignment."],["02","Connect with us","Our team reviews your profile and discusses your preferences."],["03","Get ready to work","Complete the applicable credentialing and placement requirements."]];

const photos = {
  bridge: { original: bridge, variants: [bridge1200, bridge2000, bridge2880] },
  malibu: { original: malibu, variants: [malibu900, malibu1500, malibu2048] },
};

function CoastPhoto({ scene, hero = false }: { scene: keyof typeof photos; hero?: boolean }) {
  const { original, variants } = photos[scene];
  // Match the wider bridge frame defined in the homepage stylesheet.
  const sizes = hero
    ? "(max-width: 860px) 142vw, (max-width: 1304px) 82vw, 990px"
    : scene === "bridge"
      ? "(max-width: 560px) 142vw, (max-width: 1304px) 71vw, 864px"
      : "(max-width: 560px) 100vw, (max-width: 1304px) 50vw, 608px";
  return (
    <picture className={scene === "bridge" ? styles.bridgeFrame : undefined}>
      <source type="image/webp" sizes={sizes}
        srcSet={variants.map(image => image.src + " " + image.width + "w").join(", ")} />
      <Image src={original} fill unoptimized loading={hero ? "eager" : "lazy"}
        fetchPriority={hero ? "high" : "auto"}
        alt={hero ? "Bixby Creek Bridge above the Pacific coast in Big Sur, California" : ""} />
    </picture>
  );
}

type Search = { specialty?: string; location?: string; kind?: string; search?: string };
export default async function Home({searchParams}: {searchParams: Promise<Search>}) {
  const q=await searchParams;
  const specialty=typeof q.specialty==="string" && specialties.includes(q.specialty)?q.specialty:"";
  const location=typeof q.location==="string"?q.location.trim().slice(0,80):"";
  const kind=q.kind==="travel"||q.kind==="per-diem"?q.kind:"";
  const searching=q.search==="1";
  const jobs=searching?await prisma.agencyRequest.findMany({
    where:{closedAt:null,startsAt:{gt:new Date()},client:{isDemo:false,archivedAt:null,status:{in:["APPROVED","ACTIVE_CLIENT"]},...(location?{city:{contains:location,mode:"insensitive" as const}}:{})},...(specialty?{specialty}:{}),...(kind==="travel"?{weeks:{gt:0}}:kind==="per-diem"?{weeks:null}:{})},
    select:{id:true,specialty:true,nurseType:true,startsAt:true,weeks:true,weeklyHours:true,quantity:true,client:{select:{city:true,state:true}},_count:{select:{responses:{where:{matchedAt:{not:null}}}}}},
    orderBy:{startsAt:"asc"},take:100,
  }).then(rows=>rows.filter(row=>row.quantity>row._count.responses).slice(0,20)):[];

  return <>
    <section className={styles.careerHero} aria-labelledby="home-title">
      <div className={styles.shell+" "+styles.careerHeroInner}>
        <div className={styles.careerCopy}>
          <p className={styles.eyebrow}>Travel nursing &amp; per diem</p>
          <h1 id="home-title">Your nursing career.<br/><em>Local to anywhere.</em></h1>
          <p className={styles.lede}>Your experience. Your schedule. Your next opportunity. Explore a nurse-led approach to healthcare staffing.</p>
          <div className={styles.actions}><Link className={styles.primary} href="/nurses#signup">Apply now →</Link><Link className={styles.secondary} href="/login/staff">Sign in</Link></div>
        </div>
        <div className={styles.careerPhoto}>
          <CoastPhoto scene="bridge" hero />
        </div>
      </div>
    </section>
    <section id="opportunities" className={styles.shell+" "+styles.careerSearch} aria-label="Find nursing opportunities">
      <h2>Find your next opportunity</h2>
      <form action="/#opportunities" method="get">
        <input type="hidden" name="search" value="1"/>
        <label>Specialty<select name="specialty" defaultValue={specialty}><option value="">All specialties</option>{specialties.map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Location<input name="location" placeholder="City" maxLength={80} defaultValue={location}/></label>
        <label>Assignment type<select name="kind" defaultValue={kind}><option value="">All opportunities</option><option value="travel">Travel nursing</option><option value="per-diem">Per diem</option></select></label>
        <button className={styles.primary} type="submit">Search jobs →</button>
      </form>
      {searching?<div className={styles.careerResults} aria-live="polite"><h3>{jobs.length?jobs.length+" matching opportunities":"No matching opportunities right now."}</h3>{jobs.length?jobs.map(j=><article key={j.id}><div><b>{j.specialty} {j.nurseType}</b><p>{[j.client.city,j.client.state].filter(Boolean).join(", ")} · {j.weeks?j.weeks+" weeks / "+j.weeklyHours+" hours weekly":"Per diem"}</p><small>Starts {j.startsAt.toLocaleDateString("en-US",{timeZone:"America/Los_Angeles"})}</small></div><Link className={styles.secondary} href={"/login/staff?job="+encodeURIComponent(j.id)}>Sign in to view</Link></article>):<p>Try another search or <Link href="/nurses#signup" className="underline">join our network</Link> to hear about future openings.</p>}</div>:<small>Preparing to launch in Southern California. Opportunities are subject to availability and eligibility.</small>}
    </section>
    <section id="work-your-way" className={styles.shell+" "+styles.careerPaths}>
      <h2>Work your way.</h2><p className={styles.centerIntro}>Find a career path that fits your goals.</p>
      <div className={styles.careerPathGrid}>
        <article className={styles.careerPath}><div className={styles.pathImage}>{/* Photo by Andrew A on Unsplash: https://unsplash.com/photos/coastal-road-overlooking-a-vast-blue-ocean-and-green-cliffs-x4_41y-OasQ */}<Image src="https://images.unsplash.com/photo-1779254129527-1b2bcead5f5f?auto=format&fit=crop&fm=jpg&ixid=NHwxMjA3fDA%3D&ixlib=rb-4.1.0&q=60&w=3000" alt="Scenic Pacific Coast Highway overlooking the ocean and green cliffs" fill unoptimized sizes="(max-width: 560px) 100vw, 608px" referrerPolicy="no-referrer" /></div><div className={styles.pathContent}><h3>Travel nursing</h3><p>Explore contract-based opportunities and choose where your next chapter takes you.</p><Link href="/?search=1&kind=travel#opportunities">Explore travel nursing →</Link></div></article>
        <article className={styles.careerPath}><div className={styles.pathImage}><CoastPhoto scene="malibu" /></div><div className={styles.pathContent}><h3>Per diem nursing</h3><p>Express interest in local shifts that fit your experience and schedule.</p><Link href="/?search=1&kind=per-diem#opportunities">Explore per diem →</Link></div></article>
      </div>
    </section>
    <section className={styles.careerSteps}><div className={styles.shell}><h2>Getting started is simple.</h2><div className={styles.stepsGrid}>{steps.map(([n,t,b])=><article key={n}><span>{n}</span><h3>{t}</h3><p>{b}</p></article>)}</div><Link className={styles.primary} href="/nurses#signup">Join Stat Workforce</Link></div></section>
    <section className={styles.founderBand}><div className={styles.shell+" "+styles.founderGrid}><div><p className={styles.eyebrow}>Nurse-led healthcare staffing</p><h2>Built by a nurse.<br/>Designed for nurses.</h2></div><div><p>Founded by Anthony Brown, RN, CCRN. Our goal is transparent pay, clinical standards and direct communication. Our initial focus is PACU and PreOp.</p><Link className={styles.secondary} href="/about">About us</Link></div></div></section>
    <section className={styles.shell+" "+styles.careerHospital}><div><p className={styles.eyebrow}>For healthcare facilities</p><h2>Looking for healthcare staff?</h2><p>Discuss coverage needs and vendor onboarding with Stat Workforce.</p></div><Link className={styles.primary} href="/hospitals#inquiry">Request staffing →</Link></section>
  </>;
}
