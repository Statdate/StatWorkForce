import { staffId } from "@/lib/agency-scope";
import { getApiUser } from "@/lib/dal";
import { getCredentialFileForViewer, saveCredentialFileForUser } from "@/lib/data/worker";
import { corsJson, corsOptionsResponse, CORS_HEADERS } from "@/lib/cors";

/** Serves the uploaded credential document. getApiUser() accepts either the
 * web session cookie or a mobile Bearer token, so the same URL backs the
 * web "View document" link and an authenticated mobile fetch. Access: the
 * owner, admins (same hospital), and managers of the worker's unit(s) —
 * managers/admins need to open documents from their credential views. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ credentialId: string }> }
) {
  const user = await getApiUser();
  if (!user) {
    return corsJson({ error: "Not authenticated" }, { status: 401 });
  }

  const { credentialId } = await params;
  const file = await getCredentialFileForViewer(user, credentialId);
  if (!file) {
    return corsJson({ error: "No document on file" }, { status: 404 });
  }

  return new Response(new Uint8Array(file.data), {
    headers: {
      ...CORS_HEADERS,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Type": file.mimeType,
      // inline so PDFs/images open in the browser tab; the filename still
      // applies if the user chooses to save.
      "Content-Disposition": `inline; filename="${file.fileName.replace(/[^a-zA-Z0-9._ -]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(file.fileName).replaceAll("'","%27")}`,
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "sandbox; default-src 'none'; frame-ancestors 'none'",
    },
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ credentialId: string }> }
) {
  const user = await getApiUser();
  if (!user) {
    return corsJson({ error: "Not authenticated" }, { status: 401 });
  }

  const { credentialId } = await params;

  if(user.hospitalId===staffId)return corsJson({error:"Use the employee credential uploader."},{status:403});
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return corsJson({ error: "Expected multipart/form-data with a `file` field" }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return corsJson({ error: "Expected multipart/form-data with a `file` field" }, { status: 400 });
  }

  try {
    await saveCredentialFileForUser(user.id, credentialId, {
      name: file.name,
      mimeType: file.type,
      data: new Uint8Array(await file.arrayBuffer()),
    });
  } catch (error) {
    return corsJson(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 400 }
    );
  }

  return corsJson({ ok: true });
}

export async function OPTIONS() {
  return corsOptionsResponse();
}
