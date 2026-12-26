# Bitácora de trabajo

Registro de cada tramo de trabajo sobre el proyecto. Sirve como respaldo del contexto:
si se pierde la sesión, la máquina o pasan semanas, aquí está en qué íbamos y por qué.

**Convención:** entrada nueva **al tope** (lo más reciente primero). Cada entrada dice qué
se hizo, qué quedó pendiente y las decisiones no obvias (las obvias ya están en el código).

---

## 26 de diciembre de 2026 · Archivos privados en Amazon S3

El servidor utiliza S3 al configurar ADJ_S3_BUCKET, ADJ_S3_ID y ADJ_S3_SECRET. Las tres variables son privadas. Los entornos sin depósito conservan Supabase. Las credenciales de la aplicación solo deben tener acceso a los archivos de trabajo. Los respaldos se ejecutan por separado con otra identidad.

- Se conservan las rutas originales bajo documentos, ordenes-oc y expedientes. El acceso de usuarios se valida con es_miembro antes de emitir enlaces o leer y cambiar archivos. Las operaciones internas se limitan a la empresa resuelta o a los expedientes.
- La carga directa usa una autorización de diez minutos con tamaño y tipo firmados. S3 exige que la clave no exista. Si cambia el dominio, revisar los orígenes permitidos en el depósito.
- Antes de cambiar de proveedor, comprobar los inventarios. Para volver a Supabase, sincronizar primero las altas, cambios y bajas de S3. No retirar originales ni bajar de plan hasta verificar la transferencia y la recuperación.
- Pruebas específicas con `pnpm exec vitest run src/lib/archivos.test.ts`. La prueba real requiere PRUEBA_S3=1 y acceso al depósito de pruebas.

---

## 2026-09-06 — MIPYME como requisito, y el enlace con Empresa que estaba congelado

Pablo pidió poder agregar a una licitación requisitos que son documentos de la
empresa, como la certificación MIPYME. Al revisarlo aparecieron dos cosas: que
MIPYME no existía en ningún catálogo, y que el mecanismo que iba a usar estaba
roto de una forma silenciosa.

**MIPYME, de alta en los dos catálogos.** `TIPOS_DOC_EMPRESA` gana el tipo
`mipyme` (Certificación MIPYME del MICM, con vencimiento) y `REQUISITOS_ESTANDAR`
el requisito `MIPYME` en Sobre A · Legal, `via: "empresa"`, subsanable y
desmarcado por defecto en el picker — no todos los pliegos la piden.

Se añadió `opcional` a `TipoDocEmpresa` y MIPYME lo lleva: no toda empresa está
clasificada como MIPYME, así que **no cuenta como «documento que falta»** en la
alerta agrupada. Una alerta que el usuario no puede apagar nunca es ruido
permanente. Su vencimiento sí se vigila igual que el resto una vez cargada.

**El defecto de fondo: `documento_empresa_id` se congelaba.** Solo se escribía
en `crearRequisitosLote`, el día que se agregaba el requisito, y nadie lo volvía
a mirar. Dos consecuencias:

- Subir el certificado DESPUÉS de cargar el checklist dejaba el requisito en
  «Falta en Empresa» para siempre. El único arreglo era borrarlo y re-agregarlo.
- Renovar un certificado es subir una fila NUEVA (deliberado: así se conserva el
  historial). El requisito seguía apuntando a la anterior, así que **el paquete
  salía con el documento vencido y el semáforo en verde**. Al duplicar un
  proceso el id viejo se copiaba tal cual y el problema viajaba con él.

**El vínculo real es el TIPO, no la fila.** Nuevo `cobertura-empresa.ts`: un
único resolvedor que, a partir de los documentos de la organización, dice qué
cubre cada requisito HOY. Lo usan los tres sitios que antes decidían por su
cuenta — el checklist al crear, el panel al pintar, y la generación del paquete.
`documento_empresa_id` se sigue escribiendo, pero ya solo como rastro.

Efectos visibles:

- El requisito se pone en verde **solo** cuando cargas el documento en
  Configuración → Empresa, sin tocar la licitación.
- Aparece un tercer estado, **«Vencido en Empresa»** en rojo, que antes se veía
  igual que «falta» mientras el paquete anexaba el caducado.
- Un documento vencido **no se anexa**, y el índice del ZIP lo dice con nombre y
  apellido en vez de un «sin archivo» genérico.
- La huella de caché del paquete usa la RUTA del documento vigente, no el id: al
  renovar un certificado, el ZIP se regenera en vez de reusarse con el viejo.
- Los dos gates (paquete y subsanación) miran el estado EFECTIVO, así que un
  requisito cubierto ya no bloquea por tener guardado un «pendiente» de cuando
  el documento todavía no existía.
- Desde la fila se abre el documento de empresa que irá al paquete: si no es el
  que uno cree, se ve ahí y no en la apertura.

`cobertura-empresa.test.ts` cubre lo delicado: renovación, vencido, requisito
que nace sin documento, y los `otro` (comparten código, no cubren nada).

**Pendiente, sin tocar:** las subidas que aún pasan por el servidor (documentos
de empresa, logo de entidad, adjuntos de bitácora y el PDF del OCR, que promete
15 MB y en producción se corta en 4,5); y las dos variables que faltan en Vercel
Production, `CREDENCIALES_SECRET` y `CRON_SECRET`.

---

## 2026-08-26 — «Le di a crear en Odoo y no encuentro la orden»

Pablo probó «Crear en Odoo» y no encontró nada. Diagnóstico completo, incluida
una conexión REAL de solo lectura a su Odoo con las credenciales guardadas.

**La integración funciona y la orden que creó SÍ está allá.** Autentica bien
contra `ventas.innovaciontecnologica.com.do` (uid 2, con permiso de creación en
`sale.order`, `res.partner` y `product.product`), y la orden de venta existe:
`CS089100083`, cliente «Instituto Dominicano de Meteorología», confirmada,
988,706.66, del 23 de julio. La creó la app: lleva `client_order_ref =
INDOMET-2026-00041`.

**Por qué no la encontraba — dos cosas que el sistema no contaba:**
1. **No crea una factura, crea una ORDEN DE VENTA.** Buscándola en Facturación
   no aparece: vive en Ventas → Órdenes de venta.
2. **El nombre en Odoo no es el número de OC.** Su Odoo tiene numeración propia
   (`CS0891000xx`); la OC va en «Referencia del cliente». Buscar por la OC en el
   buscador de Odoo puede no devolver nada según qué campos mire.

**Y su intento reciente no llegó a crear nada** — no hay registro posterior al
23 de julio ni en la base ni en Odoo. Descartadas las dos causas de datos:
ninguna de las 30 órdenes está sin ítems ni sin institución.

Lo que queda, y es el defecto real: **el error se pintaba en gris al pie del
panel** (`text-[12px] text-muted`), sin icono ni color, indistinguible de una
nota. Toda la app usa avisos rojos para esto; ese componente no. Un fallo se
leía como «no pasó nada». Segundo camino silencioso: el `confirm()` del
navegador — si se cancela, no ocurre nada y tampoco se dice nada.

Arreglos:
- Los tres errores del panel van al **aviso rojo** de la casa (`avisoError`),
  además de al texto.
- **Enlace directo** a la orden de venta y a la factura en Odoo
  (`/web#id=…&model=…&view_type=form`, la forma clásica que entiende Odoo 17;
  comprobado que responde). Antes solo se veía un nombre suelto que había que
  ir a buscar a mano.
- Debajo del enlace, dónde está en Odoo y **que la OC va en «Referencia del
  cliente»** — el dato que faltaba para poder buscarla.
- El botón dice «Crear orden de venta en Odoo», no un genérico «Crear en Odoo»;
  y el `confirm` explica que es la orden de venta, no una factura.

`urlOdoo()` va aparte de `obtenerConfigOdoo()` a propósito: esa URL sí viaja al
cliente, así que por ahí no puede escaparse ninguna credencial.

## 2026-08-25 — La bandeja también es tablero (y `fijarEstado` gana candado)

Tras el tablero de licitaciones, Pablo pidió analizar dónde más encajaría. El
análisis dio una regla: **una columna tiene que ser algo que TÚ decides, no
algo que decide el calendario.** Arrastrar debe significar «he decidido que
esto está aquí». Por eso quedan fuera los documentos de empresa y las alertas
(su estado lo calcula una fecha: no puedes arrastrar nada a «vigente») y los
requisitos (dos estados, y «listo» es consecuencia de adjuntar un archivo).

El candidato claro era la bandeja: ocho estados en fila, es la pantalla de
inicio, y cada estado es una decisión de una persona. El segundo candidato
—los ítems en coordinación, agrupados por su estado en todas las órdenes
vivas— es el que más trabajo ahorraría, pero tiene un obstáculo real: cada
tipo de ítem tiene un flujo distinto (servicio 3 estados, físico 4, licencia
6), así que no hay un juego de columnas único. Queda pendiente con esa nota.

**El arreglo que destapó el tablero:** `fijarEstado` no tenía el candado
optimista que sí tiene `avanzarEstado` (`.eq("estado", desde)`). En la ficha
no se notaba —acabas de ver el estado en pantalla—, pero en un tablero pueden
pasar minutos entre que se pinta y se suelta la tarjeta, y **el cron nocturno
de Odoo también mueve órdenes solo**. Sin candado, arrastrar pisaba ese cambio
en silencio. Ahora `fijarEstado(id, estado, desde?)` rechaza el guardado si la
orden ya no está donde el usuario la vio, y lo dice.

Otra trampa evitada: la bandeja trae un RESUMEN de cada ítem (sin componentes
ni reparto, y con `tipo` opcional), así que `itemEntregado()` no sirve ahí —
con el tipo ausente ni siquiera puede resolver su flujo y reventaría. El
conteo va por el flag `entregado`, igual que hace `TriageTable`.

**Se copió el tablero en vez de extraer un componente común, a propósito.**
Con dos tableros ya se ve qué es de verdad idéntico (la mecánica de arrastre y
el estado optimista, media pantalla) y qué es de cada dominio (columnas,
tarjeta y guardado). Extraer desde un solo ejemplo habría sido adivinar la
forma; cuando aparezca el tercero se extrae con la forma ya conocida.

## 2026-08-25 — La lista de licitaciones: se acabó el scroll horizontal, y ahora también es tablero

Pablo: «hay espacio pero está en una tabla, entonces para ver el estado u
otras opciones tengo que hacer scroll». Y después, con una captura de un
competidor: «quiero hacer algo así» — un Kanban.

**El scroll no lo causaba el ancho de la página, como pensé al principio.**
Eran dos problemas independientes, y el agente de UX corrigió mi diagnóstico:
a 1600px la tabla habría desbordado igual, porque el desbordamiento no
depende del espacio disponible sino del ancho MÍNIMO que la tabla exige.

La mecánica: `truncate` es `overflow:hidden` + `text-overflow:ellipsis` +
`white-space:nowrap`. En una tabla de layout automático, ese `nowrap` hace
que el ancho mínimo de la celda sea **el texto entero**, y `overflow:hidden`
no reduce ese mínimo — solo recorta al pintar. Los `w-[120px]` de los `th`
son sugerencias que el algoritmo ignora cuando el mínimo las supera. Y había
**tres** focos, no uno: el objeto del pliego (hay uno de 130 caracteres), el
código (que ni siquiera llevaba `truncate`) y la celda Cierre, cuyo mínimo es
la SUMA de sus hijos — punto + chip de días + chip «subsana» ≈ 170px contra
los 120 declarados. Justo las filas con subsanación abierta, las críticas.

Arreglo: `table-fixed` con **una sola columna sin ancho declarado** (Proceso),
que se queda con toda la holgura. Reparto determinista en cualquier navegador,
a diferencia de los porcentajes de `TriageTable`, que funcionan por casualidad
(al ocultar una columna su porcentaje desaparece y la spec deja el reparto del
sobrante a criterio del navegador). Fuera el `overflow-x-auto`: con `table-fixed`
desbordar es imposible, y sin él el menú «⋯» puede desplegarse fuera de la fila.

Lo demás del rediseño:
- **Modalidad deja de ser columna** y pasa a sigla (`CM`, `CP`, `LPN`) junto al
  código. Ocupaba 150px con «Licitación pública nacional» y encima desaparecía
  por debajo de `md`, justo donde más falta hacía. Ahora se ve siempre.
- **Por debajo de `lg`, tarjetas apiladas.** Cinco columnas no caben en 375px
  con ninguna técnica; el `overflow-x-auto` que había era el parche que causó
  la queja.
- **Menú «⋯» por fila**: abrir, mover de etapa y duplicar. NO lleva eliminar:
  hoy no existe ninguna UI de borrado en toda la app y el borrado arrastra en
  cascada ítems y requisitos — estrenar eso tras un clic en un desplegable
  sería regalar una forma fácil de perder trabajo. Y solo ofrece etapas de
  trabajo temprano: para «Listo» o «Sometido» hay que ver el gate de requisitos
  críticos, y eso solo se ve dentro del expediente.
- **Ancho `mesa` (1600px)**, un cuarto valor en `ANCHO_HOJA`. El comentario que
  decía «las tablas densas NO usan Hoja» era falso: la bandeja también usaba
  `ficha`. La regla de no estirar gobierna la PROSA, no el escaneo tabular —
  en una celda de una línea no hay retorno de carro. La bandeja va al mismo
  ancho (dos anchos distintos en las dos tablas principales se ve peor que uno
  estrecho en las dos) y su actividad reciente se capa a `max-w-3xl`, que eso
  sí es prosa.

**El tablero** (`TableroLicitaciones.tsx`) es la segunda vista de los mismos
datos: la tabla dice qué corre prisa, el tablero dice cómo va el embudo. Y
resuelve de paso la queja de hace unos días de que las etapas «parecían no
tener funcionalidad»: aquí **arrastrar una tarjeta ES avanzarla**, el cambio
se ve al instante y no hay que buscar nada. Sin librería de drag and drop —
HTML5 nativo, igual que el reordenado del cotizador.

Detalles del tablero: el camino feliz + Adjudicada y Perdida siempre se
pintan (una columna vacía informa, y hace falta como destino); Subsanación y
Descartado solo si tienen algo. Movimiento optimista con reversión si el
guardado falla. El buscador funciona en las dos vistas; los filtros por etapa
se ocultan en el tablero porque las columnas ya son las etapas. La vista se
recuerda. Aquí el scroll horizontal SÍ es correcto: es el idioma del tablero.

Sin prioridad ALTA/MEDIA/BAJA como en la captura del competidor: ese campo no
existe en el modelo e inventarlo sería pedirle a Pablo mantener un dato más a
mano. El reloj de días con su color ya sale solo de la fecha de cierre.

## 2026-08-20 — Duplicar una licitación: el pliego nuevo nace con todo hecho

Pablo: «una opción que permita duplicar una licitación, luego con otro código
de proceso, como un borrador con todos los datos». Los pliegos de una misma
entidad se repiten casi idénticos y volver a teclearlos era el trabajo más
tonto del módulo.

`duplicarProceso(id, nuevoCodigo)` copia la cabecera (entidad, modalidad,
objeto, moneda, criterio, plazos, tasa, margen, ITBIS, notas), los lotes, los
ítems **con su costeo completo** y el checklist de requisitos. Solo pide el
código nuevo: es lo único que de verdad cambia entre dos pliegos parecidos.

Qué NO se copia, y por qué (esto es el diseño, no un recorte):
- **Estado y cierre**: la copia nace en Captura y sin fecha. Es un proceso
  nuevo, no una foto del avance del otro.
- **Paquetes y subsanaciones**: pertenecen al expediente que se presentó.
- **Los archivos de los requisitos** (`storage_path`): un F.034 generado lleva
  impreso el código del proceso VIEJO. Heredarlo sería someter el papel
  equivocado, así que esos requisitos vuelven a pendiente. Los que cubre un
  documento de Configuración → Empresa (RPE, DGII, TSS…) sí siguen enlazados
  y listos: esos son de la empresa y valen para cualquier proceso.

Decisión de Pablo sobre el costeo: **se copia entero**. Rehacerlo es lo más
lento del módulo y la copia es el punto de partida. El diálogo lo avisa antes
de crear nada («revísala antes de someter»), que es donde toca decirlo.

**Un fallo cazado antes de producción:** `itbis_aplica` NO es una columna
generada — es normal, con `default true`, y la app la mantiene en sync con
`itbis_modo`. Sin copiarla, un ítem exento renacía gravado y el F.033 del
proceso nuevo habría salido con un ITBIS que no toca. Ahora se deriva igual
que en `actualizarItem`.

Si algo falla a media copia se borra el proceso nuevo (las hijas caen por
ON DELETE CASCADE): más vale no crear nada que dejar un pliego incompleto
que parece bueno. Probado contra datos reales con el proceso más cargado
(Defensor del Pueblo, 22 ítems y 13 requisitos): copia fiel en precios,
costos e ITBIS, cero archivos heredados, y el borrado en cascada limpio.

El botón está en los dos sitios que pidió: la cabecera de la ficha y cada
fila de la lista (ahí solo el icono, para no ensanchar la tabla).

## 2026-08-16 — Un colaborador veía Licitaciones en blanco: la cookie de empresa no se validaba

Pablo: un segundo usuario de su empresa (colaborador) veía las órdenes con
normalidad, pero al entrar a Licitaciones le salía «configura primero los
datos de la empresa» — con el perfil de la empresa existiendo y él siendo
miembro de esa misma empresa.

