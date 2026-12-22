import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

// Pre-render both email headers. Mail clients can recolor CSS backgrounds
// independently of images, so keep the lettering and its backing together.
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ theme: "light" }, { theme: "dark" }];
}

export async function GET(_request: Request, { params }: { params: Promise<{ theme: string }> }) {
  const { theme } = await params;
  if (theme !== "light" && theme !== "dark") return new Response(null, { status: 404 });
  const source = await readFile(join(process.cwd(), "public", "stat-email-logo.png"));
  const dark = theme === "dark";
  const background = dark ? "#0c2238" : "#ffffff";
  const layers: sharp.OverlayOptions[] = [{ input: source, top: 16, left: 16 }];
  if (dark) {
    // Match the website's 55–83% band in the 480 x 225 logo.
    const lettering = await sharp(source)
      .extract({ left: 0, top: 124, width: 480, height: 63 })
      .linear([0, 0, 0, 1], [255, 255, 255, 0]).png().toBuffer();
    layers.push({ input: lettering, top: 140, left: 16 });
  }
  const header = await sharp({ create: { width: 512, height: 257, channels: 3, background } })
    .composite(layers).png().toBuffer();
  return new Response(new Uint8Array(header), { headers: { "Content-Type": "image/png" } });
}
