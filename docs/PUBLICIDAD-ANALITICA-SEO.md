# Publicidad, analítica y SEO/GEO de Killa TV — especificación funcional

**Definido:** 2026-12-05 (a partir de la conversación con Nico del 26–28/11/2026)
**Estado:** especificación aprobada en lo conversado, **sin implementar**. Nada de esto existe aún en el código.
**Maqueta visual:** home de Killa TV con los espacios marcados (artifact privado, ver §12).

Este documento define **qué se va a construir y cómo debe comportarse**. Lo comercial
(precio, plazos, pagos, promesas) vive aparte, en el doc interno
`KILLA/docs/09-PUBLICIDAD-COMPROMISOS.md`, que no está en este repo a propósito.

Leyenda: **✅ decidido** con Nico · **⚠ propuesta mía, falta confirmar** · **❓ pregunta abierta**.

---

## 1. Qué se va a hacer (tres piezas, en este orden)

1. **Analítica de visitas del sitio** (empieza el día 1, lleva 1–3 h).
2. **Publicidad**: gestor de banners propio dentro del panel de Killa TV.
3. **SEO + GEO**: reforzar cómo Google y las IA (ChatGPT, Gemini, Perplexity) entienden el sitio.

**Por qué ese orden:** Nico quiere arrancar la publicidad ya (tiene anunciantes del canal
para cargar), pero la analítica tarda un día en instalarse y empieza a juntar datos desde
entonces; el SEO tarda 2–4 semanas en dar efecto, así que se empieza temprano. Las tres
corren en paralelo, con la analítica primero.

## 2. Estado de partida (verificado 2026-11-26 en `killa-web`, rama `main`)

| Tema | Estado hoy |
|---|---|
| Analítica de visitas | **No hay ninguna** (ni Vercel Analytics, ni GA, ni Plausible). Tampoco contador propio. |
| Publicidad | **No hay nada**: ni tabla, ni panel, ni espacios en el sitio. |
| `app/robots.ts` / `app/sitemap.ts` | Existen. El sitemap incluye portada, `/tv`, `/tv/ultimas`, categorías y notas. |
| Metadatos por nota | `generateMetadata` con canonical y Open Graph; imagen social por `…/og?v=`. |
| Datos estructurados (JSON-LD) | **No hay.** |
| `llms.txt` / reglas para crawlers de IA | **No hay.** |
| Roles del panel | Solo `admin` y `editor` (`lib/editorial/auth.ts`; cualquier otro rol queda afuera). |
| Optimización de imagen | `lib/editorial/image.ts` convierte **todo a JPEG**: un GIF perdería la animación. |
| Páginas públicas | Caché de 5 min (`revalidate = 300`) + `revalidatePath` al publicar desde el panel. |
| Subida de imágenes | Bucket de Storage, nombre con uuid, `upsert: false`, `cacheControl: 31536000`. |

## 3. Los 6 espacios publicitarios

Medidas en píxeles. El detalle visual está en la maqueta.

| Espacio | Dónde | Computadora | Celular |
|---|---|---|---|
| **A · Cabecera** | Arriba de la portada, antes de "La portada" | 970×90 | 320×100 |
| **B · Lateral** | Debajo de "Más noticias" (columna derecha de la portada) | 300×250 | baja debajo de la portada |
| **C · Entre secciones** | Franja entre la portada y "Más publicaciones" | 970×90 | 320×100 |
| **D · Nota patrocinada** | Tarjeta en la grilla de "Más publicaciones" + página propia | misma medida que una tarjeta de nota | igual |
| **E · Torre** | Página de cada nota, **columna derecha** (no del lado donde empieza el texto) | 300×600 | ⚠ 300×250 al final del cuerpo, antes de compartir |
| **F · Dentro de la nota** | Entre los párrafos de la nota: después del 3.º (notas de 5+ párrafos) y, en notas de 10+, también después del 8.º | 300×250 | igual (misma pieza), centrado |