Diagnóstico: **las dos mitades de la app resolvían la empresa activa de
formas distintas.** Las órdenes usan `getMiembro()`, que valida la cookie
`org_activa` contra las membresías reales y, si no cuadra, cae a la primera
empresa del usuario. Licitaciones, entidades y precios usaban
`orgActivaLigera()`, que devolvía la cookie **tal cual, sin comprobar que
fuera una empresa suya**. La RLS impedía que eso fuera un agujero de
seguridad (un org_id ajeno no devuelve filas), pero era un agujero de
CORRECCIÓN: con una cookie vieja, medio sistema salía en blanco y la otra
mitad funcionaba, sin ningún mensaje que lo explicara.

`orgActivaLigera()` ahora delega en `getMiembro()`, así que ambas mitades
resuelven SIEMPRE la misma empresa, y de paso reescribe la cookie mala para
que se corrija sola. No cuesta viajes de red en las lecturas: `getMembresias()`
va memoizado y el layout de (app) ya lo resolvió antes de pintar. Donde sí
cuesta es en `crearItem()` («Agregar línea» del cotizador), que era una
excepción medida justo para ahorrarse ese viaje; se paga a propósito, porque
insertar con la empresa equivocada no fallaba de forma entendible. Los dos
comentarios que documentaban lo viejo quedaron actualizados.

Queda pendiente confirmar con el usuario si era esto. Si no, la otra causa
candidata es que la política de lectura de `empresa_perfil` en producción
exija admin (él es colaborador). Dato suelto del diagnóstico: fue invitado
como admin (`invite_rol: admin` en su metadata) pero su fila dice
colaborador — su cuenta ya existía al invitarlo, así que entró por la rama
«ya existe» de `invitarOAgregar`, que usa el rol del formulario.

## 2026-08-13 — Centro de alertas: lo que pide atención, desde cualquier pantalla

Pablo: «necesito sistema de alerta y notificaciones en general que notifique
si doc está vencido, actividades pendientes etc., no importa en la opción
que esté en sistema». Lo último es el requisito de verdad: tenía que verse
en TODA la app, no en una pantalla que hay que ir a buscar.

**Decisión de diseño (la importante): una alerta es estado DERIVADO, no un
mensaje guardado.** No hay tabla `notificacion`, no hay cron que las cree y
no se «marcan como leídas». Se calculan de los datos que la app ya carga y
se apagan solas cuando el problema se resuelve: el RPE vencido deja de
alertar cuando se sube el nuevo, no cuando alguien lo descarta. Así nunca
puede haber una alerta que mienta porque quedó desincronizada. `PRODUCT.md`
ya lo pedía: «si todo alerta, nada alerta».

**Dos vueltas más, misma sesión.** El primer intento puso las alertas en una
CAMPANITA del menú lateral. Pablo lo rechazó — «no como otro menú, debe ser
algo como footer». Tenía razón, y el rediseño lo hizo un agente de UX/UI:
las alertas no son un destino de navegación, son el ESTADO DEL NEGOCIO, y
eso se pinta en una barra de estado, no en una lista de secciones. La
campanita (`CentroAlertas.tsx`) se borró; la reemplaza `BarraAlertas.tsx`.

Segundo ajuste, también de Pablo: «la posición mejor en header». La barra
subió del pie a la cabecera, y eso **simplificó el diseño en vez de
complicarlo**, porque arriba puede ir en FLUJO NORMAL (`sticky top-0`) en
lugar de `fixed`. Al ocupar su propio alto, se cayeron de golpe los tres
parches de espacio reservado que exigía abajo:
- el `padding-bottom` de `<main>` (ya no hace falta: nada tapa el contenido);
- los toasts de `Avisos.tsx`, que en `bottom-4` habrían nacido DETRÁS de una
  barra inferior de 32 px — vuelven a su `bottom-4` de siempre;
- el `h-screen` del sidebar, que dejaba «Cerrar sesión» debajo de la barra e
  inalcanzable.
De la variable `--h-alertas` solo quedan los que se pegan al viewport y
deben empezar bajo la barra: el sidebar (`sticky top-[var(--h-alertas)]`),
la barra superior de móvil y el propio panel desplegable. De propina, la
sombra `shadow-raised` (que cae hacia abajo) por fin apunta hacia donde el
panel se abre; abajo apuntaba al revés.

Decisiones del rediseño que conviene no revertir sin pensar:
- **La barra nunca cambia de color de fondo.** El color entra solo en el
  punto de 6 px, la palabra del nivel y los contadores. Una barra roja a lo
  ancho de la pantalla es una alarma de incendio permanente: al tercer día
  deja de verse, y con ella deja de verse lo que sí importaba.
- **Con cero alertas la barra NO desaparece**, se queda neutra con un punto
  verde. Si desapareciera, «todo al día» y «esto dejó de calcular alertas»
  se verían igual, y la confianza en la vigilancia ES la funcionalidad.
- **No se puede ocultar ni silenciar.** La barra colapsada YA es el estado
  minimizado (32 px). Un botón de ocultar sería el interruptor que apaga
  justo aquello por lo que existe el módulo.
- Sin `aria-live`: el layout se re-renderiza en cada navegación y le
  recitaría el resumen entero a un lector de pantalla en cada página. Los
  eventos de verdad ya los narra `Avisos.tsx`.
- Nada de `backdrop-blur` en la barra: convertiría a la barra en contenedor
  de su propio panel `fixed` (la trampa que ya pagamos con el drawer). Por
  eso el panel es HERMANO de la barra, no descendiente, y no hace falta
  portal — a diferencia de la campanita, que vivía dentro del header móvil.
- Es un `<section aria-label="Alertas">`, no un `<header>`: el landmark
  `banner` ya lo ocupa la barra superior de móvil y dos se estorban.

Piezas:
- `src/lib/alertas.ts` — módulo puro (sin Supabase, testeable) con las tres
  familias: documentos de la empresa (vencidos, ≤15 d urgente, ≤30 d aviso,
  y los que faltan por cargar AGRUPADOS en una sola línea), órdenes (plazo
  dominante vencido/≤2/≤5, más «entregada sin facturar hace +15 días», que
  es trabajo hecho sin cobrar) y licitaciones (cierre encima mientras la
  oferta se arma, y subsanación abierta, que avisa aunque falte una semana
  porque perderla es perder algo ya ganado). Tres niveles y no cinco:
  vencido / urgente / aviso — más matices no cambian qué hace la persona.
- `_components/CentroAlertas.tsx` — la campanita con su panel. Va en el
  layout, o sea en el menú de escritorio, en el drawer móvil y en la barra
  superior de móvil: no hay opción del sistema donde no se vea. El panel se
  monta por PORTAL al body por la misma trampa del drawer (la barra móvil
  tiene backdrop-blur y atrapa a los `fixed` descendientes).
- El contador NO se apaga al abrirlo, a propósito.

El layout suma dos consultas (`listarProcesos` + `subsanacionesAbiertas`)
dentro del `Promise.all` que ya existía, así que no añade latencia en serie.
El nombre de la institución no se resuelve a propósito: sería otra consulta
en cada navegación y el código del proceso ya dice de quién es.

134 tests (25 nuevos). Uno destapó un caso real de estreno: una org sin
NINGÚN documento debe recibir el aviso agrupado de qué cargar, no silencio.

Pendiente natural (ya estaba en el roadmap, `docs/doc.md` v1.5): el resumen
diario por correo, que puede colgar del cron que ya existe en `vercel.json`.

## 2026-08-10 — Generar un formulario con la fecha que uno elija (subsanaciones)

El caso real que lo pidió: llegó una subsanación por un precio errado en el
F.033, y el formulario corregido debe salir con la MISMA fecha del documento
original — no con la de hoy. Hasta ahora la fecha era siempre `new Date()`.

Cómo quedó:
- `datosDeFecha(d)` en generador.ts: los seis campos de fecha (fecha larga,
  día/mes/año en número y letras) derivados de UN solo día, para que nunca
  salgan incoherentes entre sí. `construirDatos` lo usa con hoy por defecto.
- La ruta `/generar` acepta `?fecha=AAAA-MM-DD` en cualquier modo (suelto,
  paquete, subsanación): valida que sea un día real, la parsea como fecha
  LOCAL (con `new Date("AAAA-MM-DD")` en Santo Domingo restaría un día) y
  la pisa sobre los datos de cada documento generado. Entra en la huella
  del paquete: un ZIP con fecha propia nunca reusa el de una generación
  normal.
- UI: junto a «Generar este» en el checklist hay un botoncito de calendario
  que abre el selector de fecha y genera con ella. El botón normal sigue
  generando con hoy.

109 tests (2 nuevos de datosDeFecha). Pendiente que Pablo lo pruebe con el
caso real del F.033 subsanado.

## 2026-07-31 — Nombres largos de institución: la letra del membrete se encoge sola

Pablo: «estas instituciones tienen la mayoría nombres largos, tienes que
estar preparado para eso». Con razón: consultada la tabla `institucion`
real (31 filas), la más larga es OGTIC con 71 caracteres — y el render
mostró que a 12 pt su segunda línea chocaba con el título del F.034. No
era un caso raro: 4 de 31 pasan de 53 chars (el máximo que cabe cómodo).

Arreglo en `encogerNombreLargoEnMembrete()` (generador.ts, tras el render):
como haría un humano llenando el formulario, la letra del membrete baja
según el largo del nombre — ≤53 chars: 12 pt oficial; ≤84: 10 pt; ≤105:
8 pt; más: 7 pt. Solo aplica DENTRO de cuadros de texto (w:txbxContent);
el cuerpo («Señores …») envuelve bien y conserva su tamaño. Verificado con
render PNG vía Gotenberg: OGTIC (71) en dos líneas limpias a 10 pt y un
nombre de 87 chars en una línea a 8 pt, sin tocar el título. 107 tests
(3 nuevos). La huella motor ya estaba en v6, así que los paquetes viejos
se regeneran solos con esto.

## 2026-07-31 — El nombre de la institución seguía cortado: eran los sdt y una fuente fantasma

Tras el primer arreglo (spAutoFit), Pablo reportó que en el F.034 el membrete
seguía mostrando solo «Instituto». Reproducido con Gotenberg + renders PNG
(nombres de 22, 62 y 87 caracteres): hasta «Ministerio de Hacienda» perdía
palabras. Dos causas reales, ninguna era el tamaño del cuadro:

1. **El sdt (control de contenido) envolviendo el marcador.** LibreOffice
   maquetea fatal un sdt dentro de un cuadro de texto: cortes de línea
   absurdos («Ministerio de», «Instit»…). Por eso fecha y expediente nunca
   se cortaron: sus sdt ya los sustituía el tagger por texto plano
   (SDT_GLOBAL); los de TEXTO_GLOBAL (institución, unidad funcional)
   conservaban el envoltorio. Fix: `desenvolver_sdt_con_tags()` — todo sdt
   cuyo contenido tenga un marcador queda reducido a sus runs.
2. **Fuente «Arial Bold»** en Style6 (el estilo del membrete): esa familia
   no existe; Word la resuelve a Arial+negrita pero LibreOffice la sustituye
   por una serif con otras métricas (por eso el membrete salía en serif).
   Fix: `arreglar_fuente_fantasma()` — «Arial Bold» → «Arial» en styles.xml
   (la negrita ya viene en w:b).

Ambos pasos añadidos a taggear-plantillas.py Y aplicados a las -tpl
committeadas sin regenerar (mismo motivo que ayer: e8635c2). Afectó a
F.033/034/042/047 (sdt + fuente) y F.040 (solo fuente). Verificado con
render PNG final: F.034 y F.042 muestran «Instituto Nacional de Aguas
Potables y Alcantarillados (INAPA)» completo en dos líneas limpias; 104
tests OK; probar-relleno OK. Nombres de +85 caracteres pueden rozar el
título en el F.034 — caso raro, se acepta.

Método que valió oro: rellenar la plantilla con nombres de prueba de varios
largos, convertir con el Gotenberg de producción y MIRAR el PNG — tres
hipótesis plausibles (alto de fila, ancho de cuadro, autofit) eran falsas.

## 2026-07-31 — Cierre del experimento Cloudflare: nos quedamos en Vercel

Pablo probó la app real en https://adjudicado-prueba.pholguin.workers.dev y
paró la prueba: «la capacidad es muy limitada comparada con vercel». A los
números (estáticas más lentas sin caché R2, dinámicas parejas) se sumó la
operativa: límites del plan gratis (3 MiB de bundle — hubo que minificar para
que cupieran las plantillas), sin cron nativo (habría que portar el de
odoo-facturas a un Cron Trigger), y cada diferencia de runtime (fs virtual,
middleware Edge) costó su adaptación. Sin ventaja clara de velocidad y con
más fricción: se cierra.

Queda: la rama `prueba-cloudflare` local como archivo (sin push, a propósito),
y el worker `adjudicado-prueba` sigue desplegado — borrarlo cuando Pablo
quiera con `pnpm exec wrangler delete` desde esa rama o en el dashboard. Las
dos entradas de abajo (2026-07-29 y 07-30) vienen de esa rama y cuentan la
historia completa. El fix de plantillas que destapó la prueba se trajo aquí
por cherry-pick (entrada siguiente): pasaba igual en Vercel.

## 2026-07-31 — F.034/F.042: el nombre de la institución salía cortado

Segundo hallazgo de la prueba de Pablo (no es de Cloudflare: pasa igual en
Vercel). Los formularios oficiales traen los datos de cabecera (institución,
fecha, expediente) en **cuadros de texto flotantes de tamaño fijo** con
`<a:noAutofit>` explícito — el de la institución mide 8,7 × 0,78 cm. Un nombre
más largo que el cuadro se recorta EN SILENCIO al rellenar. Defecto heredado
del .docx de la DGCP, visible ahora que se rellena automático.

Arreglo: todo cuadro de texto que contenga un marcador `{…}` pasa a
auto-ajustar su **alto** (`spAutoFit` en la copia DrawingML,
`mso-fit-shape-to-text:t` en la VML): con un dato largo el cuadro crece hacia
abajo en vez de tragarse el texto. El ancho no se toca (fidelidad al formato
oficial). Afectó a F.034, F.042, F.033 y F.047 (estas dos últimas solo tienen
la copia VML); las cajas de rótulos fijos («SNCC.F.034», «No. EXPEDIENTE»,
numeración) quedan como estaban.

Decisiones y trampas:
- El paso vive en `autoajustar_cajas_con_tags()` dentro de
  scripts/taggear-plantillas.py, pero se aplicó a las -tpl committeadas **sin
  regenerar**: e8635c2 metió {%logo_institucion} y la firma del F.042 directo
  en los .docx sin portarlo al tagger — regenerar hoy pierde eso (lo detectan
  2 tests de generador.test.ts; me pasó y lo revertí). Advertencia añadida al
  encabezado del script: antes de regenerar, portar esos pasos.
- Verificado: 104 tests OK, probar-relleno.mjs rellena las 8 plantillas, el
  .docx generado conserva el nombre completo y el spAutoFit.
- Nació en la prueba de Cloudflare (rama prueba-cloudflare) y se trajo aquí
  por cherry-pick al cerrar el experimento: el bug pasa igual en Vercel.

## 2026-07-30 — Cloudflare: el generador no encontraba las plantillas .docx

Primer bug real de la prueba manual de Pablo: al generar el expediente, el
worker respondía «no such file or directory, readAll
'/bundle/plantillas/dgcp/SNCC_F034_...-tpl.docx'».

Causa: `generador.ts` lee las plantillas con `fs.readFileSync(process.cwd() +
"/plantillas/...")`. En Vercel funciona porque `outputFileTracingIncludes` las
mete en el paquete de la función. En workerd el «disco» es un sistema de
archivos virtual donde `/bundle` contiene **solo los módulos subidos con el
worker** — y wrangler solo subía JavaScript: los .docx que OpenNext copió a
`.open-next/server-functions/.../plantillas/` nunca viajaron.

Arreglo (cero cambios de código de la app):
- wrangler.jsonc: `rules` tipo **Data** + `find_additional_modules` +
  `base_dir: ".open-next"` → los .docx suben como módulos y quedan legibles
  en `/bundle/plantillas/...`, la ruta exacta que arma el generador.
- `pnpm cf:build` (script nuevo): build de OpenNext + copia de los `*-tpl.docx`
  a `.open-next/plantillas/`. `pnpm cf:deploy` = build + deploy. **Siempre
  desplegar con estos scripts**: un `opennextjs-cloudflare deploy` a secas tras
  un build sin la copia vuelve a dar ENOENT.
- La F047 (Autorización del fabricante) NO se copia: no está en GENERABLES
  (es `via: "sube"`, la aporta el fabricante) y pesa 100 KiB.
- Con las plantillas dentro, el bundle pasó del límite del plan gratis
  (3196 KiB gzip > 3 MiB). `"minify": true` en wrangler.jsonc lo bajó a
  **2794 KiB** — el bundle de OpenNext no venía minificado del todo.

Desplegado (versión 5aa62e11, startup 25 ms), /login 200. Falta que Pablo
repita «generar expediente» con sesión: eso confirma la lectura desde /bundle
y de paso ejercita docxtemplater/pizzip en workerd.

## 2026-07-29 — Experimento Cloudflare Workers (rama prueba-cloudflare, NO tocar Vercel)

Pablo quiere probar si el front corre más rápido en Cloudflare, sin tocar el
deploy de Vercel. Todo vive en la rama `prueba-cloudflare` (sin push: un push
dispararía un preview deploy en Vercel, y la consigna era no tocarlo).

Estado: **la app completa corre en workerd local** (el runtime real de
Workers). Falta solo `wrangler login` (interactivo, lado Pablo) para el deploy
a `adjudicado-prueba.<subdominio>.workers.dev`.

Qué hizo falta:
- `@opennextjs/cloudflare` 1.20.2 exige Next ≥16.2.11 → bump a 16.2.12.
- pnpm 11 bloqueaba los binarios de esbuild/workerd → `allowBuilds` en
  pnpm-workspace.yaml.
