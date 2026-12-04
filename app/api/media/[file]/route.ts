import { get } from "@vercel/blob";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  if (!/^[a-z0-9]+-[0-9a-f]{16}\.(png|jpe?g|webp|gif)$/.test(file))
    return new Response(null, { status: 404 });
  const result = await get("images/" + file, { access: "private" });
  if (result?.statusCode !== 200) return new Response(null, { status: 404 });
  return new Response(result.stream, {
    headers: {
      "Content-Type": result.blob.contentType,
      "Cache-Control": "public,max-age=86400",
      "Content-Security-Policy": "sandbox",
    },
  });
}
