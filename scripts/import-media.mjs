// Rehearse on restored copies first. A conflict aborts instead of replacing an object.
import { readdir, readFile, lstat } from "node:fs/promises";
import { join } from "node:path";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import sharp from "sharp";
import { Client } from "pg";
const dir = process.argv[2],
  Bucket = process.env.STORAGE_BUCKET;
if (
  !dir ||
  !Bucket ||
  !/^postgres(?:ql)?:\/\//.test(process.env.DATABASE_URL || "")
)
  throw Error(
    "Provide a legacy public uploads folder and configure the destination privately.",
  );
const db = new Client({ connectionString: process.env.DATABASE_URL }),
  s3 = new S3Client({ forcePathStyle: true, disableHostPrefix: true });
await db.connect();
try {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name === ".gitkeep") continue;
    if (!e.isFile() || !/^[-\w]+\.(png|jpe?g|gif|webp)$/i.test(e.name))
      throw Error("Unexpected entry: review the source directory.");
    const path = join(dir, e.name);
    if ((await lstat(path)).size > 2097152)
      throw Error("Oversized legacy file.");
    const bytes = await readFile(path);
    const ext = e.name.split(".").pop().toLowerCase().replace("jpg", "jpeg");
    const decoded = sharp(bytes, {
      limitInputPixels: 24000000,
      failOn: "error",
    });
    if ((await decoded.metadata()).format !== ext)
      throw Error("Image type mismatch.");
    await decoded.stats();
    const Key = "images/" + e.name,
      mime = "image/" + ext;
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket,
          Key,
          ContentType: mime,
          Body: bytes,
          IfNoneMatch: "*",
        }),
      );
    } catch (e) {
      if (e.$metadata?.httpStatusCode !== 412) throw e;
    }
    const restored = await s3.send(new GetObjectCommand({ Bucket, Key }));
    if (!bytes.equals(Buffer.from(await restored.Body.transformToByteArray())))
      throw Error("Destination differs from source; import stopped.");
    const r = await db.query(
      "INSERT INTO media_assets(key,mime,bytes,created_at) VALUES($1,$2,$3,$4) ON CONFLICT(key) DO NOTHING RETURNING key",
      [Key, mime, bytes.length, Date.now()],
    );
    if (!r.rowCount) {
      const meta = (
        await db.query("SELECT lifecycle,mime,bytes FROM media_assets WHERE key=$1", [
          Key,
        ])
      ).rows[0];
      if (meta.lifecycle !== "active" || meta.mime !== mime || Number(meta.bytes) !== bytes.length)
        throw Error("Existing metadata differs.");
    }
    console.log("Verified public asset:", e.name);
  }
} finally {
  await db.end();
  s3.destroy();
}