- **proxy.ts → middleware.ts**: el proxy de Next 16 compila como función Node
  y el adaptador solo soporta middleware Edge. El middleware.ts clásico
  (deprecado pero funcional) compila a Edge. Mismo código, otro nombre.
- wrangler.jsonc mínimo (sin R2: todo es force-dynamic, no hay ISR; sin
  binding de imágenes: no se usa next/image) + open-next.config.ts default.
- `.dev.vars` = copia de .env.local para el preview (gitignorado).

Verificado en http://localhost:8787 (wrangler dev): /login 200 con HTML real,
/ reescribe a /inicio, ruta privada → 307 /login (middleware + Supabase OK en
workerd). Bundle: 2.7 MB gzip — cabe hasta en el plan GRATIS (límite 3 MB).

Riesgos conocidos para funcionalidad completa (no para la prueba de velocidad):
- cifrado.ts usa AES-256-GCM por node:crypto (Odoo) — soporte dudoso en workerd.
- Rutas con CPU pesada (ZIP del generador, Excel 30 MB) vs límites de CPU.
- El cron de vercel.json necesitaría un Cron Trigger de wrangler.

Pasos para desplegar: `! pnpm exec wrangler login` y luego
`pnpm exec opennextjs-cloudflare deploy` + `wrangler secret bulk` con las vars.
Para volver al estado normal: `git checkout licitaciones-fase-3`.

**DESPLEGADO** (mismo día): https://adjudicado-prueba.pholguin.workers.dev
(cuenta pholguin@ithesk.com, plan gratis). Secretos subidos con `secret bulk`
desde .env.local; se colaron 21 vars basura de Vercel/Turbo (incluido
VERCEL_OIDC_TOKEN) — borradas del worker una a una.

Primeras mediciones desde el Mac de Pablo (curl, /login y ruta con viaje a
Supabase forzado con cookie sb- falsa):
- El tráfico entra por ATL (cf-ray), no por el POP de Santo Domingo.
- /login (estática): Vercel ~0.23s constante; CF 0.3–1.3s — sin R2 no hay
  caché de prerender (`x-nextjs-cache: MISS` siempre, se renderiza cada vez).
- Ruta dinámica con Supabase: parejos (CF mediana ~0.21s, Vercel ~0.27s) tras
  activar `placement.mode: "smart"` (el worker se muda cerca de la BD; sin
  esto el borde multiplica la latencia de cada consulta).
- Un 404 transitorio durante el rollout de versiones (al borrar secretos);
  después 10/10 en 200.

Veredicto parcial: sin caché de estáticas Vercel gana en frío; en dinámicas
van iguales. La prueba que vale: Pablo logueado desde su red/teléfono. Si el
experimento avanza: R2 incremental cache + cache interception para estáticas.

## 2026-07-28 — Correo en copia (CC) a la bitácora de la orden: ya existía, pero solo miraba el «Para»

Pablo: mucha coordinación post-OC pasa por correo; quiere poner al sistema en
copia y que eso alimente la bitácora de la orden. Resulta que **la función ya
estaba construida** (commit 345fc78): cada orden tiene un buzón único
`oc-<8 chars>@<INBOUND_DOMAIN>` (columna `orden.buzon`, trigger en la BD), la
página de la orden lo muestra con botón de copiar (BuzonOrden.tsx), y
`/api/correo-entrante` recibe el webhook (formato Resend Inbound o plano),
valida `INBOUND_SECRET` y escribe la entrada tipo "correo" + adjuntos (máx 5,
10 MB c/u) al bucket `documentos`.

**El bug**: el endpoint solo miraba el PRIMER destinatario del «Para». En el
caso de uso real —escribirle a la entidad con el buzón EN COPIA— el buzón va
en `cc` (o segundo en `to`) y el correo se perdía con «Buzón no reconocido».

- Ahora busca el patrón en TODAS las direcciones: `to` + `cc` + `bcc`.
- `extraerEmail` acepta el formato string `"Nombre <email>"` (antes solo
  objetos `{email}` o el email pelado).
- Texto de la UI actualizado: «Ponla en copia (CC)… o reenvíale correos».

Probado contra el dev con 3 payloads (buzón en cc como objeto, segundo en to
como string con ángulos, y sin buzón): los dos primeros ya extraen el código,
el tercero sigue en 404 «Buzón no reconocido». tsc + eslint + 104 tests OK.

**Pendiente (lado Pablo, fuera del código)** para que funcione en producción:
1. Resend Inbound configurado para el dominio (`INBOUND_DOMAIN`, hoy
   `rkids.space` en .env.local — decidir si ese es el definitivo o un
   subdominio de adjudica.do): registros MX del dominio apuntando a Resend.
2. Webhook de Resend apuntando a
   `https://adjudicado-app.vercel.app/api/correo-entrante?secret=<INBOUND_SECRET>`.
3. `INBOUND_SECRET` e `INBOUND_DOMAIN` en las env vars de Vercel Production.

## 2026-07-24 (4) — Subir documentos: el segundo tope de tamaño, el que nadie ve

Pablo: error al subir un documento. En el log del dev:

```
Request body exceeded 10MB for /configuracion/empresa.
⨯ Error: Unexpected end of form   → POST 500
```

Había DOS topes, no uno. `serverActions.bodySizeLimit: "20mb"` ya estaba
puesto, pero **cuando hay proxy** (src/proxy.ts matchea todo salvo estáticos)
Next copia el cuerpo a memoria para poder leerlo dos veces, y ese búfer son
**10 MB por defecto** (`experimental.proxyClientMaxBodySize`). El PDF llegaba
CORTADO a 10 MB: el multipart quedaba a medias, la action moría con
"Unexpected end of form" y **nunca llegaba a la validación de tamaño**, así
que en pantalla salía un 500 en vez de "pesa más de 15 MB". Peor: Next no
falla ni avisa al cliente, solo trunca y escribe una línea en el log.

Es decir, todo archivo **entre 10 y 15 MB** reventaba — en cualquier subida de
la app (documentos de empresa, requisitos, plantillas, logo), y la lista de
precios acepta hasta 30 MB.

- `proxyClientMaxBodySize: "32mb"` en next.config.ts (cubre los 30 MB de la
  importación de precios, que es lo más grande que acepta la app).
- DocsEmpresa comprueba el tamaño ANTES de subir: «"X.pdf" pesa 18.2 MB y el
  máximo son 15 MB» en vez de mandar 18 MB para que los rechacen.

Comprobado con un A/B real (12 MB por POST): con el tope en 1mb sale el aviso
de truncado, con 32mb no sale. tsc + eslint + 104 tests + build en verde.

