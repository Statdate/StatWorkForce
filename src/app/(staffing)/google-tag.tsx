"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

export function GoogleTag() {
  // The contact inbox lists private inquiries, so it is not tracked.
  if (usePathname().startsWith("/contact/inbox")) return null;
  return (
    <>
      <Script src="https://www.googletagmanager.com/gtm.js?id=GTM-TDTLJLHC" strategy="afterInteractive" />
      <Script id="google-tag" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`}
      </Script>
    </>
  );
}