- ✅ Nico: la torre va a la **derecha** de la nota. Las medidas las fijamos nosotros.
- ✅ Nico: su diseñador arma los banners → hace falta una **hoja de medidas** (§10).
- ⚠ Dónde aparece A en otras páginas (categorías, `/tv/ultimas`): propongo que A también salga ahí; B y C solo en la portada.
- ✅ **F · Dentro de la nota (2026-12-06, PR de carrusel + espacio F).** Nace del "también otra entre comentarios" de Nico (las notas no tienen comentarios: era *entre párrafos*). Menos denso que un diario nacional a propósito: el tiempo de lectura es parte de lo que se vende. Sólo cuenta párrafos del primer nivel (nunca cae dentro de una lista o una cita) y el segundo hueco arranca en otro anunciante que el primero. Compartido, hasta 3. ⚠ **Precio a definir con Nico: no está dentro de los ARS 450k.** Regla en `lib/ads/in-article.ts`.
- ⚠ Hoy la nota tiene el layout `[contenido | aside de compartir]` en pantallas grandes. La torre va en esa misma columna derecha (arriba de las acciones de compartir, `sticky`). Hay que ajustar `article-view.tsx`.

## 4. Comportamiento esperado de los banners

### 4.1 Cuándo se muestra uno
- Está **activo** (no pausado) y la fecha actual está entre `starts_at` y `ends_at`.
- Hay que mostrarlo aunque la página venga de caché: la lista de vigentes incluye las fechas y **el navegador descarta los vencidos**. Además el panel invalida la caché al crear, editar o pausar.
- ✅ Si un espacio **no tiene ningún banner vigente, se oculta** (sin reservar hueco) y la página se acomoda sola.
- Para evitar saltos de diseño: el servidor decide si el espacio tiene al menos un banner y reserva el alto exacto (`aspect-ratio`) solo en ese caso.

### 4.2 Exclusivo o compartido (✅ idea de Nico)
Cada espacio se configura como:
- **Exclusivo:** un solo anunciante en el período. El panel **impide** cargar dos banners con vigencias que se solapan en un espacio exclusivo.
- **Compartido:** hasta `max_items` anunciantes rotan en el mismo espacio. ⚠ Default 3 (Gonzalo pensó 3–4). ❓ Nico no respondió el máximo.

Rotación en espacio compartido (⚠ propuesta):
- Se elige un banner **por carga de página**, al azar y parejo entre los vigentes.
- Cambio automático tipo carrusel cada ~10 s, con pausa al pasar el cursor o enfocar, y **sin movimiento automático** si el sistema pide `prefers-reduced-motion`.
- ✅ (2026-12-06, pedido de Gonzalo) **Carrusel de verdad, no fundido:** los avisos se deslizan de costado; flechas a los costados (en computadora aparecen al pasar el cursor, en pantallas táctiles quedan siempre a la vista, más discretas); en el celular se desliza con el dedo (scroll nativo con "imán"); los puntos de arriba se tocan para ir directo a un aviso. Cada cambio reinicia los 10 s. Aplica a A, B, C, E y F; la nota patrocinada (D) sigue con fundido.
- ✅ En celular los avisos van siempre **centrados** (son más angostos que la pantalla).
- Cada clic se atribuye al banner que estaba visible.
- La rotación ocurre en el navegador, porque la página es la misma para todos durante 5 minutos.

### 4.3 Cómo se ve y cómo se comporta el banner
- Rótulo **"Publicidad"** visible siempre (también en la nota patrocinada).
- El link abre en **otra pestaña** con `rel="sponsored noopener noreferrer"`. Solo se aceptan destinos `http://` y `https://`.
- Texto alternativo (`alt`) **obligatorio** al cargar.
- Los banners **no se usan nunca** como imagen de vista previa al compartir una nota (`og:image`).
- Foco de teclado visible. Contraste del rótulo legible en tema oscuro y claro.

### 4.4 Versión celular
Los espacios A y C necesitan **dos imágenes** (970×90 y 320×100): escalar la de computadora a 340 px de ancho deja un banner de ~31 px de alto, ilegible.
- El banner guarda `image_path` (computadora) e `image_path_mobile` (opcional).
- ⚠ Si falta la versión celular, **no se muestra en celular** y el panel lo avisa al cargar.

