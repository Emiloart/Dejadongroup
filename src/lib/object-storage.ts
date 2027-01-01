import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { hasDatabase, readOnlyDeployment, sql, transaction } from "@/lib/database";
import { dataDirectory } from "@/lib/site-storage";

function target(key: string, restricted: boolean) {
  if (readOnlyDeployment() || !/^(uploads|managed-assets|avatars)\/[a-zA-Z0-9.-]+$/.test(key) || key.includes(".."))
    throw new Error("Unavailable object.");
  const bridge = process.env.R2_SERVICE_URL;
  if (bridge) {
    const secret = process.env.R2_SERVICE_TOKEN;
    const url = new URL(bridge);
    if (!hasDatabase() || !secret || secret.length < 48 || url.protocol !== "https:" ||
        url.username || url.password || url.search || url.hash || url.pathname !== "/__objects/" ||
        url.origin !== process.env.APP_BASE_URL || process.env.OBJECT_ENDPOINT)
      throw new Error("Invalid R2 service configuration.");
    return { bridge: new URL((restricted ? "private/" : "media/") + key, url), secret };
  }
  const endpoint = process.env.OBJECT_ENDPOINT;
  if (!endpoint) {
    if (process.env.VERCEL || (hasDatabase() && !["development", "test"].includes(process.env.DEJADON_ENV || "")))
      throw new Error("Configure object storage.");
    return null;
  }
  const {
    OBJECT_PRIVATE_BUCKET: privateBucket,
    OBJECT_MEDIA_BUCKET: mediaBucket,
    OBJECT_ACCESS_KEY: accessKeyId,
    OBJECT_SECRET_KEY: secretAccessKey,
  } = process.env;
  if (
    !hasDatabase() ||
    !privateBucket ||
    !mediaBucket ||
    privateBucket === mediaBucket ||
    !accessKeyId ||
    !secretAccessKey ||
    new URL(endpoint).protocol !== "https:"
  )
    throw new Error("Incomplete object configuration.");
  const client = new S3Client({
    endpoint,
    region: process.env.OBJECT_REGION?.trim() || "eu-frankfurt-1",
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  return { client, object: { Bucket: restricted ? privateBucket : mediaBucket, Key: key } };
}
export async function putObject(key: string, bytes: Buffer, mime: string, restricted: boolean) {
  const remote = target(key, restricted);
  const checksum = createHash("sha256").update(bytes).digest("hex");
  if (remote?.bridge) {
    const result = await fetch(remote.bridge, {
      method: "PUT", headers: { Authorization: "Bearer " + remote.secret, "Content-Type": mime },
      body: new Uint8Array(bytes), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(45000),
    });
    if (result.status !== 201) throw new Error("Storage did not confirm the upload.");
  } else if (remote) await remote.client.send(new PutObjectCommand({ ...remote.object, Body: bytes, ContentType: mime }));
  else {
    const destination = path.join(dataDirectory(), key);
    await mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
    await writeFile(destination, bytes, { mode: 0o600, flag: "wx" });
  }
  if (hasDatabase())
    await transaction(async () => {
      await sql().query("INSERT INTO objects(key,private,bytes,mime,checksum) VALUES($1,$2,$3,$4,$5)", [
        key,
        restricted,
        bytes.length,
        mime,
        checksum,
      ]);
    });
}
export async function getObject(key: string, restricted: boolean) {
  const remote = target(key, restricted);
  const record = hasDatabase()
    ? await transaction(
        async () =>
          (await sql().query("SELECT bytes,checksum FROM objects WHERE key=$1 AND private=$2", [key, restricted]))
            .rows[0],
        true,
      )
    : null;
  if (hasDatabase() && !record) throw Object.assign(new Error("Unavailable object."), { code: "ENOENT" });
  let bytes: Buffer;
  if (remote?.bridge) {
    const result = await fetch(remote.bridge, {
      headers: { Authorization: "Bearer " + remote.secret },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(45000),
    });
    if (!result.ok) throw new Error("Storage could not return the object.");
    bytes = Buffer.from(await result.arrayBuffer());
  } else {
    bytes = remote
      ? Buffer.from(await (await remote.client.send(new GetObjectCommand(remote.object))).Body!.transformToByteArray())
      : await readFile(path.join(dataDirectory(), key));
  }
  if (
    record &&
    (Number(record.bytes) !== bytes.length || createHash("sha256").update(bytes).digest("hex") !== record.checksum)
  )
    throw new Error("Invalid object.");
  return bytes;
}
