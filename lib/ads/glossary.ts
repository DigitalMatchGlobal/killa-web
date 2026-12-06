/**
 * Glosario del panel comercial. ÚNICA fuente de las definiciones: la usan los
 * tooltips (ⓘ) del panel y el bloque "Cómo leer este reporte" del PDF que se
 * le manda al anunciante. Frases cortas, sin jerga sin explicar.
 */

export type GlossaryTerm =
  | "impresiones"
  | "clics"
  | "ctr"
  | "sov"
  | "diasEnLinea"
  | "campanasActivas"
  | "disponibilidad"
  | "porDiaHora"
  | "dispositivo"
  | "ubicacion"
  | "rendimientoEspacio"
  | "inventario"
  | "modoEspacio"
  | "vigencia"
  | "evolucion"
  | "espaciosCampana"
  | "destacados"
  | "creatividad"
  | "textoAlternativo"
  | "urlDestino"
  | "semaforo"
  | "lectores"
  | "paginasVistas"
  | "tiempoLectura"
  | "canales"
  | "ahora"
  | "notasLeidas"
  | "ciudades";

export const GLOSSARY: Record<GlossaryTerm, { label: string; text: string }> = {
  impresiones: {
    label: "Impresiones",
    text: "Veces que el aviso apareció en la pantalla de un lector: al menos la mitad visible durante 1 segundo (estándar IAB/MRC). No cuentan robots.",
  },
  clics: {
    label: "Clics",
    text: "Veces que alguien tocó el aviso y fue al destino del anunciante. Se descartan robots y clics repetidos de la misma persona en 30 segundos.",
  },
  ctr: {
    label: "CTR",
    text: "Click-through rate: clics ÷ impresiones. Indica qué tan atractivo es un aviso; sirve para comparar avisos y espacios entre sí.",
  },
  sov: {
    label: "SOV",
    text: "Share of voice: qué parte de las impresiones de sus espacios se llevó este anunciante. En un espacio exclusivo es 100 %.",
  },
  diasEnLinea: {
    label: "Días en línea",
    text: "Días del período en que el aviso estuvo publicado y tuvo al menos una impresión.",
  },
  campanasActivas: {
    label: "Campañas activas",
    text: "Campañas que se están mostrando hoy en el sitio (dentro de sus fechas y sin pausar).",
  },
  disponibilidad: {
    label: "Disponibilidad",
    text: "Espacios que tienen lugar libre en algún día de los próximos 30. Es inventario para vender.",
  },
  porDiaHora: {
    label: "Impresiones por día y hora",
    text: "Cuándo se vieron los avisos, según el día de la semana y la hora. Cuanto más oscuro el cuadro, más impresiones.",
  },
  dispositivo: {
    label: "Dispositivo",
    text: "Desde dónde se vieron los avisos: celular o tablet (mobile) o computadora (desktop).",
  },
  ubicacion: {
    label: "Ubicación",
    text: "En qué página se vieron: la portada del diario o dentro de una nota.",
  },
  rendimientoEspacio: {
    label: "Rendimiento por espacio",
    text: "CTR de cada espacio en el período. Un espacio con más CTR genera más clics por cada impresión y puede tener una tarifa mayor.",
  },
  inventario: {
    label: "Inventario",
    text: "Ocupación de cada espacio día por día. Verde: libre. Ámbar: tiene lugar (rotativo). Rojo: completo.",
  },
  modoEspacio: {
    label: "Exclusivo y rotativo",
    text: "Exclusivo: un solo anunciante a la vez. Rotativo: varios anunciantes se turnan en el mismo lugar cada 10 segundos.",
  },
  vigencia: {
    label: "Vigencia",
    text: "Fechas en que se publica la campaña. Empieza y termina sola; se puede pausar en cualquier momento.",
  },
  evolucion: {
    label: "Evolución diaria",
    text: "Impresiones (línea) y clics (barras) de cada día del período. Están en escalas distintas porque los clics son muchos menos.",
  },
  espaciosCampana: {
    label: "Espacios",
    text: "En qué lugares del sitio salió el aviso y cómo rindió en cada uno.",
  },
  destacados: {
    label: "Destacados",
    text: "Lo más relevante del período, calculado automáticamente a partir de los datos.",
  },
  creatividad: {
    label: "Creatividad",
    text: "La pieza gráfica del aviso. Desktop y mobile tienen medidas distintas; ver Especificaciones.",
  },
  semaforo: {
    label: "Semáforo",
    text: "Lectura interna: verde rinde más que el promedio del sitio, amarillo está en el promedio y rojo por debajo. No se le muestra al anunciante.",
  },
  urlDestino: {
    label: "URL de destino",
    text: "Adónde lleva el aviso. Al hacer clic, Killa TV le suma etiquetas UTM (killatv / display) para que el anunciante vea en su Google Analytics cuántas visitas le llegaron desde acá. Si la URL ya trae UTM propias se respetan; en redes y WhatsApp no se agregan porque no las leen.",
  },
  textoAlternativo: {
    label: "Texto alternativo",
    text: "Lo que dice el aviso, en texto. Lo leen los lectores de pantalla para personas ciegas y los buscadores.",
  },
  lectores: {
    label: "Lectores",
    text: "Personas distintas que entraron al sitio en el período (usuarios activos de Google Analytics). Una persona que entra varias veces cuenta una sola vez.",
  },
  paginasVistas: {
    label: "Páginas vistas",
    text: "Cada vez que se abrió una página del sitio: la portada, una sección o una nota. No incluye el panel.",
  },
  tiempoLectura: {
    label: "Tiempo de lectura",
    text: "Promedio por lector del tiempo con el sitio en primer plano en la pantalla. Si la pestaña queda abierta de fondo, no cuenta.",
  },
  canales: {
    label: "De dónde llegan",
    text: "Desde dónde abrieron el sitio. Directo: escribieron la dirección, usaron un favorito o la app no avisó de dónde venían (pasa con algunos enlaces de WhatsApp).",
  },
  ahora: {
    label: "En este momento",
    text: "Personas con el sitio abierto en los últimos 30 minutos.",
  },
  notasLeidas: {
    label: "Notas más leídas",
    text: "Las notas con más páginas vistas en el período. Sirve para ver qué temas interesan y dónde conviene ubicar avisos.",
  },
  ciudades: {
    label: "Ciudades",
    text: "Ciudad aproximada del lector según su conexión a internet. Es una estimación de Google: puede ubicar en Salta capital a quien navega con datos móviles desde el Valle.",
  },
};

/** Términos que se explican al pie del reporte que recibe el anunciante. */
export const REPORT_GLOSSARY: GlossaryTerm[] = ["impresiones", "clics", "ctr", "sov", "diasEnLinea"];
export const MEDIA_KIT_GLOSSARY: GlossaryTerm[] = ["impresiones", "clics", "ctr", "porDiaHora"];