### 4.5 Nota patrocinada (espacio D)
- Tarjeta con el formato de las demás, con el rótulo "Publicidad" en lugar de la categoría y el nombre del anunciante.
- ⚠ Recomendación: **reutilizar la tabla `articles`** con una marca `sponsored` y el nombre del anunciante. Reusa editor, imágenes, páginas y metadatos.
- ⚠ Efectos a decidir al construirla: enlaces salientes con `rel="sponsored"`; que **no** compita en "Por importancia" de la portada salvo decisión explícita; si entra o no al sitemap (propuesta: entra, marcada como publicidad).

## 5. Panel de administración

Sección nueva **"Publicidad"** dentro de `/tv/panel`, con el mismo estilo que Notas y Equipo.

**Lista:** banner, anunciante, espacio, formato (estático/GIF), vigencia, estado (**activo · pausado · programado · vencido**), clics.
**Alta y edición:** espacio, anunciante, imagen o GIF (y versión celular si corresponde), texto alternativo, link de destino, fecha de inicio y fin, pausar y reactivar, eliminar.
**Vista previa** antes de publicar, en computadora y celular.
**Avisos:** imagen con proporción distinta a la del espacio (tolerancia ~2 %), peso excedido, falta de versión celular, banner que vence en 7 días, solapamiento en espacio exclusivo.
**Configuración de espacios:** modo exclusivo o compartido y máximo de anunciantes.

### Quién puede gestionarlo
- Hoy: `admin` y `editor`.
- ❓ Gonzalo le preguntó a Nico si lo gestiona él solo o si quiere **un perfil solo de publicidad** que no toque las notas. No respondió.
- Si se agrega: un rol nuevo (⚠ `publicidad`) que acceda **solo** a `/tv/panel/publicidad`. Implica extender el enum de rol en la base, `EditorialRole`, `getCurrentProfile()` (hoy descarta cualquier rol que no sea `admin`/`editor`) y el menú del panel. Las notas siguen exigiendo `admin`/`editor`.
- Si no se agrega, los dos roles actuales gestionan la publicidad.

## 6. Imágenes, GIF y video

- Se optimizan **al subir**, nunca se guarda el original (regla de la casa). Nombre con uuid, `upsert: false`, `cacheControl: 31536000`. Para cambiar un banner se sube uno nuevo.
- **No pasan por `optimizeFeaturedImage`** (convierte a JPEG y destruye el GIF). Se agrega una ruta propia para banners.
- **Estáticos:** se valida la proporción del espacio y se reduce a como máximo 2× el ancho del espacio. Formato de salida a definir al implementar (JPEG q82 por regla de la casa; WebP si el texto del banner se ve mal). ⚠ Objetivo ≤ 150 KB.
- **GIF:** se acepta y se conserva la animación. ⚠ Tope de **500 KB** después de procesar; si lo supera, se rechaza con un mensaje claro. `sharp` permite procesar animados; se puede convertir a WebP animado si pesa menos. ❓ Nico no dijo si manda los GIF livianos o si los achica el sistema.
- **Video:** ✅ solo como **link a YouTube** como destino del banner (no se incrusta ni se reproduce en la página): servir video desde Storage rompe la cuota de tráfico.
- Servir: los estáticos con `next/image` y `sizes` correctos; los GIF con `<img>` de medida fija, porque ya están acotados y `next/image` no sirve para animados. Es una excepción deliberada a la regla de la casa de no usar `<img>` directo a Storage; se documenta en el código.
- Hay que autorizar el host de Storage en `images.remotePatterns` (ya está configurado para las notas).

## 7. Registro de clics

