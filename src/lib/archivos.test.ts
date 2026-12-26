import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { archivos, autorizarRuta, firmarSubida } from "./archivos";

const org = "00000000-0000-4000-8000-000000000001";
const otra = "00000000-0000-4000-8000-000000000002";
function cliente() {
  const rpc = vi.fn(async (_: string, filtro: { p_org: string }) => ({data: filtro.p_org === org, error: null}));
  return { rpc } as unknown as SupabaseClient;
}
describe("Acceso privado a archivos", () => {
  it("consulta una vez por organización y cliente", async () => {
    const sb = cliente();
    await autorizarRuta(sb, "documentos", org + "/uno");
    await autorizarRuta(sb, "ordenes-oc", org + "/dos");
    expect(sb.rpc).toHaveBeenCalledTimes(1);
    await expect(autorizarRuta(sb,"documentos",otra + "/uno",otra)).rejects.toThrow();
  });
  it("rechaza rutas ambiguas, depósitos internos y referencias cruzadas", async () => {
    const sb = cliente();
    for (const ruta of ["../archivo","a//b","%2e%2e/b","a\\b","./b"])
      await expect(autorizarRuta(sb,"documentos",org + "/" + ruta)).rejects.toThrow();
    await expect(autorizarRuta(sb,"expedientes",org + "/uno")).rejects.toThrow();
    await expect(autorizarRuta(sb,"documentos",org + "/uno",otra)).rejects.toThrow();
  });
  it("impide sobrescribir firmas mediante el formulario de carga", async () => {
    await expect(firmarSubida(cliente(),org + "/empresa/" + org + "-firma.png", 90, "image/png")).rejects.toThrow("Archivo no válido");
    await expect(firmarSubida(cliente(),org + "/importaciones/" + org + "-precios.xlsx", 31*1024**2, "text/plain")).rejects.toThrow("Archivo no válido");
  });
});

it.skipIf(!process.env.PRUEBA_S3)("comprueba carga directa, lectura, permisos y retirada en S3", async () => {
  const sb = cliente();
  const ruta = org + "/importaciones/" + crypto.randomUUID() + "-prueba.txt";
  const api = archivos(sb, "documentos");
  const url = await firmarSubida(sb,ruta,3,"text/plain");
  const subir = () => fetch(url,{ method:"PUT",body:"123",headers:{"Content-Type":"text/plain","If-None-Match":"*"} });
  expect((await subir()).status).toBe(200);
  try {
    expect((await subir()).status).toBe(412);
    expect(await (await api.download(ruta)).data?.text()).toBe("123");
    const enlace = (await api.createSignedUrl(ruta,60)).data!.signedUrl;
    expect(await (await fetch(enlace)).text()).toBe("123");
    expect((await api.list(org+"/importaciones",{limit:10})).data?.some(x=>ruta.endsWith(x.name))).toBeTruthy();
  } finally {
    expect((await api.remove([ruta])).error).toBeNull();
  }
},30000);
