import { getApiUser } from "@/lib/dal";
import { revalidatePath } from "next/cache";
import { changeCredentialForUser } from "@/app/actions/credentials";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return Response.json({ error: "Session expired. Sign in again." }, { status: 401 });
  if (user.accountType !== "WORKER" || request.headers.get("x-credential-form") !== "1" ||
      (request.headers.has("sec-fetch-site") && request.headers.get("sec-fetch-site") !== "same-origin")) {
    return Response.json({ error: "Use your staff portal to update credentials." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length")) > 11 * 1024 * 1024)
    return Response.json({ error: "Choose a document up to 10 MB." }, { status: 413 });
  try {
    const error = await changeCredentialForUser(user, await request.formData());
    if (error) return Response.json({ error }, { status: 400 });
    for (const path of ["/worker/credentials", "/admin/staff", "/admin", "/admin/credentials"]) revalidatePath(path);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn’t save this change. Check your connection and retry." }, { status: 500 });
  }
}