- El banner **no enlaza directo**: apunta a `/tv/r/[bannerId]`, que suma el clic y redirige (`302`) al destino guardado en la base. El destino nunca viaja en la URL, así que no hay redirección abierta.
- **UTM automáticas (para el anunciante):** al redirigir, `/tv/r/` le suma al destino `utm_source=killatv`, `utm_medium=display`, `utm_campaign=<anunciante>-<año-mes de inicio>` y `utm_content=<espacio>` (`lib/ads/utm.ts`). Así el anunciante ve en su propio Google Analytics las visitas que le manda Killa TV, que es la prueba de valor para renovar. En la base se guarda la URL limpia. Si la URL ya trae alguna `utm_…` se respeta tal cual; a redes y mensajería (Instagram, Facebook, WhatsApp, TikTok, X, YouTube, LinkedIn, Telegram) no se les agregan porque no las muestran. El formulario muestra debajo de la URL cómo va a salir el clic.
- Si el banner está pausado, vencido o no existe: redirige a `/tv` y **no cuenta**.
- ✅ Nico pidió **filtros para que no cuenten bots**. Mínimo viable:
  - no contar si el `User-Agent` es de un bot o crawler conocido;
  - no contar `HEAD` ni solicitudes de precarga (`Purpose: prefetch`, `Sec-Purpose`);
  - límite por banner y visitante en una ventana corta (⚠ 1 clic cada 30 s por IP hasheada). La IP **no se guarda**; la implementación se decide al construir, evitando servicios nuevos si se puede.
- `app/robots.ts` debe agregar `Disallow: /tv/r/` para que los buscadores no sigan los links.
- Se guarda un **contador por banner y por día**, no un registro por clic.

**Resumen en el panel (✅ lo pidió Nico):** clics totales y por día (últimos 30 días) por banner y por anunciante, filtro por fechas y espacio, y separación estático / GIF (para armar sus propuestas). En espacios compartidos, cada anunciante con sus propios números.

**Vistas por banner** (cuántas veces se mostró): **no entra en la primera entrega**. Se cuenta en el navegador cuando el banner aparece en pantalla (`IntersectionObserver`) y se acumula por día; permite calcular el CTR. Pasa a ser importante apenas Nico venda espacios compartidos.

## 8. Analítica de visitas del sitio

- ✅ Nico la quiere para saber visitas por mes, computadora vs. celular, y **de dónde se conectan** (Valles, Córdoba, Uruguay) y las notas más leídas.
- ⚠ Herramienta a elegir al implementar. Opciones: **Vercel Web Analytics** (una línea, sin cookies; verificar qué incluye el plan del proyecto), **Google Analytics 4** (gratis, los anunciantes la conocen, usa cookies y pide aviso) o Plausible. A Gonzalo le da igual cuál.
- ❓ Nico pidió un "cuadro analítico de la página y de los clics". ⚠ Propuesta: las **visitas** se ven en el tablero de la herramienta elegida y los **clics** en el panel propio. Si quiere todo en un solo lugar, hay que sumar horas.
- Se debe instalar **antes** de poner banners, para tener datos desde el primer día.
- Pendiente de la contraparte: verificar `killa.com.ar` en Google Search Console y enviar el sitemap (necesita la cuenta de Nico).
- ✅ **Resuelto (2026-12-05/06):** Google Analytics 4 en producción (`G-CX29M00D3E`, cuenta de Killa), Search Console verificado y vinculado.

### 8.1 Sección "Audiencia" del panel (`/tv/panel/audiencia`) — extra, se cotiza aparte

Las visitas dentro del panel, sin entrar a Google: lectores, páginas vistas, tiempo de lectura y % desde el celular (7, 28 o 90 días, contra el período anterior), lectores por día, notas más leídas, de dónde llegan (WhatsApp, Facebook, Google, Directo, Instagram), dispositivo, ciudades, personas en el sitio ahora y una tarjeta de **alcance para anunciantes**.

