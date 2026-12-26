"use client";

// La carga directa por XMLHttpRequest permite informar del progreso real.
import { prepararSubida } from "@/lib/actions/storage";
import { createClient } from "@/lib/supabase/client";

export async function subirConProgreso(
  bucket: string,
  ruta: string,
  archivo: File,
  onProgreso: (porcentaje: number) => void,
): Promise<{ error: string | null }> {
  const tipo = archivo.type || "application/octet-stream";
  if (bucket !== "documentos") return { error: "Destino no permitido." };
  const firmada = await prepararSubida(ruta, archivo.size, tipo);
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { error: "Tu sesión caducó. Recarga la página y vuelve a entrar." };

  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${bucket}/${ruta}`;

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open(firmada ? "PUT" : "POST", firmada || url, true);
    if (firmada) {
      xhr.setRequestHeader("If-None-Match", "*");
    } else {
      xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
      xhr.setRequestHeader("apikey", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    }
    xhr.setRequestHeader("Content-Type", tipo);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgreso((e.loaded / e.total) * 100);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgreso(100);
        resolve({ error: null });
        return;
      }
      // El cuerpo de error de Storage es JSON; si no lo fuera, se usa el
      // código, que al menos identifica el problema.
      let msg = `El almacenamiento rechazó el archivo (error ${xhr.status}).`;
      try {
        const j = JSON.parse(xhr.responseText);
        if (j?.message) msg = `No se pudo subir el archivo: ${j.message}`;
      } catch {}
      resolve({ error: msg });
    };
    xhr.onerror = () =>
      resolve({ error: "Se cortó la conexión mientras se subía el archivo." });
    xhr.ontimeout = () => resolve({ error: "La subida tardó demasiado." });
    xhr.send(archivo);
  });
}
