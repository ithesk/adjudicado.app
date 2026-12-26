import type { SupabaseClient } from "@supabase/supabase-js";
import {
  S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { esClienteInterno } from "./supabase/admin";

let cliente: S3Client | undefined;
export function usaS3() {
  return !!process.env.ADJ_S3_BUCKET && process.env.NEXT_PUBLIC_DEMO !== "1";
}
function s3() {
  const accessKeyId = process.env.ADJ_S3_ID;
  const secretAccessKey = process.env.ADJ_S3_SECRET;
  if (!usaS3() || !accessKeyId || !secretAccessKey || typeof window !== "undefined")
    throw new Error("Almacenamiento privado sin configurar.");
  return cliente ??= new S3Client({
    region: "us-east-1", credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
}

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const permisos = new WeakMap<SupabaseClient, Map<string, Promise<boolean>>>();
// El cliente se crea por petición. La comprobación equivale a la política de storage.objects.
export async function autorizarRuta(sb: SupabaseClient, grupo: string, ruta: string, org?: string) {
  const partes = ruta.split("/");
  const id = partes[0];
  if (partes.length < 2 || partes.some(p => !p || p === "." || p === ".." || /[\\%\r\n\0]/.test(p)))
    throw new Error("Ruta no válida.");
  const interno = esClienteInterno(sb);
  if (grupo === "expedientes" && interno && partes.length === 2 && /^[a-f0-9]{40}\.(bin|json)$/.test(partes[1])) return;
  if (!["documentos","ordenes-oc"].includes(grupo) || !uuid.test(id) || (org && org !== id))
    throw new Error("Carpeta no autorizada.");
  if (interno && org === id) return;
  let mapa = permisos.get(sb);
  if (!mapa) permisos.set(sb, mapa = new Map());
  if (!mapa.has(id)) mapa.set(id, Promise.resolve(sb.rpc("es_miembro", { p_org: id })).then(r => !r.error && r.data === true));
  if (!(await mapa.get(id))) throw new Error("Sin acceso a la organización.");
}

function objeto(grupo: string, ruta: string) {
  return { Bucket: process.env.ADJ_S3_BUCKET!, Key: grupo + "/" + ruta };
}
async function resultado<T>(operacion: () => Promise<T>) {
  try { return { data: await operacion(), error: null }; }
  catch (e) {
    console.error("Error de almacenamiento privado", e instanceof Error ? e.name : "desconocido");
    return { data: null, error: { message: "No se pudo completar la operación de archivo." } };
  }
}

export function archivos(sb: SupabaseClient, grupo: string, org?: string) {
  if (!usaS3()) return sb.storage.from(grupo);
  const validar = (ruta: string) => autorizarRuta(sb, grupo, ruta, org);
  async function firmar(ruta: string, segundos: number) {
    await validar(ruta);
    const signedUrl = await getSignedUrl(s3(), new GetObjectCommand(objeto(grupo, ruta)), { expiresIn: segundos });
    return { signedUrl };
  }
  return {
    createSignedUrl: (ruta: string, segundos: number) => resultado(() => firmar(ruta, segundos)),
    createSignedUrls: (rutas: string[], segundos: number) =>
      resultado(() => Promise.all(rutas.map(r => firmar(r, segundos)))),
    download: (ruta: string) => resultado(async () => {
      await validar(ruta);
      const r = await s3().send(new GetObjectCommand(objeto(grupo, ruta)));
      return new Blob([new Uint8Array(await r.Body!.transformToByteArray())], { type: r.ContentType });
    }),
    upload: (ruta: string, cuerpo: Uint8Array | string, opciones: { contentType?: string; upsert?: boolean }) =>
      resultado(async () => {
        await validar(ruta);
        await s3().send(new PutObjectCommand({ ...objeto(grupo, ruta), Body: cuerpo,
          ContentType: opciones.contentType, IfNoneMatch: opciones.upsert ? undefined : "*" }));
        return { path: ruta };
      }),
    remove: (rutas: string[]) => resultado(async () => {
      await Promise.all(rutas.map(validar));
      await Promise.all(rutas.map(r => s3().send(new DeleteObjectCommand(objeto(grupo, r)))));
      return [];
    }),
    list: (ruta: string, opciones: { limit: number }) => resultado(async () => {
      await validar(ruta);
      const { Bucket, Key } = objeto(grupo, ruta);
      const r = await s3().send(new ListObjectsV2Command({ Bucket, Prefix: Key + "/", Delimiter: "/", MaxKeys: opciones.limit }));
      return (r.Contents ?? []).map(x => ({ name: x.Key!.slice(Key.length + 1), updated_at: x.LastModified?.toISOString() }));
    }),
  };
}

export async function firmarSubida(sb: SupabaseClient, ruta: string, bytes: number, tipo: string) {
  await autorizarRuta(sb, "documentos", ruta);
  const partes = ruta.split("/");
  const archivo = partes.pop()!;
  const lista = partes.length === 2 && partes[1] === "importaciones";
  const orden = partes.length === 2 && uuid.test(partes[1]);
  const lic = partes.length === 3 && partes[1] === "licitaciones" && uuid.test(partes[2]);
  if (!(lista || orden || lic) || !uuid.test(archivo.slice(0,36)) || !/^[-\w.]+$/.test(archivo) ||
      archivo[36] !== "-" || !Number.isSafeInteger(bytes) || bytes <= 0 || bytes > 30 * 1024 ** 2)
    throw new Error("Archivo no válido.");
  return getSignedUrl(s3(), new PutObjectCommand({
    ...objeto("documentos", ruta), ContentLength: bytes, ContentType: tipo, IfNoneMatch: "*",
  }), { expiresIn: 600, signableHeaders: new Set(["content-type","content-length","if-none-match"]) });
}