- **Datos:** API de datos de Google Analytics con el robot de DMG (rol Lector). Código en `lib/audience/`; caché de 1 h; sin dependencias nuevas.
- **Variables (sólo Production):** `GA_PROPERTY_ID` (`567528123`), `GA_CLIENT_EMAIL`, `GA_PRIVATE_KEY`. Sin ellas la sección dice "Sin conexión con Google Analytics"; **nunca** muestra datos inventados en producción (los de ejemplo sólo existen en local).
- **Origen de las visitas:** los botones de compartir de cada nota llevan `utm_source` (whatsapp, facebook, x, linkedin) para que esas visitas no caigan en "Directo". "Copiar enlace" queda limpio. La URL canónica no cambia.
- **Límites honestos:** Analytics cuenta de menos (bloqueadores, Brave: 10–25 %) y los datos del día cierran al día siguiente. Las ciudades son estimadas por la conexión.

## 9. SEO y GEO

**Ya está:** `robots.ts`, `sitemap.ts`, canonical y Open Graph por nota, imagen social ≤ 250 KB.

**A construir (⚠ propuesta, confirmar con lo que ya hay antes de estimar):**
- **Datos estructurados** (`JSON-LD`): `NewsArticle` en cada nota (titular, fechas, autor, imagen, editor con logo), `NewsMediaOrganization` en la portada de Killa TV y `BreadcrumbList`.
- Títulos y descripciones propios por categoría y para `/tv/ultimas`.
- Feed RSS (`/tv/feed.xml`).
- **GEO** (que las IA entiendan y citen el sitio): permitir explícitamente en `robots` a los crawlers de IA (GPTBot, ClaudeBot, PerplexityBot, Google-Extended) ❓ **decisión de Nico**; archivo `llms.txt`; autor y fecha visibles en cada nota; contenido claro y verificable.
- Referencia de la casa: el sprint SEO + GEO de MatchBot (`docs/SEO_GEO_PLAN.md` de `WhatsAppBot_Rocket`).
- Expectativa a comunicar: Google tarda **2–4 semanas** en reflejar los cambios. Objetivo de Nico: que al buscar "diario en los valles" aparezca Killa.

## 10. Entregables para Nico
- **Hoja de medidas** para su diseñador: por espacio, tamaño en computadora y celular, peso máximo, formatos aceptados y proporción.
- Guía corta de uso del panel de Publicidad.
- Resumen de qué mide la analítica y dónde mirarlo.

## 11. Criterios de aceptación

**Publicidad**
- AC-1 Un banner cargado y activo aparece en su espacio, en computadora y celular, con el rótulo "Publicidad".
- AC-2 Un espacio sin banner vigente no ocupa lugar en la página.
- AC-3 Un banner que vence deja de mostrarse sin redeploy, aunque la página esté en caché.
- AC-4 Pausar y reactivar surte efecto en la página pública en menos de 5 minutos o de inmediato por invalidación.
- AC-5 En un espacio exclusivo no se pueden solapar vigencias; en uno compartido, no se supera `max_items`.
- AC-6 En un espacio compartido, los banners rotan y cada clic se atribuye al banner visible.
- AC-7 Un GIF válido conserva su animación y respeta el tope de peso; uno que lo excede se rechaza con un mensaje claro.
- AC-8 Un banner con proporción incorrecta, sin `alt` o con un destino no `http(s)` no se puede publicar.
- AC-9 Ningún banner se usa como imagen de vista previa al compartir.
- AC-10 La torre aparece a la derecha en las notas en pantalla grande y no rompe el layout en celular.

**Clics**
- AC-11 Un clic real suma 1 al banner correcto y redirige al destino.
- AC-12 Un bot conocido, un `HEAD` o una precarga no suman.
- AC-13 `/tv/r/[id]` de un banner pausado o inexistente redirige a `/tv` sin contar.
- AC-14 El panel muestra clics por banner, por día y por anunciante, con filtros por fecha y espacio.

**Seguridad y permisos**
- AC-15 Solo los roles autorizados ven y modifican la publicidad; el público solo lee banners vigentes (RLS verificada con tests de reglas).
- AC-16 Las tablas nuevas declaran sus privilegios y **revocan** los que no usan (en Supabase los `GRANT` por defecto no son iguales en local y en un proyecto real).

