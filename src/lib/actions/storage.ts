"use server";

import { archivos as almacenPrivado, firmarSubida, usaS3 } from "@/lib/archivos";
import { createClient } from "@/lib/supabase/server";
import { isDemo } from "@/lib/demo";

// URL firmada temporal (10 min) para ver/descargar un archivo privado.
// La RLS de storage ya restringe por organización (carpeta = org_id).
export async function urlFirmada(
  bucket: "documentos" | "ordenes-oc",
  path: string,
): Promise<string | null> {
  if (isDemo()) return null;
  const supabase = await createClient();
  const { data } = await almacenPrivado(supabase, bucket)
    .createSignedUrl(path, 60 * 10);
  return data?.signedUrl ?? null;
}

export async function prepararSubida(ruta: string, bytes: number, tipo: string) {
  if (isDemo()) throw new Error("La demostración no guarda archivos.");
  if (!usaS3()) return null;
  return firmarSubida(await createClient(), ruta, bytes, tipo);
}