⚠️ Nota de entorno: **no correr `pnpm build` con `pnpm dev` levantado** —
comparten `.next/` y el build deja a Turbopack en pánico ("Next.js package not
found"); el HMR pierde la conexión y la página se recarga en bucle cada
segundo. Se arregla matando el dev, `rm -rf .next` y arrancando de nuevo.

---

## 2026-07-24 (3) — Barrido: quedaba UN formulario con el mismo fallo (y peor)

Pablo pidió revisar si el descarte silencioso estaba en más sitios. Barrido de
los 21 componentes cliente que persisten campos:

- **Los que usan `useAccion`** (7): todos tenían el fallo y ya llevan
  `encolar`. Faltaba **RequisitosPanel** (`onPatch`, clave `req-<id>`), que
  además traía una **trampa**: las respuestas de la plantilla viven en UNA
  columna jsonb `datos`, y cada guardado manda el objeto entero armado con
  `{...r.datos}` — la prop del servidor. Al contestar dos preguntas seguidas,
  la segunda se armaba con el `r.datos` viejo (el refresh no había llegado) y
  **borraba la primera**. Hoy no se veía porque el guard la descartaba: poner
  la cola sin más lo habría empeorado, cambiando "se pierde la segunda" por
  "se pierde la primera". Arreglado con respuestas locales (`datosVivos`), el
  mismo patrón optimista del cotizador.
- **Los que no usan `useAccion`** (ItemsPanel, PlazosPanel, BitacoraPanel,
  GruposEditor, el Editor de plantillas, DocsEmpresa…): **ninguno descarta**.
  Persisten con `startTransition` sin guard, o mandan el estado completo con
  debounce (Editor). Sin bug de esta clase.

El turnero salió de `useAccion` a `lib/cola-acciones.ts` (`TurnoPorClave`) y
tiene 7 tests: descarta el 2.º clic de un botón, encola los campos de un
autosave en orden, mantiene la clave ocupada mientras drena y libera al final.
Total 104 tests. No hay infra para testear hooks (ni jsdom ni testing-library),
así que la lógica se probó sacándola de React, no montando el hook.

Anotado como regla: **clave compartida + autosave ⇒ `encolar: true`**.

---

## 2026-07-24 (2) — Los datos de la empresa nueva NO se perdieron: se descartaban en el navegador

Pablo creó otra empresa con otro usuario, llenó Configuración → Empresa y al
volver no había nada; los documentos que subió sí estaban. No era la RLS ni la
empresa nueva: era `useAccion`.

`correr(clave, fn)` traía un guard anti doble-clic — si la clave estaba
ocupada, **descartaba la llamada y volvía**. Correcto para un botón (dos clics
= una línea, no dos). Destructivo para un autosave, donde **cada llamada trae
un campo distinto**: todos los campos del perfil comparten la clave `"perfil"`,
así que llenar el formulario a golpe de Tab disparaba un guardado por campo y
los que caían mientras corría el anterior se tiraban **en silencio**. Y como
los inputs son no controlados (`defaultValue`), el texto seguía en pantalla:
solo al recargar se veía el hueco. Los documentos se salvaron porque cada
subida es su propia acción y entre archivo y archivo da tiempo de sobra.

Fix en la raíz — `useAccion` gana `encolar`: si la clave está ocupada, la
llamada **espera turno** en una cola FIFO por clave en vez de descartarse (los
botones siguen igual, sin `encolar`). De paso el registro de "quién corre
ahora" pasó de estado a `useRef`: dos blur seguidos ocurren antes del
siguiente render y el segundo veía la clave libre.

Marcados con `encolar` todos los autosave que comparten clave — que eran
todos: PerfilEmpresa (`perfil` y `firmante-*`), DatosProceso (`proceso`),
FichaEntidad (`perfil` y `ct-*`), EntidadesEditor (`ent-*`) y las celdas del
cotizador (`it-*`, donde editar cantidad y precio seguidos perdía el segundo).

`guardarPerfil` además convierte en update el error de clave duplicada
(23505): el perfil es 1:1 con la organización, así que si otro guardado creó
la fila entre el select y el insert, eso no es un fallo — es que ya existe.

⚠️ Nada se había perdido en el servidor: lo que sí quedó guardado está bien.
Pablo tiene que volver a llenar los campos que se descartaron.

Verificado: tsc + eslint + 97 tests + build. Falta probarlo con sesión real.

---

## 2026-07-24 — «El sistema corre pesado»: la sesión se pedía 6 veces por página

Pablo: agregar una línea en el cotizador «parece que no hizo nada» y hay que
hacer clic varias veces; y la app entera se siente lenta. Dos cosas distintas.

**La causa de fondo (afecta a TODA la app).** `getMembresias()` no estaba
memoizada, y `auth.getUser()` de Supabase **no es local**: es un viaje de red
para validar el JWT. Cada consulta que pedía la membresía lo repetía. Solo el
layout hacía cinco en fila —`requireMiembro` (que llama a `getUser` **y** a
`getMiembro`), `getMembresias`, `listarOrdenes`, `listarDocsEmpresa`— más el
de `listarInstituciones` en la página: ~6 viajes a Supabase Auth + 5 selects
de `miembro` **antes del primer dato real**, y todo secuencial. Cada guardado
que refresca la página los pagaba otra vez.
Fix: `cache()` de React en `getUser`, `getMembresias`, `getMiembro` y
`orgActivaLigera` (el patrón de DAL que recomienda la doc de Next 16) → 1 vez
por request. Y el layout dejó de encadenar sus consultas: `requireMiembro`
primero (decide el redirect) y `getMembresias`/`listarOrdenes`/`listarDocsEmpresa`
en `Promise.all`.

**«Agregar línea» sin indicador.** El botón de abajo —el que se usa— solo se
ponía `disabled`, sin cambio visible, y la fila aparecía cuando terminaba el
re-render completo del proceso. Se sentía muerto, se hacía clic de nuevo.
Ahora: `crearItem` devuelve **la fila creada** (antes solo el error), el
cotizador la pinta al instante en `nuevas[]` y le pone el cursor en la
descripción; los tres botones muestran spinner + «Agregando…». Las líneas
optimistas se descartan cuando el servidor las devuelve en `items` — y también
al eliminarlas (si no, la copia local reaparecía cuando el id salía de `items`).
`crearItem` pasó a `orgActivaLigera()` (0 viajes de red; el insert lo protege
la RLS `with check (es_miembro(org_id))`) — la excepción está anotada en la
cabecera de queries.ts.

De paso: `allowedDevOrigins` suma la IP de la máquina nueva (192.168.2.107).

Verificado: tsc + eslint + 97 tests + `next build` en verde. **Falta probarlo
con sesión real** (todo lo tocado corre autenticado) — el dev server quedó
levantado en localhost:3000.

---

## 2026-07-23 (8) — TRASPASO DE MÁQUINA: estado exacto y pendientes

Pablo se mueve de PC. Para retomar en una sesión nueva SIN re-explicar:
**leer esta entrada + las 7 anteriores de hoy** (cubren todo el contexto).

**Estado del código**: rama `licitaciones-fase-3`; main tiene TODO hasta
e25aa14 (PRs #14-#20 mergeados y desplegados en producción, deploy verde).
Un solo commit fuera de main: e7266c9 (middleware dejaba fuera al cron) →
**PR #21 abierto, esperando merge de Pablo** (a Claude se lo bloquea el
clasificador; Pablo: `gh pr merge 21 --merge`).

**Pendientes INMEDIATOS (en orden)**:
1. Mergear PR #21.
2. En Vercel (adjudicado-app → Settings → Env Vars, Production):
   agregar `CRON_SECRET` y `CREDENCIALES_SECRET` — los valores están SOLO
   en el `.env.local` de la Mac vieja (últimas líneas). ⚠️ Sin
   CREDENCIALES_SECRET producción no descifra la conexión de Odoo.
3. Tras el deploy: probar el cron
   `curl -H "Authorization: Bearer <CRON_SECRET>"
   https://adjudicado-app.vercel.app/api/cron/odoo-facturas`
   — debe responder `{ok, organizaciones:1, revisadas:N…}`.
4. En producción: Configuración → Integraciones — verificar tarjeta verde
   de Odoo (la conexión se hizo desde local; misma BD, debería estar).
5. Pablo: cerrar sesión y volver a entrar en producción (pegó su cookie de
   sesión completa en el chat el 23/7) y probar «Crear en Odoo» +
   «Elegir factura de Odoo…» en una orden real.

**⚠️ El `.env.local` NO viaja por git** — copiarlo a la PC nueva (o bajar
las llaves de Vercel). Contiene: llaves de Supabase (anon + service role),
OPENAI (OCR), GOTENBERG_URL/TOKEN, CRON_SECRET, CREDENCIALES_SECRET,
SUPABASE_ACCESS_TOKEN (token personal de Supabase para migraciones vía
Management API — Pablo pidió guardarlo ahí), allowedDevOrigins en
next.config.ts tiene la IP de la Mac vieja (192.168.2.94) — actualizarla
si se prueba el dev desde el teléfono en otra red/máquina.

**Cómo se trabaja aquí (resumen para sesión nueva)**: reglas en
docs/sistema-ui.md (§carga incluida) y AGENTS.md; migraciones SQL en
archivos `supabase_*.sql` re-ejecutables (se corren con el token vía
Management API o SQL Editor); mutaciones devuelven string|null; useAccion
para todo el feedback; checkpoint de cada tramo AQUÍ (entradas al tope) —
instrucción permanente de Pablo. Verificar siempre: tsc + eslint + vitest
(97 tests hoy). Odoo del cliente: ventas.innovaciontecnologica.com.do,
base itheskdev, Odoo 17 (credenciales cifradas en integracion_odoo).

**Backlog vivo** (no urgente): Gotenberg a HTTPS; sección Configuración →
Empresa para las tablas declarativas del F.040; margen markup vs real;
planes SaaS (rama claude/missing-saas-code-1gdj9u); deuda eslint
set-state-in-effect (5 archivos, anotada); cotizador móvil ya en tarjetas.

---

## 2026-07-23 (7) — Cotizador lento con 18 líneas: optimista + fin de la tormenta de prefetch

Pablo con una licitación real de 18 ítems: cambiar una cantidad tardaba una
eternidad en local y en producción «un círculo dando vueltas». Dos causas,
confirmadas con un trace de red que él mismo pegó:

1. **Cada celda guardada recargaba la página ENTERA** (router.refresh del
   useAccion): el servidor re-ejecutaba el page + el LAYOUT (que consulta
   todas las órdenes para los contadores del sidebar). Fix: el cotizador es
   OPTIMISTA de verdad — overlay local `parches` por ítem (los totales se
   calculan del estado parchado), `useAccion` gana `sinRefresh` +
   `alTerminar(err)` para revertir si el servidor falla. Guardar una celda
   ya no recarga nada.
2. **Tormenta de prefetch**: el trace mostraba al navegador precargando
   `/?estado=entregado` etc. — los 13 enlaces del sidebar + cada fila de
   tabla visible precargaban páginas force-dynamic (cada una ejecuta el
   layout completo). `prefetch={false}` en: ItemNav/estados/Nueva orden del
   sidebar, NavLink, filas de TriageTable, ProcesosLista, CatalogoEntidades,
   «Abrir orden» de documentos. La navegación sigue instantánea por los
   loading.tsx.

⚠️ Pablo pegó su cookie de sesión completa (con refresh token) en el chat —
recordado: cerrar sesión y volver a entrar en producción para invalidarla.

## 2026-07-23 (6) — «Crear en Odoo»: el flujo manual de venta, en un clic

Pablo describió su flujo manual al llegar una OC: crear producto si falta,
serie si aplica, conduce de entrega, esperar recepción conforme, facturar.
Ahora el botón **«Crear en Odoo»** en la ficha de la orden hace la parte
tecleable: busca/crea el CLIENTE (por nombre exacto y por RNC del catálogo),
busca/crea cada PRODUCTO (convención del Odoo del cliente: consumible para
licencias/físico — visto en sus datos —, service para servicios; físico
intenta tracking por serie con fallback), crea la ORDEN DE VENTA con las
líneas (precio unitario = item.precio/cantidad; client_order_ref = nº OC) y
la CONFIRMA → Odoo genera el conduce. Guarda odoo_orden_id/nombre (migración
corrida en prod), evento en bitácora con el detalle, y el panel muestra
«En Odoo: S00042». Lo físico queda en Odoo: series al validar el conduce,
recepción conforme, factura (que se vincula con lo del checkpoint anterior).
Verificado read-only contra su Odoo: acceso a res.partner/product/sale.order/
stock.picking OK; el cliente OGTIC ya existe (vat 430019501). NO se creó
nada en su ERP — el primer clic del botón es la prueba real.

## 2026-07-23 (5) — Odoo: VINCULAR factura (las facturas reales no llevan la OC)

Pablo conectó su Odoo real (ventas.innovaciontecnologica.com.do, Odoo 17;
el error de credenciales era la API key — entra con Google/2FA; la tabla la
creé yo vía Management API con su token, guardado en .env.local a pedido
suyo). Al probar con la orden OGTIC-2026-00057: la búsqueda por OC no
encuentra NADA porque sus facturas en Odoo no llevan el número de OC
(invoice_origin trae el nº de cotización tipo CS089…, o va vacío).

Solución: **vincular una vez, seguir por id**:
- `listarFacturasRecientes()` + `leerFacturasPorId()` en lib/odoo.ts.
- Actions `listarFacturasOdoo()` y `vincularFacturaOdoo(ordenId, facturaId)`
  (guarda id+estado+nombre, evento en bitácora); `sincronizarFacturaOdoo`
  refresca por id si hay vínculo, si no intenta por OC como antes.
- OdooSync UI: «Elegir factura de Odoo…» → lista de las 15 recientes
  (INV/… · monto · cliente · fecha · estado) → clic vincula; vinculada
  muestra chip + nombre + «Actualizar estado» + «Cambiar factura…».
- Cron: las vinculadas se refrescan POR ID en una sola llamada; las sueltas
  siguen intentando por OC. Columna nueva `orden.odoo_factura_nombre`
  (migración corrida en prod y anexada a supabase_integraciones.sql).

## 2026-07-23 (4) — Odoo por EMPRESA: botón «Conectar con Odoo»

**Iteración friendly (mismo día)**: Pablo quería flujo tipo OAuth (redirigir
y autorizar, como Claude↔Gmail). Odoo estándar NO tiene servidor de
autorización al cual redirigir (su API solo autentica usuario+clave), así
que se construyó lo más cercano: asistente de DOS pasos — (1) solo la URL →
`descubrirServidor()` detecta versión y bases (`db.list`; en odoo.com,
sugerencia por subdominio); (2) usuario + contraseña O API key (la API
acepta ambas; con 2FA hace falta la key). Verificado contra Odoo públicos
(runbot 19.0, odoo.com saas). El paso de URL normaliza (agrega https://).

Pablo pidió algo friendly: nada de variables universales — cada empresa
conecta su Odoo desde el menú con un botón. Hecho completo:

- **`supabase_integraciones.sql`** (⚠️ CORRER EN SUPABASE): tabla
  `integracion_odoo` (una fila por org: url, db, usuario, api_key_cifrada,
  activo, version/probado_at) con RLS es_miembro.
- **Cifrado**: `src/lib/cifrado.ts` — AES-256-GCM; llave derivada de
  `CREDENCIALES_SECRET` (env del sistema, generada en .env.local; agregar en
  Vercel). La API key nunca viaja al navegador ni se guarda en claro.
- **`lib/odoo.ts` refactorizado**: todas las funciones reciben `OdooConfig`
  como parámetro; `configDesdeEnv()` queda como modo legado.
  `lib/odoo-config.ts`: `obtenerConfigOdoo(supabase, orgId)` (cuenta de la
  org → env → null; llave rota NO cae al env de otra empresa) y
  `estadoIntegracionOdoo` (lo mostrable, sin api key).
- **Flujo «Conectar con Odoo»** (Configuración → Integraciones,
  `ConexionOdoo.tsx`): botón → form (url/db/usuario/api key) → se PRUEBA la
  conexión ANTES de guardar (si falla, no se guarda nada) → tarjeta verde
  «Conectado a <db> — Odoo <versión> · probado <fecha>» con Probar y
  Desconectar. El modo legado por env se muestra como tal con botón para
  migrar a cuenta propia. ProbarOdooBtn eliminado.
- **Cron multi-empresa**: recorre las orgs con cuenta activa (cada una
  contra SU Odoo, órdenes filtradas por org) + tanda legado por env para
  las orgs sin fila. Credenciales rotas de una no afectan a las demás.
- 97 tests (3 nuevos de cifrado: round-trip, GCM detecta manipulación,
  error claro sin secreto).

**Pendiente Pablo**: (1) correr `supabase_integraciones.sql` en el SQL
Editor; (2) `CREDENCIALES_SECRET` y `CRON_SECRET` a Vercel (valores en las
últimas líneas de .env.local); (3) mergear PR #19; (4) darle a «Conectar
con Odoo» con sus credenciales reales (localmente no existen — nunca
estuvieron en .env.local).

---

## 2026-07-23 (3) — Odoo: sincronización automática de facturas (cron)

Pablo eligió llevar la integración de Odoo (que solo tenía botón manual de
buscar factura) a AUTOMÁTICA:

- **`/api/cron/odoo-facturas`** (GET, Bearer CRON_SECRET): para cada orden
  viva en fase de facturación (entregado→libramiento, máx 60, con OC) busca
  su factura en Odoo; si el estado cambió lo guarda y deja EVENTO en la
  bitácora de la orden («Odoo: la factura F-123 está PAGADA»); y avanza el
  estado cuando Odoo lo confirma: listo_facturar→facturado (factura
  publicada), facturado/libramiento→cobrado (paid). El avance usa
  `.eq("estado", anterior)` como guarda de carrera. Cliente admin (no hay
  sesión en un cron).
- **`buscarFacturasLote()`** en lib/odoo.ts: autentica UNA vez y busca en
  serie (gentil con el VPS); un fallo por OC no tumba el resto.
- **`vercel.json`** nuevo: cron diario 11:00 UTC (7 AM RD) — el plan Hobby
  limita a una vez al día; con Pro se puede subir la frecuencia.
- CRON_SECRET generado y agregado a `.env.local` (última línea); Vercel manda
  el header solo cuando la variable existe allá.

**Descubierto**: las ODOO_* NO están en .env.local (solo en Vercel, si
acaso) — localmente la integración está sin configurar; el cron hace no-op
limpio en ese caso. **Pendiente Pablo**: (1) confirmar que ODOO_URL/DB/
USERNAME/API_KEY están en Vercel (Production); (2) agregar CRON_SECRET en
Vercel con el MISMO valor de .env.local; (3) mergear PR #19; (4) probar
manual: `curl -H "Authorization: Bearer <secreto>"
https://adjudicado-app.vercel.app/api/cron/odoo-facturas`.

---

## 2026-07-23 (2) — Usabilidad móvil, segunda pasada: especialista UI/UX

Pablo probó en su iPhone y aparecieron más: descripciones de ítems cortadas,
«Generar este» montado sobre el texto de los requisitos. Además dos causas de
fondo previas: el dev server bloqueaba el JS desde otro origen
(`allowedDevOrigins` en next.config.ts) y el drawer quedaba fuera de pantalla
(el `backdrop-blur` de la top bar es containing block de `fixed` → portal al
body). Luego, barrido de especialista UI/UX (agente, 358px, toda la app):

- **Cotizador móvil = TARJETAS**: bajo `sm` cada línea es una tarjeta apilada
  (descripción a lo ancho, campos tocables, mismos handlers — `TarjetaLinea`);
  la tabla de 760px queda solo en desktop. Sin drag&drop en móvil (adrede).
- **Patrón transversal corregido**: filas `flex items-center` con botonera
  sin `flex-wrap` aplastaban el texto. Arreglado con wrap + `min-w`/`basis`
  en: FilaRequisito, **filas de ítems de orden/nueva (rompía crear orden)**,
  **DocsEmpresa (el nombre del doc quedaba en ~0px con 6 acciones)**,
  PlantillasLista, footer del modal EditarOrden, acciones del Editor de
  plantillas, cabeceras de bitácora, SuplidoresEditor.
- **Tablas admin en móvil**: BuscadorPrecios oculta Término/Suplidor y
  estrecha SKU; ListasManager oculta Vigencia/Importada/Productos (patrón
  `hidden md:table-cell`, como la bandeja).
- Menores: «Abrir orden» de documentos deja solo la flecha en móvil;
  MetricBar con truncate y text-lg; PlazosPanel a 1 columna; catálogo de
  entidades en flex (el logo se apilaba sobre el nombre); conectores de la
  LineaTiempo ocultos bajo sm (guiones sueltos al envolver); instrucción del
  editor de plantillas dice «toca» en móvil (el drag no existe al tacto).

**Lección**: el `backdrop-filter` de un ancestro captura los `fixed` (portal
o nada), y toda fila con botonera necesita `flex-wrap` + `min-w` en el texto.

---

## 2026-07-23 — Revisión móvil completa: menús y datos cortados

Pablo: «en móvil no funcionan bien los menús y se cortan los datos». Auditoría
con 2 agentes (navegación + layout 360-414px) y correcciones aplicadas — TODO
con clases base/max-sm o adiciones puras: desktop intacto.

**Lo grave que apareció (y se arregló):**
- **En móvil NO existía cerrar sesión ni cambiar de empresa**: el drawer nunca
  montaba `PieUsuario` ni el selector de org (solo estaban en el sidebar
  desktop). Ahora el drawer trae el selector «Tus empresas» en línea (nuevo
  `OpcionesOrg` compartido con desktop) y el pie de usuario con logout.
- **La lista de licitaciones cortaba Modalidad y Estado**: tabla con columnas
  fijas (400px+) dentro de `overflow-hidden` → clipaba sin scroll. Ahora
  `overflow-x-auto` + Modalidad oculta bajo md (patrón de la bandeja). Igual
  el buscador de precios (columna Precio clipada).
- **Los 8 tabs de Configuración se desbordaban** sin scroll → carrusel
  horizontal (`overflow-x-auto`, también en precios por defensa).

**Lo demás del drawer:** Escape cierra; scroll del body bloqueado mientras
está abierto; el acordeón «Estados» ahora responde (el onToggle era un no-op);
targets táctiles a ~44px (prop `tactil` en ItemNav/CuerpoNav — desktop
conserva su densidad); animación `slide-in-left` nueva (entraba desde el lado
contrario); `role="dialog"`; ancho 280px con `max-w-[85vw]`; hamburguesa y X
a 40px. Avisos (toasts) suben a z-60 (empataban con el drawer).

**Cortes menores:** alta de entidad (input w-64 fijo desbordaba → flex-wrap +
max-w-full); moneda/monto del alta de orden (grid-cols-3 → 2/sm:3); cierre
del proceso (datetime w-48 → w-full sm:w-48); filtros de bitácora con wrap;
botón primario de la Bid Room estirado en móvil (max-sm:flex-1); input del
buscador global a 16px en móvil (evita el auto-zoom de iOS).

**Sin tocar:** cotizador en móvil queda con scroll horizontal (usable; una
vista de tarjetas por línea sería v2), LineaTiempo hace wrap (funciona).

**Verificado:** tsc, eslint, 94/94 vitest. Pendiente Pablo: probar en su
teléfono (menú → cambiar empresa/cerrar sesión, lista de licitaciones,
Configuración, generar desde la Bid Room).

---

## 2026-07-22 (4) — Sistema de feedback: cada clic responde algo

Pablo: «le di clic a algo y está cargando, no sé qué» — y pasaba en cualquier
acción. Auditoría con agentes: de ~95 acciones del sistema, 34 sin señal de
espera, ~40 sin confirmación, 22 con fallo silencioso (órdenes fingía éxito),
6 spinners potencialmente infinitos, 0 loading.tsx, navegación sin feedback.
Se construyó el sistema completo (docs/sistema-ui.md §carga es la referencia):

- **Fundación** (`src/lib/`): `useAccion()` — el correr() canónico con clave
  POR ACCIÓN (se acabó el panel entero deshabilitado), anti doble-clic, error
  siempre visible (aviso por defecto, `errorInline` para forms). `avisos.ts` +
  `<Avisos/>` — toasts propios sin librerías (ok 2.5 s, error 7 s cerrable).
  `fetchLargo()` — tope de tiempo obligatorio en llamadas largas.
  En ui.tsx: `IndicadorGuardado` (canónico — antes 5 copias), `MicroGuardado`
  (check junto al campo editado), `Boton cargando`, `Esqueleto(Pagina)`.
- **Navegación**: `loading.tsx` general de (app) + siluetas de ficha para
  orden/[id], licitaciones/[id], entidades/[id] (fallback INSTANTÁNEO al
  clicar — era el ofensor nº1: pantalla congelada en cada navegación) +
  spinner con retardo 150 ms en el NavLink clicado (useLinkStatus).
- **Licitaciones/entidades**: cotizador con clave por línea y micro-check en
  el número (8 campos guardaban mudos); requisitos con «Subiendo…» en el
  clip y estado por fila; DatosProceso/FichaEntidad/EntidadesEditor/
  PerfilEmpresa/SubsanacionPanel migrados al patrón canónico.
- **Órdenes — optimista honesto** (agente): las ~20 actions devuelven ahora
  `string|null`; todos los controles optimistas hacen ROLLBACK + aviso si el
  servidor falla (antes la UI mentía); los adjuntos ya no quedan «subiendo…»
  eternos. El happy path no cambió (misma velocidad).
- **Esperas largas**: generar paquete/subsanación, vista previa de plantillas
  y OCR con `fetchLargo` + catch visible; el botón del OCR ganó su spinner.

**Decisiones**: sin librerías (toasts y skeletons propios, regla de la casa);
`unstable_instant`/Cache Components NO — exige otra arquitectura de datos;
`loading.tsx` es el camino correcto con páginas force-dynamic. Indicador con
retardo (150 ms nav / sin indicador <300 ms en autosave) para no parpadear.

**Verificado**: tsc, eslint (solo warnings preexistentes), 94/94 vitest.
**Pendiente Pablo**: probar en vivo (navegar, cotizador, requisitos, una
acción de orden sin red para ver el rollback+aviso) y mergear el PR #18.

---

## 2026-07-22 (3) — F.040: los campos «borrados» eran un bug de recorte de LibreOffice

Pablo reportó que el F.040 salía con los campos vacíos en PDF. Investigación
con A/B reales contra el Gotenberg del VPS (el docx SIEMPRE estuvo bien —
Word lo abre perfecto; era solo el PDF):

- **Causa raíz**: el `<w:sdt>` (content control del nombre de la entidad) que
  quedaba del original + una imagen inline en el tope del cuerpo disparan un
  bug de RECORTE en LibreOffice: pinta la imagen pero descarta el texto de la
  primera página (título y tabla del representante salían en blanco; los
  datos SÍ estaban en la capa de texto del PDF). **El original de la DGII,
  convertido tal cual, rompe igual** — no lo causó el taggeo.
- **Arreglo estructural en la plantilla**: el logo vive ahora en una tabla
  1×1 sin bordes (las imágenes dentro de celdas no disparan el bug — la firma
  lo probaba) y el sdt del nombre quedó desenvuelto (párrafo normal).
  Verificado E2E contra Gotenberg con el logo real (JPG) de la ONDP: página 1
  completa — logo, título, tabla del representante llena, firma.
- **De paso, higiene OPC**: el módulo free de imágenes guarda TODO como .png
  aunque el buffer sea JPEG. `corregirExtensionesDeMedia()` en generador.ts
  renombra la media a su formato real (magia de bytes: png/jpeg/gif/webp) y
  re-apunta relaciones y content-types tras cada render.
- Los demás formularios (F.033/034/042/047) no sufren el bug: su logo va
  dentro de un textbox. Verificados los PDF reales de hoy: perfectos (F.042
  ya sale con firma y sello; quedan en página 2 porque el formulario termina
  al borde — aceptable).
- 94 tests (2 nuevos: media renombrada + guardia de «sin content controls»).

**Lección**: «se ve bien en Word» no garantiza el PDF — validar SIEMPRE la
conversión LibreOffice con contenido real. Los sdt de Word son veneno para
LibreOffice cuando conviven con imágenes.

---

## 2026-07-22 (2) — Logos en TODOS los formularios, F.042 firmado, y «Generar este»

Pablo reportó 4 cosas de una vez. Diagnóstico y qué se hizo:

- **«Vercel está por detrás»** — falso ya: PR #15 y #16 se mergearon (el 16 hoy
  9:09 AM) y el deploy de main salió en verde. Lo único fuera era el fix de
  acentos del RNC (va en el PR de hoy). **«Falta la parte de PDF»**: el código
  está; `pdfDisponible()` exige GOTENBERG_URL **y** GOTENBERG_TOKEN en el
  runtime — si el botón dice solo «Generar paquete» (sin «PDF»), es que a la
  función no le llegan las DOS variables en el entorno Production. No se pudo
  verificar desde fuera (el middleware manda a /login antes del 501).
- **Logos en los formularios**: TODOS los SNCC oficiales traen el recuadro
  «Logo de la dependencia gubernamental», no solo el F.040. Cirugía XML sobre
  los 4 tpl restantes: F.033 (1 recuadro), F.034 (2 — una por página), F.042
  (2), F.047 (1) → `{%logo_institucion}` centrado en el lugar del sdt con la
  imagen en blanco. Sin logo cargado salen igual que siempre.
- **F.042 sin firma ni sello**: el formulario oficial TERMINA en el punto 6,
  no trae zona de firma. Se le añadió al pie el bloque centrado
  `{%firma} {%sello}` (mismo patrón del F.040).
- **Generar UN solo formulario**: `?solo=<código>` en /generar — baja directo
  el docx/pdf sin ZIP, sin gate (un formulario no es el paquete), y en
  segundo plano lo archiva y deja el requisito en «listo». En la Bid Room el
  chip «Se genera aquí» ahora es el botón **«Generar este»** (spinner mientras
  corre; PDF si el convertidor está configurado). El route ganó el helper
  `generarUno` (cascada completa) que usan el paquete y el suelto por igual.
- **Huella motor v5** (cambió cómo se imprimen los documentos).

**Verificado:** tsc, eslint, 92/92 vitest (3 nuevos), textutil OK sobre las 4
plantillas parchadas y sobre un F.042 rendido con firma+sello+logo.

**Pendiente Pablo:** revisar en Vercel → Settings → Environment Variables que
GOTENBERG_URL y GOTENBERG_TOKEN existan AMBAS marcadas para Production (y
redeploy si hubo que tocarlas); mergear el PR nuevo; subir logos de entidades.

---

## 2026-07-22 — Entidades: RNC autollenado desde el padrón de la DGII

**Hecho:** al crear una entidad, el sistema consulta el padrón de la DGII
(API pública `rnc.megaplus.com.do`, sin llave) y completa el RNC solo:

- **`src/lib/rnc.ts`** (solo servidor): `consultarPorRnc` / `buscarPorNombre` con
  timeout de 6 s y best-effort (si el servicio se cae, la app sigue igual);
  helpers puros testeables `extraerRnc` (¿escribieron un RNC de 9 dígitos o una
  cédula de 11, con guiones/puntos?) y `elegirCoincidencia` (exacta normalizada
  por razón social o nombre comercial; un único candidato también vale; con
  varios ambiguos no elige — mejor sin RNC que con el RNC de otro).
- **`crearEntidadAction`**: acepta nombre **o RNC** en el mismo campo. Con RNC →
  trae la razón social oficial de la DGII y crea con ambos (si el RNC no existe,
  error claro). Con nombre → crea y busca el RNC; si lo encuentra lo guarda y
  queda **evento en la bitácora de la entidad** («RNC … tomado del padrón de la
  DGII»). El chequeo de duplicados corre sobre el nombre final (el oficial).
- **Ficha de entidad**: botón de lupa junto al campo RNC (solo si está vacío) →
  `buscarRncEntidadAction` busca por el nombre y lo completa; mensajes distintos
  para «hay varias» vs «no aparece».
- Placeholder de «Nueva entidad» ahora dice «Nombre o RNC de la entidad».

**Decisión no obvia:** la razón social se guarda tal cual DGII (MAYÚSCULAS) al
crear por RNC — regla de fidelidad con el dato oficial; se puede editar después.

**Verificado:** tsc, eslint, 89/89 vitest (7 nuevos en `rnc.test.ts`), API real
probada (Banco Central 401-00755-1, Ministerio de Turismo 401-03681-9).

**Fix del mismo día (Pablo lo cazó en vivo):** la búsqueda por nombre fallaba si
el nombre llevaba acentos — la DGII guarda sin acentos y su búsqueda es literal
(«Educación» → 404, «educacion» → encuentra). Ahora `buscarPorNombre` pliega el
nombre con `normalizarEntidad` antes de consultar.

**Pendiente:** probar en la app con entidades reales; si algún día el servicio
megaplus muere, cambiar BASE en `src/lib/rnc.ts` por otro espejo del padrón.

---

## 2026-07-21 — F.040 Debida Diligencia: nuevo formulario del sistema con LOGO de la entidad

**Hecho:** Pablo trajo el SNCP-PROV-F-040 (debida diligencia y conflicto de interés)
y pidió agregarlo «oficialmente» — con el detalle de que arriba lleva el logo de cada
institución contratante. Se armó completo:

- **Plantilla taggeada** `plantillas/dgcp/SNCC_F040_Debida_Diligencia-tpl.docx`
  construida por cirugía XML sobre el original (que queda de referencia): el content
  control «Logo de la institución contratante» → tag `{%logo_institucion}`; el
  «[Insertar nombre...]» del título y la «(INSTITUCIÓN CONTRATANTE)» de la cláusula
  → `{entidad_nombre}` (quitando el ROJO de placeholder que traía la DGCP); datos de
  empresa/representante en sus celdas; `{%firma} {%sello}` sobre la línea de firma.
- **Nuevo tag de imagen** en el motor: `logo_institucion` en `ImagenesFirma`, escala
  proporcional a caja de 85×85 px (la caja de ~2.2 cm del formato). El route lo baja
  de `institucion.logo_url` (el logo que ya se sube en la ficha de entidad). Sin logo
  cargado, el espacio queda en blanco — igual que firma/sello.
- **Autollenado del historial**: la tabla «procedimientos adjudicados previamente» se
  llena sola con los procesos en estado `adjudicado` de la org (código, entidad,
  objeto, fecha) vía fila-bucle `{#adjudicados}`. Con historial vacío la fila
  desaparece limpia. El dato viaja como `extra` del route al generador (por eso
  `extra` pasó de `Record<string,string>` a `Record<string,unknown>`).
- `GENERABLES["SNCC.F.040"]` + entrada en el checklist estándar (legal, subsanable,
  **opcional** — no todos los pliegos lo piden). Por ser del sistema, ya admite
  variantes por entidad con la cascada de siempre.
- **Huella motor v4**: incluye la ruta del logo institucional y el historial
  adjudicado — cambiar el logo de la entidad o ganar un proceso regenera el paquete.
- Las 7 tablas declarativas restantes (directivos, accionistas, empleados, familiares,
  conflictos, empresas relacionadas) quedan en blanco a propósito: no capturamos esos
  datos aún. Candidatas a una futura sección en Configuración → Empresa.

**Decisión no obvia:** el código interno es `SNCC.F.040` (consistente con la familia
F.033/034/042) aunque el documento se autodenomina SNCP-PROV-F-040 (versión 2024).

3 tests nuevos (82 en total). Pendiente de Pablo: subir logos a las entidades y
probar generando un paquete con el F.040 en el checklist.

## 2026-07-21 — Cotizador: reordenar ARRASTRANDO (las flechas duraron una tarde)

**Hecho:** Pablo: «el sistema que quiero tiene que ser arrastrado». Las flechas ▲▼
se reemplazan por **drag & drop nativo** (HTML5, sin librerías): asa ⋮⋮ junto al
número (aparece al pasar el mouse), la fila viaja como imagen de arrastre, el
destino se resalta y al soltar el orden queda al instante (optimista) mientras
`reordenarItems` persiste orden_indice secuencial — un drop puede saltar varias
posiciones, por eso la mutación recibe la lista completa de ids. Las dos sub-filas
de cada línea aceptan el drop. Sigue: orden en pantalla = orden del F.033; el #
del pliego no cambia. moverItem (flechas) eliminado.

---

## 2026-07-21 — Cotizador: reordenar líneas y «Agregar línea» al pie

**Hecho:** quejas concretas de Pablo: no se puede mover una línea de posición, y
para agregar otra hay que subir al «+» de la cabecera. Dos arreglos estilo Odoo:

- **Flechas ▲▼ por fila** (aparecen al pasar el mouse, junto al #): `moverItem`
  reescribe `orden_indice` SECUENCIAL para todo el proceso (normaliza duplicados
  heredados) — el orden en pantalla ES el orden del F.033. El # del pliego no
  cambia (es identidad del pliego, no posición). Bordes deshabilitados.
- **«+ Agregar línea» al pie de la tabla**, donde termina el ojo — el botón de
  la cabecera se queda.

Ojo operativo: la laptop anda con ~17 GB libres y load ~5 — eslint/vitest
tardaron minutos (Turbopack compactó 66 s su caché). Sugerido liberar disco.

---

## 2026-07-20 — Lista de licitaciones como tabla inteligente

**Hecho:** Pablo: «eso debe tener una tabla dinámica con buscador y todas las
funciones inteligentes». ProcesosLista rehecha (patrón del catálogo de entidades):

- **Buscador tolerante** (`coincideTexto`) sobre código, objeto, ENTIDAD (nombre y
  siglas — el page ahora pasa el mapa institucion_id→entidad), modalidad y estado,
  con contador n/total.
- **Filtros por etapa con conteos**: Todas · En trabajo · Sometidas · Adjudicadas ·
  Perdidas y descartadas (los vacíos no se muestran).
- **Orden por columna** (Cierre/Proceso/Estado, asc/desc con flecha): el cierre
  ordena por el reloj VIVO — la subsanación abierta manda; sin fecha, al final.
- La entidad ahora se VE en cada fila (siglas · objeto). Estado vacío por filtro.
  Cabecera ordenable definida fuera del padre (la regla de la casa me la recordó
  el propio eslint).

---

## 2026-07-20 — Estados de licitación con distinción visual (mapa único)

**Hecho:** Pablo: «no hay distinción en cualquier estado de la licitación». La lista
pintaba los 10 estados con un mismo chip gris; LineaTiempo sí distinguía pero con
clases hardcodeadas. Nuevo `ESTADO_LIC_CHIP` en tipos.ts (única fuente, tonos -soft
de la casa): trabajo activo neutro con punto gris (captura/calificación/costeo/
armado) · **listo** primary · **sometido** primary con punto HUECO (en manos de la
entidad, esperando) · **subsanación** warn · **adjudicado** ok · **perdido** danger ·
**descartado** apagado. ProcesosLista usa chip+punto; LineaTiempo lee del mismo mapa.

---

## 2026-07-20 — La Bid Room resuelve plantillas con la MISMA cascada que el generador

**Hecho:** Pablo agregó COMPROMISO-ETICO al proceso de la SIE y «no se generaba».
Diagnóstico con la base: existen DOS plantillas con ese código — la variante de
MITUR (lista ✓) y la genérica (borrador, sin taggear). Para la SIE la cascada no
tiene nada usable → «¡FALTA!» en el índice. Pero la Bid Room mostraba «Se genera
aquí» porque miraba las plantillas listas de TODA la org sin cascada por entidad
(el gate del cliente y el del servidor divergían). Arreglo: `[id]/page.tsx` aplica
`resolverPlantillas(listas, institucion_id del proceso)` antes de pasar
plantillasOrg — la pantalla y el generador ahora dicen lo mismo. Para su caso:
publicar la genérica de COMPROMISO-ETICO (o quitar el requisito duplicado — el
COMP-ETICO del sistema ya se genera).

---

## 2026-07-20 — «1 PDF por sobre»: el paquete unido para subir 2-3 archivos, no 15

**Hecho:** Pablo: «¿hay forma de que me des los PDF unidos, una opción por sobre?».
Casilla **«1 PDF por sobre»** junto a Generar (marcada por defecto, solo con
Gotenberg configurado): el ZIP trae `Sobre_A.pdf` y `Sobre_B.pdf` con TODOS los
documentos unidos en el orden del índice (la subsanación, un solo
`Subsanacion_<código>.pdf`). Piezas:

- `unirPdfs()` en pdf.ts vía **Gotenberg `/forms/pdfengines/merge`** (el VPS ya
  estaba; cero dependencias nuevas). El orden se garantiza con nombres 001.pdf….
- Al unir, las **imágenes adjuntas también se convierten** a PDF (LibreOffice las
  pagina); si algo no se puede convertir/unir viaja suelto y el índice lo declara
  («suelto: …», «no se pudieron unir — van sueltos»). La unión fallida degrada a
  sueltos: nunca se pierde un documento.
- Huella con `unir` + zip `_pdf_unido.zip` (el listado de descargas lo etiqueta
  «PDF unido»). Los documentos sueltos de cada requisito se siguen subiendo igual.

---

## 2026-07-20 — Nombres de archivo ASCII puro en el paquete (los portales los rechazan)

**Hecho:** Pablo no podía subir los archivos generados: los nombres dentro del ZIP
llevaban espacios, acentos y el guion largo («Sobre A/01 SNCC.F.033 — Oferta
Económica.pdf»). `limpio()` ahora normaliza a ASCII puro — NFD sin diacríticos
(ñ→n), todo lo que no sea [A-Za-z0-9_-] pasa a "_", colapsado y recortado:
`Sobre_A/01_SNCC_F_033_Oferta_Economica.pdf`, `00_INDICE.txt`. Los documentos
sueltos ya salían limpios. Motor de render → v3 (invalida ZIP reusados con los
nombres viejos). Probado con casos reales (Declaración jurada, ñ, ¡!, &).

---

## 2026-07-20 — El F.033 imprime LO OFERTADO (marca + modelo — descripción)

**Hecho:** pregunta de Pablo: si pego la spec del pliego y abajo pongo mi Tablet
Samsung, ¿cuál sale en el formulario? Salía SOLO el campo descripción (sin marca ni
modelo), y con producto incompleto caía a la spec del pliego sin avisar. Dos cambios:

- `construirDatos`: la línea económica imprime **«Marca Modelo — Descripción»**
  cuando el producto está completo; la spec del pliego sigue de respaldo. 2 tests
  de regresión sobre el expediente realista del contrato.
- **Aviso en el cotizador**: chip «saldrá la spec del pliego» en la línea mientras
  falte marca, modelo o descripción — antes te enterabas viendo el PDF.
- **`motor: 2` en la huella**: subir la versión del motor de render invalida los
  ZIP reusados cuando cambia CÓMO se imprime (no solo qué datos) — antes un cambio
  así seguía sirviendo el paquete viejo hasta que el contenido cambiara.

---

## 2026-07-19 — Bid Room rediseñada: ficha con riel (auditoría UI/UX de 12 fallos)

**Hecho:** Pablo: «una sola columna, no aprovecha espacios, múltiples fallos». Un
agente auditor levantó 12 fallos (F1-F12) — el central: la Bid Room estaba declarada
como "ficha con riel" en docs/sistema-ui.md pero renderizaba UNA columna de 1200px,
con el estado del expediente (gate, total, paquetes) enterrado al fondo. Rediseño:

- **CabeceraPagina** (volver, código como título, entidad·modalidad·objeto·cierre)
  con las ACCIONES arriba: chip de días + Generar paquete PDF + Word. LineaTiempo
  en su propio panel debajo.
- **DisposicionFicha**: principal = Proceso → Requisitos → Ítems (→ Subsanación);
  **riel sticky** = tarjeta Subsanación en curso (solo abierta — su reloj y SU botón
  primario; el paquete completo baja a ghost mientras tanto), tarjeta Expediente
  (gate clicable, ítems sin cotizar, mini-tabla de totales, Validar, resultado,
  reusado, paquetes generados con descarga) y aviso de empresa/firmantes.
- **Eliminados**: la barra sticky de píldoras (chocaba con las de LineaTiempo que
  SÍ mutan estado — slip de Norman), el plegado por secciones con localStorage
  global (F11), el scroll-spy, y la doble cabecera de las 5 secciones (~150px).
- **Subsanación bajo demanda** (F6): la sección solo se monta con subsanación
  registrada o proceso sometido.
- **DatosProceso** con anchos por contenido (F8): objeto/entidad flexibles; cierre,
  modalidad, plazo, tasa y margen a su medida.
- Remates (F9-F10): vacío del cotizador con CTA «Primera línea», «Agregar N» del
  checklist también arriba, borde de botón al toggle subsanable, papelera separada.

---

## 2026-07-19 — El ZIP responde ya (archivo en 2.º plano) + descargas directas

**Hecho:** tras paralelizar, la generación seguía en ~100 s. El culpable real:
**el ZIP pesa 20 MB** y se subía a storage ANTES de responder — con el ancho de
subida de Pablo, ahí se iban los minutos (bandwidth, no latencia). Dos piezas:

- **`after()` de next/server**: el ZIP baja al navegador de inmediato; el
  respaldo (ZIP + documentos sueltos + fila de lic_paquete) se sube en segundo
  plano. La fila entra al FINAL: si el respaldo falla, la próxima generación no
  encuentra la huella y simplemente regenera (nunca reusa un ZIP fantasma).
- **«Paquetes generados — descarga directa»** en la sección Paquete: las últimas
  5 versiones (v, PDF/Word, fecha) con botón Descargar vía URL firmada — la
  respuesta a «¿tengo que volver a generar para descargar?»: NO. Y aunque le den
  a Generar de nuevo sin cambios, la huella devuelve el ZIP guardado al instante.

---

## 2026-07-19 — Generación 10× más rápida y el PDF como botón principal

**Hecho:** Pablo depuró su proceso CEIZTUR: «no la hizo en PDF sino en Word y duró
más de 3 minutos». Dos causas, dos arreglos:

- **Salió Word porque el botón primario generaba Word.** Ahora, con Gotenberg
  configurado (`pdfDisponible()` → prop `pdfListo`), el primario es **«Generar
  paquete PDF»** (lo que se presenta) y «Word» queda de secundario editable —
  igual en la subsanación.
- **112 s de app-code para 11 requisitos**: TODO el storage iba EN SERIE
  (3 imágenes + plantillas + ~10 adjuntos + subidas, a segundos por viaje).
  Paralelizado con Promise.all en 4 frentes: imágenes, descarga de plantillas
  de la org (paso 5, ahora con try/catch), prefetch de adjuntos + conversión
  PDF (mapa `adjuntoPorRequisito`; el ensamblado del ZIP queda puro CPU y
  conserva el orden), y subidas (ZIP + documentos + updates). Además esos 112 s
  habrían REVENTADO en Vercel (maxDuration=60) — esto también lo tapa.

---

## 2026-07-19 — Cotizador: modo de ITBIS por línea (estilo Odoo)

**Hecho:** Pablo: «el precio debe tener opciones: ITBIS incluido, más ITBIS, sin
ITBIS». Nueva columna `lic_item.itbis_modo` (migración en prod):

- **+ ITBIS** (default): el precio tecleado es la base; el impuesto se suma.
- **incluido**: el precio YA trae el ITBIS → la base se despeja (÷ 1.18) y se
  muestra bajo el subtotal («base X/u»); el total vuelve al precio tecleado.
- **exento**: sin ITBIS (licencias/intangibles, Decreto 293-11).

El checkbox del cotizador pasó a ser un select de 3 modos. **Clave de diseño**: el
contrato canónico exige `precio_unitario` = base SIN ITBIS, así que el modo se
resuelve en `construirCanonico` (despeja la base con `precioBaseUnitario`) y el
F.033, las letras y el generador NO cambian. `itbis_aplica` queda como columna
derivada (modo ≠ exento), sincronizada en cada patch, para que los payloads
históricos de lic_paquete sigan válidos. 77 tests (4 nuevos de modos).

---

## 2026-07-19 — Selector de entidad con búsqueda tolerante en Nuevo proceso

**Hecho:** Pablo buscaba el «Comité Ejecutor de Infraestructura de Zonas Turísticas» al
crear un proceso y no aparecía. Diagnóstico: la entidad NO existe en su catálogo (23
entidades, cero coincidencias en la base) — el catálogo se construye con lo que la org
registra, no viene precargado con las instituciones del Estado. Pero el `<select>` plano
no dejaba ni buscar ni entender eso. Nuevo `src/components/SelectorEntidad.tsx`
(combobox con `coincideTexto`: filtra al escribir, tolera mayúsculas/acentos/faltas) y
si no hay coincidencia lo dice claro: «No está en tu catálogo — se creará “X” al
guardar» (mismo flujo institucion_nueva de siempre). Adoptado en Nuevo proceso; el
selector de DatosProceso (Bid Room) queda como candidato a adoptarlo después.

---

## 2026-07-19 — «Reemplazar Word»: subir el archivo de la entidad sobre una plantilla

**Hecho:** Pablo creó la variante MITUR pero solo podía *modificar* la copia — no
subirle el Word que la entidad envió. Nueva acción **Reemplazar Word** en dos sitios:
el botón «Word» en cada fila de la lista de plantillas y «Reemplazar Word» en el
editor. Sube el .docx nuevo, limpia las asignaciones (los huecos del documento nuevo
son otros), la plantilla vuelve a borrador y te deja en el editor para arrastrar las
variables. Borra los archivos viejos de storage y lo registra en la bitácora de la
entidad si es variante. Con confirm() antes — se pierde el taggeo anterior a propósito.

---

## 2026-07-19 — SUBSANACIÓN: registrar → marcar → generar el paquete chico

**Hecho:** el flujo completo de subsanación (la entidad pide por correo documentos
faltantes/corregidos tras presentar, con fecha límite corta). Piezas:

- **`lic_subsanacion`** (proceso, fecha_limite, texto del correo, estado
  abierta→enviada→cerrada) + **`lic_requisito.subsanacion_id`** (qué pidieron) +
  tipo `subsanacion` en la bitácora de la entidad. Migración en prod (201).
  Una sola subsanación viva por proceso.
- **Bid Room**: sección nueva «Subsanación» — registrar (datetime-local + correo
  pegado tal cual), lista de lo pedido con su semáforo, generar (docx/PDF),
  «Marcar enviada» (fecha registrada) y «Cerrar». El chip del reloj
  («subsana 2d») vive en la barra sticky con la urgencia de siempre. En
  2 · Requisitos cada fila gana el botón **«Subsanar»** (marcar lo devuelve a
  pendiente; los errores de generación caen en la sección de subsanación).
- **`/generar?subsanacion=id`**: paquete CHICO solo con lo pedido, SIN sobres,
  índice «SUBSANACIÓN — vence …», zip `subsanacion_*.zip`, huella propia
  (misma idempotencia). Gate distinto: en una subsanación TODO lo pedido es
  obligatorio (no existe "subsanable después" — esto ES el después). Puede ser
  puros adjuntos re-subidos (sin generables) y sale igual.
- **Lista de licitaciones**: si hay subsanación abierta, su reloj MANDA sobre el
  del cierre (chip + etiqueta «subsana»).

**Decisión no obvia:** lo pedido se modela marcando los requisitos existentes
(subsanacion_id), no con una tabla de items aparte — reusa checklist, subida,
plantillas (incl. variantes MITUR) y generación sin duplicar nada.

---

## 2026-07-19 — Variantes también de los formularios del SISTEMA (caso MITUR)

**Hecho:** Pablo tiene formularios que MITUR envió para una subsanación, pero en
Plantillas solo salían los códigos propios de la org — no los 7 del sistema. Dos arreglos:

- **Configuración → Plantillas ahora tiene el bloque «Formularios del sistema»** (desde
  GENERABLES): cada uno con su botón «Variante» — eliges la entidad y subes el Word TAL
  CUAL lo envió esa entidad (nace como borrador con el código del sistema, p. ej.
  SNCC.F.033 + institucion_id, y se taggea en el constructor). Sus variantes cuelgan
  debajo; los códigos del sistema ya no se mezclan con el bloque de la organización.
- **La cascada ahora es completa en la generación**: antes `GENERABLES[codigo]` ganaba
  SIEMPRE — una variante del F.033 jamás habría salido. Ahora la plantilla resuelta
  (variante de la entidad → genérica de la org) gana sobre el formulario del sistema,
  que queda como último recurso. La huella ya lo cubría (incluye la plantilla usada).

**Pendiente de diseño:** flujo de SUBSANACIÓN (la entidad pide por correo documentos
faltantes/corregidos tras presentar). Análisis entregado a Pablo: nueva `lic_subsanacion`
con fecha límite + selección de requisitos afectados + mini-paquete solo con eso.
Sin código todavía — esperando su OK.

---

## 2026-07-18 — Variantes de plantilla por entidad (cascada entidad → org → sistema)

**Hecho:** Pablo: «a veces las entidades tienen su propia versión con pequeños cambios
de los formularios». Solución tipo ERP: una plantilla puede ser **genérica** de la org
o **variante de una entidad** (`lic_plantilla.institucion_id`, unicidad partida en dos
índices parciales — migración aplicada a prod, 201). Piezas:

- **Cascada al generar** (`resolverPlantillas`, pura, 5 tests): para cada código gana
  la variante de la entidad del proceso; si no hay, la genérica; si no, el sistema.
  El usuario no configura nada por proceso.
- **«Variante para una entidad…»** en Configuración → Plantillas: duplica la plantilla
  YA construida (archivos en storage + asignaciones + variables) asignada a la entidad
  — solo se edita lo que esa entidad cambió. Las variantes cuelgan agrupadas bajo su
  genérica con la etiqueta de la entidad; el editor muestra el badge «Variante · X».
- **Ficha de la entidad**: riel «Formularios propios (n)» + eventos tipo `plantilla`
  en su bitácora (crear/eliminar variante quedan escritos).
- **La huella del paquete ahora incluye qué plantilla exacta respondió cada código**
  (id + updated_at). Esto además tapa un hueco previo: editar/republicar una plantilla
  no invalidaba el ZIP reusado. Efecto: una regeneración única tras el deploy.

**Decisión no obvia:** la variante comparte el `codigo` del requisito — el checklist no
cambia; solo cambia *cuál archivo* responde. Si solo existe la variante (sin genérica),
responde únicamente a su entidad. 73 tests.

**Pendiente:** PR a main sigue abierto (con las env de Gotenberg en Vercel antes).

---

## 2026-07-17 — Búsqueda tolerante en toda la app (regla permanente)

**Hecho:** Pablo buscó «instituto» y no encontró «Instituto…» (en uno de los buscadores
viejos, sin normalizar). Su regla, ahora permanente: *el usuario no sabe cómo está creado
el nombre* — mayúsculas, acentos y faltas ortográficas no pueden romper una búsqueda.
Nuevo `src/lib/buscar-texto.ts` (`coincideTexto`): pliega mayúsculas/acentos, tolera 1-2
letras de error según el largo (Levenshtein con banda) y acepta prefijos a medio teclear.
Aplicado a los 5 buscadores en memoria (entidades, bandeja, actividad, documentos,
bitácora de orden); el Cmd+K global ya usaba unaccent en SQL. «insituto» → Instituto ✓.
68 tests. También: buscador nuevo en /entidades (tabla filtrable con contador).

---

## 2026-07-17 — Cartas timbradas: el logo de la empresa encabeza las cartas

**Hecho:** Pablo pidió que la empresa suba su logo para cartas timbradas. Piezas:

- Tipo **"logo"** en Configuración → Empresa (catálogo TIPOS_DOC_EMPRESA; PNG/JPG, no
  vence) — se sube igual que firma y sello.
- **Membrete** en las 3 cartas propias (CARTA-COND, DJ-ART38, DJ-COLUSION), regeneradas
  con `scripts/generar-cartas-base.py`: logo centrado + «{empresa} · RNC …» + línea de
  contacto en gris pequeño + filete. Sin logo cargado, la carta sale igual (el tag no
  pinta nada) y el timbrado textual queda.
- Motor: `ImagenesFirma.logo`; el logo se escala **proporcional a su tamaño real**
  (parser de dimensiones PNG/JPEG propio — la caja fija deformaba) con tope 190×60 px.
- `/generar` carga firma+sello+logo; la huella de idempotencia ya lo cubre (cambiar el
  logo regenera). Vista previa del constructor lo simula, y **el constructor gana la
  variable "Logo de la empresa"** arrastrable a cualquier plantilla propia.
- Tests: 63 en verde (membrete proporcional 300×120→150×60, carta sin logo intacta) +
  validación externa con textutil.

**Pendiente de verificación de Pablo:** subir el logo real en Configuración → Empresa →
regenerar el paquete → las cartas salen timbradas.

---

## 2026-07-17 — Sistema de página desktop-first (estilo ERP/Odoo)

**Hecho:** Pablo: «parece una app móvil alargada viéndose en desktop» — la acción
evidente al fondo (Generar PDF en la licitación), campos estirados a todo el ancho, sin
sistema. Plan aprobado en plan mode (2 agentes: auditoría + patrones Odoo/ERP) y
ejecutado completo (commits fases 1-3 y 4-5):

- **Primitivas** en ui.tsx: `CabeceraPagina` (título+volver+acciones — la acción
  principal SIEMPRE arriba), `Hoja` (anchos por tipo: form 2xl / feed 3xl / lista 4xl /
  ficha 1200px; las tablas densas siguen full-width) y `DisposicionFicha` (riel sticky
  360px con orden móvil correcto).
- **BidRoom**: Generar paquete/PDF + chip del gate + progreso viven en la barra sticky;
  la sección Paquete queda para Validar y el detalle de errores (y al fallar, salta ahí).
- **FichaEntidad**: sheet capado, bitácora al riel derecho (chatter con scroll interno),
  contactos con anchos según contenido (email 11rem, tel 7rem, ext 3.5rem).
- **Adopción total**: cabecera única en actividad/documentos/licitaciones/entidades/
  orden-nueva/precios/configuración; licitaciones/layout.tsx ELIMINADO (metía un h1
  ajeno encima de la Bid Room).
- **docs/sistema-ui.md**: las reglas para que todo lo futuro siga el sistema.

**Deuda visible:** eslint global marca `set-state-in-effect` preexistente en
BuscadorGlobal y TriageTable (patrón localStorage-tras-montar; mismo caso documentado).

---

## 2026-07-17 — Navegación al nivel de las mejores tools (sin tocar la línea gráfica)

**Hecho:** Pablo pidió mejores menús y jerarquía de información, investigado con dos
agentes (auditoría de la app + patrones de Linear/Notion/Attio). Cambios, mismos tokens
y colores:

- **Sidebar colapsable a rail de iconos** (60px, tooltips, preferencia recordada) — el
  beneficio real es espacio horizontal para las tablas anchas. Extraído a
  `_components/Sidebar.tsx` (client); el layout solo prepara datos serializables.
- **Sección "Estados" plegable** con chevron y contador agregado al plegarse; recordada.
- **Configuración y Equipo a la vista** al pie del sidebar (antes enterrados dentro del
  menú desplegable del usuario).
- **Menú móvil (drawer)**: antes en móvil la navegación NO existía (solo logo + buscar +
  nueva). Ahora hamburguesa → drawer con el nav completo + estados + configuración.
- **Jerarquía Bandeja**: la tabla de órdenes vivas sube; "Actividad reciente" pasa
  después de la mesa de trabajo (era contexto empujando la tarea hacia abajo).
- **Orden [id] en móvil**: el riel (Detalles/Plazos/Documentos/contactos) se intercala
  después del estado y ANTES de ítems/bitácora (antes caía al fondo). En desktop igual
  que siempre (grid explícito col-start/row-start + order).

**Regla aprendida:** grupos de sidebar <3 ítems no se agrupan; el rail exige tooltips e
iconos distinguibles; los KPIs que no filtran son decoración.

---

## 2026-07-17 — Gestión de entidades: ficha completa con bitácora

**Hecho:** herramienta nueva `/entidades` (pedido de Pablo). Se apoya en lo que YA
existía — `institucion` es el catálogo único que enlazan órdenes y licitaciones,
`contacto` ya era polimórfico (suplidor O institución), `grupo` ya existía — y agrega lo
que faltaba:

- **Migración** `supabase_entidades.sql` (aplicada a producción, 201): `institucion` gana
  telefono/logo_url/notas; `contacto` gana extension/notas; tablas nuevas
  `institucion_asignacion` (persona O grupo, check exactly-one, RLS es_miembro) e
  `institucion_evento` (la bitácora: perfil|logo|contacto|asignacion|nota).
- **Lista** `/entidades`: tarjetas con logo, RNC, conteo de órdenes/procesos y asignados.
- **Ficha** `/entidades/[id]`: perfil con autosave + logo subible (storage
  `{org}/entidades/{id}/`, URL firmada 1h para el `<img>`); contactos con cargo, email,
  tel. directo y extensión (autosave por campo, mailto:); asignación por chips toggle a
  personas y grupos; "De esta entidad" (licitaciones y órdenes enlazadas); **bitácora**
  con TODOS los movimientos: cada acción de la ficha se registra sola + se mezclan las
  entradas de bitácora de las órdenes de esa entidad (badge "orden" con link) + notas
  manuales.
- Menú lateral gana "Entidades"; el catálogo de Configuración → Entidades enlaza "Ficha".

**Pendiente de verificación de Pablo:** entrar a /entidades, subir un logo, asignarse
una entidad, crear un contacto con extensión y ver la bitácora moverse.

---

## 2026-07-17 — Sello cazado, espera amigable y paquetes que no se regeneran en vano

**El sello del F.033 (y las cartas sin timbrar) — CAZADO.** No era la imagen ni la
plantilla: docxtemplater-image-module-free solo renderiza UN tag de imagen por run.
Todas las plantillas tienen `{%firma} {%sello}` en el mismo run → la firma salía y el
sello se consumía sin pintar nada. Arreglo en el motor (`separarTagsDeImagen` en
generador.ts): antes de rellenar, cada tag de imagen se aísla en su propio run
conservando el formato — cubre las plantillas del sistema Y las del constructor, en
document.xml, headers y footers. Tests contra el F.033 real y las 3 cartas (firma+sello
= 2 dibujos nuevos cada una).

**Espera amigable al generar:** la generación tarda (Gotenberg, adjuntos); ahora el
botón muestra pasos en vivo («Rellenando los formularios…», «Convirtiendo a PDF…»,
«Armando los sobres…») con spinner y el aviso de que el ZIP baja solo. Los pasos avanzan
con reloj — el orden es el real aunque el servidor no reporte progreso.

**Idempotencia de verdad:** `/generar` calcula una huella sha256 de TODO lo que cambia
el resultado (expediente sin meta — la versión sube sola —, adjuntos, datos capturados,
firma/sello, formato) y si ya existe un lic_paquete con esa huella devuelve su ZIP de
storage al instante (header `X-Paquete-Reusado`). La Bid Room lo dice en verde y ofrece
«Generar de nuevo de todos modos» (`?regenerar=1`) — útil p. ej. para refrescar la fecha
de las cartas, que no entra en la huella a propósito.

**Pendiente de verificación de Pablo:** regenerar su paquete real → el F.033 y las 3
cartas deben salir con firma Y sello; segunda descarga sin cambios = instantánea.

---

## 2026-07-17 — El paquete es ahora el EXPEDIENTE COMPLETO por sobres

**Hecho:** Pablo reportó que el ZIP «solo está generando al azar» — llevaba únicamente
los formularios que el motor genera; lo subido a mano y lo de Empresa quedaban fuera.
Ahora `/generar` arma el expediente presentable:

- **Todos los requisitos marcados** salen con su archivo: los `genera` se rellenan como
  siempre; los `sube` anexan lo subido al requisito; los `empresa` anexan el documento
  enlazado de Configuración → Empresa.
- **Ordenado por sobre**: carpetas `Sobre A` (legal/financiera/técnica/otros) y
  `Sobre B` (económica), archivos numerados `NN CODIGO — Nombre.ext`.
- **`00 INDICE.txt`**: qué contiene cada sobre y de dónde salió cada archivo; lo
  verificado en línea (DGII/TSS/RPE) se declara sin archivo, y lo pendiente sale como
  «¡FALTA!» + lista final — nada desaparece en silencio.
- En el paquete PDF los adjuntos Word también se convierten vía Gotenberg; PDFs e
  imágenes viajan tal cual.

**Pendiente de verificación de Pablo:** generar el paquete de su proceso real y revisar
que el ZIP traiga los sobres con lo subido + lo de Empresa + lo generado y el índice.

---

## 2026-07-16 — Bid Room: una sola página con secciones plegables

**Hecho:** Pablo reportó que la Bid Room era confusa — las 4 estaciones eran pestañas
excluyentes y para comparar cualquier dato había que ir y volver. Rediseño (commits
`7a37246` + `dc71856`):

- **Una sola página**: Proceso → Requisitos → Ítems → Paquete apiladas en orden de
  trabajo; se cotiza mirando el pliego sin cambiar de vista.
- **Barra sticky** con el estado vivo de cada sección (críticos en rojo, "N sin cotizar",
  total de la oferta, gate bloqueado/listo); clic = saltar; scroll-spy resalta la actual.
- **Secciones plegables** (pedido explícito): chevron por sección, el estado sigue
  visible aunque esté cerrada, lo plegado se recuerda en localStorage, y saltar desde la
  barra o avanzar la línea de tiempo expande la sección destino antes de desplazarse.

**Decisión no obvia:** la regla nueva `react-hooks/set-state-in-effect` prohíbe el
patrón de "leer localStorage tras montar" (que TriageTable ya usa); se desactivó en esa
línea con justificación — el doble render inicial es deliberado para no romper la
hidratación.

---

## 2026-07-16 — Variables personalizadas: "dominicano" y los datos que se preguntan

**Hecho:** las plantillas del constructor ahora aceptan variables PROPIAS, en dos sabores
(pedido de Pablo: «hay variable por ejemplo dominicano, y personalizados»):

- **Valor fijo** — se define una vez en la plantilla ("Nacionalidad" = "dominicano") y
  sale igual en todos los procesos.
- **Se pregunta al generar** — se define sin valor; cada proceso captura el suyo en el
  requisito (2 · Requisitos muestra un mini-form con autosave; el campo vacío marca
  "— falta" en ámbar). Los valores viven en `lic_requisito.datos` (jsonb).

Piezas: migración aplicada a producción (`lic_plantilla.variables_personalizadas` jsonb +
`lic_requisito.datos` jsonb); el editor gana la sección "De esta plantilla" (crear con
etiqueta + valor fijo opcional, chips arrastrables con badge fija/se pregunta, quitar
limpia sus asignaciones); `aplicarAsignaciones` acepta `clavesExtra`; la vista previa
rellena con el valor fijo o `[Etiqueta]`; `/generar` mezcla `construirDatos` + fijos +
capturados y devuelve **422 con la lista** si falta un dato que se pregunta (el Bid Room
ya la pintaba). Test nuevo de ida y vuelta con clave personalizada (56 en verde).

**Decisión no obvia:** la clave se deriva de la etiqueta (slug) y se prefija `x_` si
choca con una variable del sistema — el usuario nunca teclea claves.

**Pendiente de verificación de Pablo:** crear en el editor una variable fija
("Nacionalidad" = dominicano) y una que se pregunta, arrastrarlas, publicar, y en un
proceso completar el dato en el requisito → generar el paquete.

---

## 2026-07-16 — Constructor Fase 2: las plantillas propias entran al paquete

**Hecho:** el círculo cerrado. Los requisitos cuyo código coincide con una plantilla
"lista" del constructor se generan en el paquete junto a los 7 del sistema:

- La ruta `/generar` resuelve cada requisito contra GENERABLES ∪ `lic_plantilla` (lista):
  las del sistema salen del repo, las de la org se descargan de storage y se rellenan con
  el mismo `construirDatos` + firma/sello.
- El **gate** reconoce las plantillas propias: un requisito crítico cuyo documento genera
  el propio botón no bloquea.
- El **picker del checklist** gana el grupo "Tus plantillas" (con chip "Se genera"), y
  `crearRequisitosLote` crea el requisito desde la plantilla (subsanable por defecto,
  firma GG, origen generado). Las filas muestran la vía "Se genera aquí".

**Pendiente de verificación de Pablo:** subir una plantilla real en el constructor,
taggearla, publicarla, agregarla a un proceso por el checklist y generar el paquete — su
documento debe salir en el ZIP con los datos del expediente.

---

## 2026-07-16 — Constructor de plantillas, Fase 1: taggear sin código

**Contexto:** Pablo pidió que el usuario suba un Word, arrastre variables y la plantilla
quede reutilizable — sin código. Es la interfaz de lo que hice a mano con las plantillas
DGCP.

**Hecho:**

- Tabla `lic_plantilla` (org, código→requisito, original + tpl en storage, asignaciones
  jsonb, borrador/lista) — migración aplicada en producción.
- `variables.ts`: el catálogo de 24 variables (proceso/empresa/firmante/económico/
  imágenes) — fuente única para fichas, ejemplos y validación.
- `plantillas.ts`: **el motor** — `analizarDocx` (párrafos con conteo de profundidad —
  los cuadros de texto anidan w:p — y detección de huecos: subrayados, [instrucciones],
  líneas de puntos, controles, tags ya escritos) y `aplicarAsignaciones` (el port a TS del
  reemplazo quirúrgico sobre runs de taggear-plantillas.py, por posición exacta, con
  limpieza de formato y los seguros de LibreOffice: xmlns de dibujo, content-types,
  rels). **8 tests dedicados**, incluyendo tramos que cruzan runs y la ida-y-vuelta con
  docxtemplater.
- UI en Configuración → Plantillas: lista + editor de dos paneles — documento con huecos
  resaltados como zonas de soltar (drag & drop nativo, o clic-hueco + clic-ficha),
  fichas por grupo con ejemplo, autosave, vista previa en PDF real (Gotenberg) con datos
  de ejemplo y firma/sello de muestra, y "Guardar y publicar" (aplica, sube el tpl,
  estado lista).

**Pendiente (Fase 2):** enchufar a la generación — que los requisitos cuyo código coincida
con una plantilla "lista" de la org se generen en el paquete junto a los 7 del sistema.

---

## 2026-07-16 — Fase 4c: los 7 documentos "se genera aquí", generándose

**Contexto:** Pablo probó "Generar paquete" (funcionó — 3 Word) y pidió el resto de los
requisitos marcados como generables, más el plan de firma y sello.

**Hecho:**

- **Compromiso Ético oficial** descargado de la DGCP y taggeado (17 espacios en orden fijo
  → reemplazo secuencial; el subrayado de la firma se queda).
- **Cartas propias construidas desde cero** (`scripts/generar-cartas-base.py` →
  `plantillas/cartas/`): Declaración jurada art. 38 Ley 47-25, Aceptación de condiciones,
  Declaración de no colusión. Son documentos nuestros: sin regla de fidelidad, formato de
  carta formal.
- Generador ampliado a 7 GENERABLES (con carpeta dgcp/cartas), datos nuevos (cédula del
  firmante, día/mes/año en letras, ciudad/provincia), gate y tracing de Vercel al día.
- Smoke: las 8 plantillas rellenan y pasan textutil. 45 tests.

**Plan de firma y sello (siguiente corte):** (1) subir imagen de firma y sello en
Configuración → Empresa (tipos nuevos en documento_empresa; lic_firmante ya tiene las FKs);
(2) incrustar las imágenes EN EL DOCX al generar (módulo libre de imágenes de
docxtemplater, JS puro, corre en Vercel) sobre tags {%firma}/{%sello} en los bloques de
firma — la posición la resuelve Word, no coordenadas de PDF; (3) PDF vía Gotenberg
(contenedor, ~US$5/mes); interim: exportar a PDF desde Word. La "firma en todas las
páginas + foliado" que piden algunos pliegos = post-proceso del PDF con pdf-lib.

---

## 2026-07-16 — Fase 4b: "Generar paquete" vivo — del expediente al ZIP

**Hecho:** el ciclo completo. `src/lib/licitaciones/letras.ts` (monto en letras es-DO,
implementación propia — ruta crítica legal, con 22 tests incluyendo apócopes VEINTIÚN/UN y
el redondeo del monto completo) · `generador.ts` (canónico → datos → docxtemplater →
.docx; el mapper formatea, la plantilla no calcula) · `GET /api/licitaciones/{id}/generar`:
valida el expediente (422 con faltantes), aplica **EL GATE como bloqueo duro** (409 si hay
NO subsanables pendientes — sin contar F.033/034/042, que son lo que la generación
produce), rellena, sube cada .docx y el ZIP a storage, marca los requisitos generados como
listos con su archivo, registra `lic_paquete` (payload + hash: idempotencia) y baja el ZIP.
Botón "Generar paquete" vivo en la Bid Room (deshabilitado si el gate bloquea; errores
legibles en pantalla). `outputFileTracingIncludes` para que Vercel empaquete las plantillas
(el ENOENT clásico no aparece en dev).

**Pendiente:** prueba end-to-end de Pablo con su expediente real (clic en Generar → abrir
el ZIP). PDF + firma estampada = siguiente corte (Gotenberg + pdf-lib). Cartas propias
(DJ art. 38, aceptación de condiciones) y Compromiso Ético: próxima tanda de plantillas.

---

## 2026-07-16 — Fase 4a: las plantillas DGCP rellenan de verdad (3 bugs de Word cazados)

**Hecho:** plantillas oficiales F.033/034/042/047 descargadas del portal DGCP, taggeadas
con `scripts/taggear-plantillas.py` (reproducible) y verificadas rellenando con
docxtemplater (`scripts/probar-relleno.mjs`). Previews con datos de ejemplo en
~/Downloads/adjudicado-formularios-preview para el ojo de Pablo.

**Tres bugs de "Word no lo abre" — las lecciones importan más que los parches:**

1. **xmlns descartados:** ElementTree solo declara los namespaces USADOS, pero
   `mc:Ignorable` referencia prefijos por nombre (w14, wp14…) → si su declaración
   desaparece, Word marca contenido ilegible. Fix: `restaurar_xmlns()` fusiona en la raíz
   lo que falte.
2. **sdt de bloque → run:** el control "No. EXPEDIENTE" de los encabezados contiene
   párrafos; sustituirlo por un run pelado deja XML bien formado que Word NO abre (error
   duro, en las 4). Fix: detectar el nivel y emitir párrafo con su pPr.
3. **El dato heredaba el ROJO** de las instrucciones originales (y en los membretes
   quedaban los textos guía "Nombre del Capítulo…"). Fix: pasada `limpiar_formato_de_tags`
   (color/cursiva fuera de los runs con marcador) + `TEXTO_GLOBAL` aplicado a headers.

**Lección de proceso:** "XML bien formado" ≠ "Word lo abre". El chequeo estructural
(runs en nivel de bloque, Ignorable ⊆ declarados, placeholders residuales) quedó en el
script, y la validación con un lector independiente (textutil) antes de pedirle a Pablo
que pruebe.

**Sigue (Fase 4b):** cablear "Generar paquete" (expediente → mapper → docx rellenos → ZIP).
Pendiente señalado por Pablo: plantillas para Compromiso Ético (anexo del pliego), DJ
art. 38 y carta de aceptación (cartas propias, se generan desde cero); la Debida
Diligencia es formulario propio de cada entidad (vía "sube").

---

## 2026-07-16 — La Bid Room como línea de tiempo (feedback de Pablo)

**Contexto:** "la primera pantalla debe pedir datos del proceso, todo tiene que ser una
línea de tiempo de licitaciones."

**Hecho:**

- **`LineaTiempo`**: el recorrido del proceso arriba de la Bid Room — captura →
  calificación → costeo → armado → listo → sometido, con subsanación como desvío y los
  terminales (adjudicado/perdido/descartado) como remate. Cada punto es clicable, "Avanzar
  a X" es la acción principal, y tras someter aparecen los botones de resultado.
- **Cuatro estaciones**: 1 · Proceso (datos completos con autosave — objeto, entidad,
  cierre, modalidad, adjudicación, criterio, plazo de pago, overrides de tasa/margen,
  notas), 2 · Pliego, 3 · Cotización, 4 · Paquete (el gate + validar expediente + botón
  "Generar paquete" deshabilitado como adelanto de la Fase 4/5).
- Al cambiar el estado en la línea, la pantalla te lleva a la estación que corresponde
  (captura → Proceso, calificación → Pliego, costeo → Cotización, armado+ → Paquete).

---

## 2026-07-15 — La Bid Room en dos pasos: primero el panorama, después la plata

**Contexto:** feedback de dominio de Pablo: "están mezclando ítems, cotización, catálogo y
prerequisitos — primero elegimos o sabemos qué piden, y con ese panorama hacemos la parte
económica". La máquina de estados ya lo sabía (captura → calificación → costeo) pero la
pantalla lo mezclaba todo en una tarjeta.

**Hecho:** la Bid Room ahora tiene dos pasos con pestañas: **1 · Pliego — qué piden**
(ítems con su spec tal cual + el checklist de requisitos; ni un precio a la vista) y
**2 · Cotización — nuestra oferta** (solo los ítems marcados "ofertamos": producto
ofrecido + precio del catálogo o manual + totales). El paso inicial sale del estado del
proceso (captura/calificación → Pliego; costeo en adelante → Cotización). El ItemsPanel
viejo que mezclaba todo se eliminó; la pestaña de cotización muestra "N sin cotizar".

---

## 2026-07-15 — Requisitos como checklist estándar SNCC (feedback + pliego real)

**Contexto:** Pablo pasó un pliego real (SNCC.P.004, CNSS-CCC-CP-2026-0001) y pidió que los
requisitos fueran un checklist en vez de teclearlos uno a uno. El pliego confirmó la
estructura estándar: Sobre A (legal [subsanable] / financiera [subsanable] / técnica [NO
subsanable]) y Sobre B (económica), y que DGII/TSS/RPE "no se depositan, se verifican en
línea".

**Hecho:**

- `requisitos-estandar.ts`: catálogo de 23 requisitos calcado del pliego real, agrupados
  por sobre, con su subsanable de fábrica, flag "en línea" y **enlace a documento_empresa**
  (DGII→dgii, RPE→rpe, Registro Mercantil→mercantil, cédula, estados financieros…).
- **Picker de checklist** en la Bid Room: los estándar agrupados, pre-marcados salvo los
  "si aplica"; un clic agrega todos. Lo que la empresa ya tiene VIGENTE en Configuración →
  Empresa **nace enlazado y listo** (vencido o faltante → pendiente). Firmante por defecto
  según criticidad (no subsanable → GG).
- Las filas del panel se agrupan por sobre; el alta manual queda para requisitos propios
  del pliego.

---

## 2026-07-15 — Entidades unificadas: la misma entidad al licitar y al recibir la OC

**Contexto:** Pablo explicó el dominio: la entidad convocante es LA MISMA persona jurídica
cuando se licita y cuando llega la orden de compra. El sistema las trataba como mundos
separados: licitaciones enlazaba al catálogo `institucion`, pero las órdenes guardaban el
nombre como texto suelto del OCR (22 órdenes, 19 nombres distintos, 0 enlazadas — y el
catálogo VACÍO).

**Hecho:**

- **Migración** (al final de `supabase_schema.sql`, aplicada en producción): `institucion`
  gana `rnc` y `direccion` (los formularios oficiales los piden); el catálogo se SIEMBRA
  desde el texto de las órdenes existentes (dedupe por nombre normalizado con unaccent) y
  las órdenes se enlazan por nombre. Resultado verificado: 19 entidades, 22/22 órdenes
  enlazadas.
- **`crearOrden` enlaza al nacer**: el nombre que extrae el OCR se empareja contra el
  catálogo (helper `normalizarEntidad` en types.ts — acentos/mayúsculas/espacios) y si no
  existe, se crea. Una orden nueva ya no queda suelta.
- **Configuración → Entidades**: CRUD nuevo con autosave (nombre, siglas, RNC, dirección),
  alta rápida, y dedupe por nombre normalizado al crear.

**Nota:** los contactos de institución que la orden muestra ahora encuentran su entidad de
forma confiable (antes el match por string fallaba con cualquier acento).

---

## 2026-07-15 — Fase 3, feedback de Pablo: bug de guardado, autosave y reubicación

**Contexto:** Pablo probó la Fase 3 en local. Tres devoluciones: errores al guardar los
datos de empresa, la configuración de empresa debe vivir en Configuración (no como pestaña
de Licitaciones), y debe guardar sola (autosave).

**El bug de guardado:** `export type { LicItem, ... }` al final de
`src/lib/actions/licitaciones.ts` — un archivo `"use server"`. El compilador de Next NO
borra ese re-export en módulos de server actions y el runtime revienta con
`ReferenceError: LicItem is not defined` al cargar el módulo → toda action de ese archivo
fallaba. `tsc` no lo atrapa (es TypeScript válido). **Regla nueva: nunca `export type` en
archivos "use server"; los tipos se importan de su módulo de origen.**

**Cambios:**

- Perfil fiscal + cotizador + firmantes movidos a **Configuración → Empresa**, junto a la
  documentación con vencimientos (todo lo de la empresa en un solo lugar). La pestaña
  Empresa de /licitaciones se eliminó (y sus enlaces apuntan al nuevo destino).
- **Autosave**: cada campo se guarda al salir de él (onBlur), con indicador
  Guardando…/Guardado. Elegir el modo de margen guarda al instante. `guardarPerfil` ahora
  acepta parches parciales y **auto-crea el perfil** con la razón social pre-poblada desde
  el nombre de la organización (no hay "formulario inicial" que llenar).
- **Subida de documentos rediseñada** (2º feedback): «Subir» en una fila abría un
  formulario aparte abajo de la página (fuera de vista) que re-preguntaba el tipo ya
  elegido. Ahora «Subir»/«Renovar» abre el selector de archivo DIRECTO (el tipo es la
  fila) y las fechas se piden ahí mismo, en la fila. El alta de documentos fuera del
  catálogo tiene su propia fila fija al final.
- Gotcha de React documentado en el código: un componente definido DENTRO de otro se
  remonta en cada render — con autosave + router.refresh() borraría texto a medio
  escribir. `Campo` vive fuera del componente.

---

## 2026-07-15 — Licitaciones Fase 3: captura manual, Bid Room y cotizador

**Contexto:** PR #6 (Fase 2) fusionado. El margen quedó sin decidir → el cotizador nace con
markup como default y la pestaña Empresa muestra LOS DOS cálculos en vivo (US$1,000 →
RD$X vs RD$Y) para elegir viéndolo; cambia con un clic y queda guardado por organización.

**Hecho:**

- **Herramienta completa `/licitaciones`** (entrada nueva en el menú): lista de procesos
  con cuenta regresiva al cierre (reusa los helpers de urgencia del tablero), formulario de
  proceso nuevo (crea la institución al vuelo si no existe), y la **Bid Room**: cabecera
  con contador del gate (rojo si hay no-subsanables pendientes), totales de la oferta en
  vivo, panel de ítems y checklist de requisitos.
- **Ítems**: spec del pliego tal cual (textarea sin adornos), lo ofertado aparte
  (marca/modelo/descripción afirmativa), y cotización de dos vías: **del catálogo de
  Precios** (buscador embebido sobre `buscarPreciosAction`; elegir congela costo→tasa→
  margen→precio en el ítem) o **manual** (teclear el precio limpia el snapshot del
  catálogo — un precio manual no finge venir de una lista).
- **Requisitos**: el flag subsanable/NO subsanable es el protagonista (toggle visible,
  default crítico), archivo por requisito a `{org}/licitaciones/{proceso}/…` (subir marca
  listo), firmante por rol.
- **Empresa**: perfil fiscal (fuente del snapshot `oferente`), tasa/margen/ITBIS, selector
  de modo de margen con ejemplo vivo, y firmantes (GG y GV) con nombre/cédula/cargo.
- **Endpoint canónico**: `GET /api/licitaciones/{id}/canonico` arma el JSON desde la base,
  lo valida contra el contrato de la Fase 1 y devuelve 422 con la lista legible de qué
  falta. El botón "Validar expediente" de la Bid Room usa lo mismo.
- 8 tests nuevos del cotizador (markup vs margen, redondeo del unitario, exentos, cascada
  de herencia). Total: 17 en verde.

**Pendiente:** el criterio de aceptación de la fase — cargar un expediente REAL completo en
~20 min con la sesión de Pablo y obtener el JSON canónico válido — necesita su prueba.
Luego: Fase 4 (motor documental: docxtemplater → Gotenberg → pdf-lib).

---

## 2026-07-14 — Licitaciones Fase 2: persistencia con aislamiento probado

**Contexto:** PR #5 (Fase 1) fusionado. Pablo confirmó el seed de capabilities.

**Hecho:**

- `supabase_licitaciones.sql` — 9 tablas: `empresa_perfil` (fuente del snapshot oferente +
  defaults del cotizador), `lic_proceso` (10 estados, unique org+codigo), `lic_lote`,
  `lic_item` (spec_cruda inmutable + cotizador congelado por línea), `lic_requisito`
  (subsanable **default false**, índice parcial para el gate), `lic_paquete` (payload +
  hash por versión), `lic_capability`, `lic_firmante` (rol → persona, con refs a
  documento_empresa para firma/sello), `lic_entidad_patron`. FK `orden.proceso_id` lista
  para la Fase 6. **Aplicada en producción** + seed de 11 vendors (sophos = blocker).
- **Test de aislamiento real**: transacción con dos orgs y un usuario solo miembro de A,
  simulando su JWT (`set local role authenticated` + `request.jwt.claims`) — A ve solo lo
  suyo, no lee lo de B, y el INSERT en la org ajena lo bloquea la RLS. Rollback al final:
  cero rastro (verificado).

**Decisiones no obvias:**

- `lic_entidad_patron` nace **org-scoped**; el patrón "global compartido entre tenants"
  queda diferido (exigiría catálogo global de entidades; hoy `institucion` es por org).
- Firmantes NO se sembraron: nombres/cédulas reales sin confirmar — se capturan por UI en
  la Fase 3. Solo se sembraron las capabilities confirmadas.
- `empresa_perfil` sin campos de representante: eso vive en `lic_firmante` por rol.

**Sigue:** Fase 3 — captura manual + Bid Room + endpoint canónico + cotizador. Pendiente
de Pablo: margen markup vs real (bloquea el default del cotizador en la Fase 3).

---

## 2026-07-14 — Licitaciones Fase 1: el contrato de datos (y los primeros tests del repo)

**Contexto:** PR #4 (plan + hallazgos) fusionado = Fase 0 aprobada. Pablo resolvió las dos
decisiones grandes: **firma con imagen escaneada**, y **la entidad entrega Word para
rellenar / se sube PDF firmado, con formato idéntico al oficial** → pipeline:
docxtemplater (Vercel) → Gotenberg docx→PDF (contenedor tonto) → pdf-lib estampa
firma/sello (Vercel) → ZIP.

**Hecho:**

- `src/lib/licitaciones/contrato.ts` — el schema canónico del proceso (Zod), con las
  4 reglas duras documentadas: `spec_cruda` inmutable (evidencia legal, ni un trim),
  `subsanable` default false (fail-safe), oferente/firmantes/cotizador como snapshot,
  firmantes por ROL (nunca nombres en enums). Validaciones cruzadas: una línea económica
  debe apuntar a un ítem ofertado; un ítem descartado exige motivo.
- **vitest bootstrapeado** — primer runner de tests del proyecto (`pnpm test`). 9 tests:
  caso real válido + los inválidos del plan (cierre sin hora, requisito sin firmante,
  spec_cruda vacía, precio negativo) + el default fail-safe y la no-normalización.
- Dependencias nuevas: `zod`, `vitest` (dev).

**Estado:** Fase 1 cumplida (el schema valida el ejemplo real y rechaza los inválidos).
Sigue Fase 2: `supabase_licitaciones.sql` (tablas `lic_*` + RLS + test de aislamiento).
Pendientes de Pablo: margen markup vs real, y confirmar seed de capabilities.

---

## 2026-07-14 — Módulo de Licitaciones: plan adoptado y Fase 0 entregada

**Contexto:** Pablo trajo un plan externo (`borrador-original.md`) para un módulo completo
de licitaciones (pre-adjudicación: expediente, requisitos subsanables/no-subsanables,
paquete firmado). Sustituye al plan de Formularios de la sesión en la nube, **cuyo PR
nunca llegó** — darlo por muerto.

**Hecho:**

- Revisión del borrador contra el repo real y plan corregido en `docs/licitaciones/plan.md`.
  Correcciones principales: la tabla `assets` que proponía **duplicaba `documento_empresa`**
  (se reutiliza y extiende con tipos firma/sello); firmantes por **rol** con mapeo por org,
  no nombres propios hardcodeados (`pablo_gg` en un enum de un SaaS multi-tenant);
  prefijo `lic_` obligatorio (`items` sin prefijo junto al `item` existente era confusión
  garantizada); el **cotizador** (Precios: costo USD → tasa → margen → ITBIS → DOP, con
  snapshot congelado por línea) injertado en `economico` — el borrador lo omitía;
  `.docx vs PDF firmado` elevado a decisión bloqueante de la Fase 4.
- **Fase 0 entregada**: `docs/licitaciones/00-hallazgos.md` — stack, tenancy, RLS, storage,
  qué se reutiliza (documento_empresa, institucion, producto_precio, helpers de urgencia),
  frontera del módulo, y las 5 decisiones que necesitan a Pablo.

**Pendiente (bloquea la Fase 1):** revisión humana de los hallazgos, y las decisiones:
(1) firma imagen vs certificada; (2) salida .docx vs PDF firmado vs mixto; (3) entidades
compartidas vs `institucion` actual (recomendado: mantener `institucion`); (4) margen
markup vs real; (5) confirmar seed de capabilities (sophos = blocker).

---

## 2026-07-14 — Los precios de los ítems de la OC se descartaban al crear la orden

**Contexto:** "en la orden recibida no puedo ver los precios que llegaron en la orden". El
OCR extraía bien el monto de cada ítem (quedaba en `orden.ocr_raw`), pero `crearOrden` solo
insertaba nombre/tipo/cantidad — el monto se tiraba. Todos los ítems quedaban sin precio.

**Arreglos:**

- `NuevaOrdenForm`: el borrador de ítem lleva `monto` (el OCR lo puebla, editable en el
  formulario de confirmación con su propia columna).
- `crearOrden`: inserta `precio` desde el monto (null si no viene o no es > 0).
- **Backfill en producción**: 38 ítems de 17 órdenes recuperaron su precio desde el JSON
  del OCR ya guardado (match por `orden_id` + `nombre`, solo donde `precio is null`).
  Auditados uno a uno contra el OCR de su propia orden: todos correctos. Los 2 precios
  tecleados a mano que ya existían no se tocaron.

**Lección técnica:** un `UPDATE ... FROM ... CROSS JOIN LATERAL` que referencia la tabla
objetivo dentro del LATERAL no correlaciona como uno espera (actualizó 1 de 38 sin error).
La forma segura: CTE con el SELECT ya probado + `UPDATE ... WHERE id = cte.id`. Siempre
ensayar con SELECT y comparar el conteo del UPDATE contra el ensayo.

---

## 2026-07-14 — Buscador de Precios: acentos rotos y 4 viajes por tecla

**Contexto:** "funciona muy mal y es lento". Se diagnosticó el camino completo y se midió
contra producción (24,216 productos): el SQL tarda 4–12 ms — la lentitud no estaba ahí.

**Causas encontradas (medidas):**

- **Acentos destruidos.** `precios_normalizar` trataba `[^a-zA-Z0-9]` como separador, y las
  vocales acentuadas/ñ no están en ese rango: `"cámara"` → tokens `c` + `mara`; `"3 años"`
  genera `'a':*` que casa con **15,431 de 24,216 productos**. Causa #1 de "no encuentra".
- **4 viajes a Supabase por tecla**: `auth.getUser()` (red) + `select miembro` en serie, y
  luego 2 RPC que hacían el mismo escaneo dos veces (búsqueda y facetas por separado).
- **El estado de carga existía pero nunca se renderizaba** — la UI se veía congelada.
- `categoria` no estaba en el índice de búsqueda.

**Arreglos:**

- `precios_normalizar` v2 translitera (á→a, ñ→n) en vez de destruir. La columna generada
  `busqueda` se reconstruye (no se recalcula sola al cambiar la función) — la migración lo
  detecta por la ausencia de `categoria` en la expresión, y agrega `categoria` de paso.
- `precios_tsquery` v2: tokens de 1 carácter van exactos, sin `:*` (un prefijo de una letra
  expande a medio índice GIN).
- **RPC nuevo `precios_buscar_full`**: búsqueda + facetas en un solo escaneo y una sola
  llamada. Los RPC viejos quedan por compatibilidad (obsoletos).
- **`orgActivaLigera()`** en `src/lib/auth.ts`: el org_id sale de la cookie sin viajes de
  red; el guard real es `es_miembro()` dentro del RPC (un org_id falsificado devuelve
  vacío). Solo para lecturas; las mutaciones siguen con `getMiembro()`. Resultado: **1 viaje
  por tecla** contra 4.
- Cliente: spinner en el input, resultados atenuados mientras busca, y caché de sesión
  (Map, 50 entradas) — repetir un término pinta al instante.

**Pendiente (bloqueante y ordenado):**

1. **Aplicar la migración a producción** (correr `supabase_precios.sql` completo, es
   re-ejecutable) — quedó denegada por permisos, necesita aprobación del usuario. **Sin
   esto el código nuevo no funciona** (llama a `precios_buscar_full`, que aún no existe).
2. Después: probar con sesión real, commitear y desplegar.
3. El PR #1 (documentación de empresa) sigue **sin fusionar** — el usuario esperaba verlo
   en producción; fusionar requiere su aprobación (denegado por permisos en esta sesión).

---

## 2026-07-13 — Documentación base de la empresa (con vencimientos)

**Contexto:** primer corte del frente de licitaciones, deliberadamente chico. Los documentos
legales de la empresa (RPE, DGII, TSS, registro mercantil, acta constitutiva) hay que
presentarlos en cada licitación y **casi todos vencen**. Si uno está vencido el día de la
apertura, la oferta se cae. No había nada en el sistema que lo vigilara.

**Hecho:**

- `supabase_empresa.sql` — tabla `documento_empresa` (org_id, tipo, fechas de emisión y
  vencimiento, path del archivo) con RLS `es_miembro(org_id)`. **Ya corrido en producción**
  (proyecto `yhuletcbkiolekuldleb`) vía la API de gestión de Supabase. Verificado: columnas,
  índices, RLS activa, la policy bloquea a un anónimo, y el round-trip de inserción funciona.
- `src/lib/empresa/documentos.ts` — catálogo fijo de 7 tipos + "Otro", umbrales de
  vencimiento y el cálculo de qué está vigente / qué falta.
- `src/lib/empresa/queries.ts`, `src/lib/actions/empresa.ts` — subir / editar fechas /
  eliminar.
- `src/app/(app)/configuracion/empresa/` — la pantalla (checklist).
- Insignia en el menú lateral (entrada "Empresa") con el conteo de documentos vencidos o por
  vencer. Solo aparece si de verdad hay algo.

**Decisiones no obvias:**

- **Tabla propia, no reusar `documento`.** `documento.orden_id` es `NOT NULL` y su RLS
  resuelve la organización *a través de la orden*: un documento de la empresa no cuelga de
  ninguna orden y no cabe ahí. Aflojarlo obligaba a reescribir la policy, hacer backfill y
  filtrar el ruido en el repositorio global de documentos.
- **Storage sin cambios.** Los archivos van al bucket `documentos` con ruta
  `{org_id}/empresa/{uuid}.{ext}`; la policy actual ya lo autoriza porque solo exige que el
  primer folder sea el `org_id`.
- **Umbrales propios: ámbar a 30 días, rojo a 15.** Los de las órdenes (2 y 5 días) sirven
  para una entrega, no para una certificación de la DGII que se tramita con semanas. Se
  reusan los colores y textos (`urgenciaChip`, `textoDias`), solo cambian los umbrales.
- **Varias filas por tipo, a propósito.** Renovar es subir la nueva, no borrar la vieja: el
  vigente es el de vencimiento más lejano y el resto queda como historial.
- **El catálogo es fijo** para poder mostrar lo que **falta**, no solo lo que hay cargado.

**Pendiente:**

- Verificar el ciclo completo con la sesión real: subir un PDF, ver el color, renovar y ver
  bajar la insignia. (Todo lo demás ya está verificado contra la base de producción.)

---

## 2026-07-13 — Reconstrucción del entorno en laptop nueva

**Contexto:** Pablo cambió de laptop. El proyecto no existía en local y la máquina no tenía
ni Node instalado.

**Hecho:**

- Clonado `github.com/ithesk/adjudicado.app` en `~/Documents/DEVPABLO/adjudicado`.
- Instalados Node 26 y pnpm 11 (Homebrew) + dependencias del proyecto.
- Recuperadas las llaves. **No están en el repo** (`.env*` va en `.gitignore` y el
  `.env.example` que menciona el README no existe). Se bajaron del proyecto de Vercel:

  ```bash
  pnpm dlx vercel link --yes --project adjudicado-app
  pnpm dlx vercel env pull .env.local --environment=production
  ```

- Arreglado `pnpm-workspace.yaml`: estaba commiteado con los marcadores sin resolver
  (`sharp: set this to true or false`), lo que hacía fallar `pnpm dev` en el chequeo de
  dependencias. Ahora aprueba los builds de `sharp` (optimización de imágenes de Next) y
  `unrs-resolver` (ESLint). **Único cambio de código de la sesión.**
- Verificado: `pnpm dev` levanta y `/`, `/inicio` y `/login` responden 200.

**Hallazgos que sorprenden (no están en el README):**

- En producción **no hay `ANTHROPIC_API_KEY`; hay `OPENAI_API_KEY`.** `src/lib/env.ts`
  elige el proveedor de OCR por precedencia OpenAI → Gemini → Claude, así que **el OCR
  corre hoy con OpenAI**, aunque el README siga diciendo Claude. El README quedó desfasado.
- Enrutamiento (`src/proxy.ts` + `src/lib/supabase/session.ts`): un visitante anónimo que
  entra a `/` recibe la landing por *rewrite* a `/inicio`; con sesión activa, `/` es el
  tablero. La landing no vive en `/`.

**Pendiente / próximo paso:**

- **La capa de planes del SaaS no está fusionada.** La rama `claude/missing-saas-code-1gdj9u`
  tiene `src/lib/planes.ts` (planes Equipo RD$2,500/mes, Empresa, Corporativo; límites de
  miembros, órdenes vivas y OCR/mes; 14 días de prueba) y `supabase_saas.sql` (columnas
  `plan`, `estado_cuenta`, `trial_ends_at` en `organizacion`). Hoy quien se registra crea su
  organización **sin plan ni período de prueba**. La landing y el registro de esa rama, en
  cambio, ya están obsoletos: `main` los rehízo por su cuenta. **Rescatar solo planes + SQL,
  no la UI.**
- Sin cablear a persistencia (ya listado en `DEPLOY.md`): edición en vivo de campos del
  ítem, reacciones y comentarios de la bitácora, y el CRUD del catálogo de suplidores.