**Analítica y SEO**
- AC-17 La analítica registra visitas desde el primer día en producción, con separación por dispositivo y ubicación.
- AC-18 Las notas exponen `JSON-LD` válido (verificado con la prueba de resultados enriquecidos de Google) y `robots` incluye `Disallow: /tv/r/`.

## 12. Modelo de datos propuesto (tentativo)

- `ad_slot_settings` — `slot` (A–F), `mode` (`exclusive`/`shared`), `max_items`.
- `ad_banners` — `id`, `slot`, `advertiser_name`, `kind` (`static`/`gif`), `image_path`, `image_path_mobile`, `alt`, `destination_url`, `starts_at`, `ends_at`, `status` (`active`/`paused`), `created_by`, fechas de creación y edición.
- `ad_click_daily` — `banner_id`, `day`, `clicks` (se suma con una función en la base).
- Después: `ad_view_daily` con la misma forma.
- Nota patrocinada: marca `sponsored` y anunciante en `articles` (⚠ recomendación).
- Políticas RLS de lectura pública solo para banners vigentes; escritura para los roles autorizados.

## 13. Etapas

| Etapa | Contenido | Horas (⚠ estimación) |
|---|---|---|
| **0** · primeros 1–2 días | Analítica instalada; Search Console y sitemap; empezar el SEO básico | 1–3 + SEO |
| **1** · semana 1–2 | Tablas y RLS, panel, espacios A, B, C y E con banner fijo, estático y GIF, clics con filtro de bots, hoja de medidas | 22–29 |
| **2** · semana 2–3 | Nota patrocinada (D) y modo exclusivo/compartido con rotación | 6–10 |
| **3** · en paralelo | GEO y refuerzo de SEO (JSON-LD, RSS, `llms.txt`) | 6–10 (a confirmar) |
| **Después** | Vistas por banner, reportes, perfil de publicidad si lo piden | 6–9 |

## 14. Pruebas
- Unitarias (`tests/unit`): selección de banners vigentes, validación de medidas y proporción, filtro de bots, límite por visitante.
- Reglas de base (`tests/rules`): lectura pública solo de vigentes, escritura solo de roles autorizados.
- Manual en móvil y escritorio, tema oscuro y claro, con GIF y sin banner.
- Verificar en producción (no en preview) que la caché de la portada y la vista previa de WhatsApp no cambian.

## 15. Fuera de alcance (se cotiza aparte)
Comentarios en las notas · espacio entre párrafos (F) hasta confirmarlo · sección Audiencia del panel (§8.1, hecha como propuesta) · conteo de vistas y reportes descargables · video propio más allá del link a YouTube · publicidad automática de Google (AdSense) en espacios vacíos · nuevos espacios o formatos pedidos después.

## 16. Riesgos técnicos
- **Caché:** la portada y las notas se regeneran cada 5 minutos para todos; la rotación y la vigencia tienen que resolverse en el navegador.
- **`image.ts` solo produce JPEG:** usarlo para banners destruiría los GIF.
- **Tráfico de imágenes en Supabase:** GIF y banners en cada página multiplican el egress. Verificar que la organización esté en **Pro** antes de salir (a 2026-11-01 estaba en Free con la cuota excedida y gracia hasta el 29/11).
- **Rol nuevo:** tocar el enum de rol y `getCurrentProfile()` puede dejar afuera al personal actual si se hace mal; cubrirlo con un test.
- **Next 16:** la convención `proxy.ts` reemplaza a `middleware.ts`, y `AGENTS.md` pide leer `node_modules/next/dist/docs/` antes de escribir código.

## 17. Recursos
- Maqueta de la home con los espacios marcados: https://claude.ai/artifact/DjPFdVmQ7dGTiytx6zecHj (privado).
- Primera maqueta de la idea (panel y portada genérica): https://claude.ai/artifact/HeDWq7FCY5TCo6Dd9H2gRQ (privado).
- Compromisos, precio, pendientes y próximos pasos: `KILLA/docs/09-PUBLICIDAD-COMPROMISOS.md` (interno).
