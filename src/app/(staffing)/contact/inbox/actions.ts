"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkAccessKey, inboxCookie, inboxProof } from "./access";

const inboxPath = "/contact/inbox";

export async function openInbox(form: FormData) {
  if (!checkAccessKey(String(form.get("key") ?? "").trim())) redirect(inboxPath + "?invalid=1");
  (await cookies()).set(inboxCookie, inboxProof(), {
    path: inboxPath,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    maxAge: 60 * 60 * 8,
  });
  redirect(inboxPath);
}

export async function lockInbox() {
  (await cookies()).set(inboxCookie, "", { path: inboxPath, maxAge: 0 });
  redirect(inboxPath);
}
