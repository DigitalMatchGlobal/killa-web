/**
 * Descripción de cada sección para Google (lo que aparece debajo del título en
 * los resultados). Una por sección, con lo que la sección de verdad cubre.
 */
const DESCRIPTIONS: Record<string, string> = {
  noticias: "Actualidad del Valle Calchaquí y el NOA: política, sociedad, educación, salud, obras públicas y policiales de Cafayate, Cachi, San Carlos y la región.",
  deportes: "Deportes del Valle Calchaquí y el NOA: fútbol, básquet, hockey, automovilismo, mountain bike, running y trail, con los resultados y protagonistas de la región.",
  turismo: "Turismo en el Valle Calchaquí: fiestas, eventos, bodegas, rutas y propuestas para conocer Cafayate, Cachi, San Carlos y los Valles.",
  economia: "Economía del Valle Calchaquí y el NOA: producción, vino, comercio, empleo y las noticias que mueven la región.",
  cultura: "Cultura en el Valle Calchaquí: música, arte, festivales, tradiciones y la agenda cultural de Cafayate, Cachi, San Carlos y la región.",
  tecnologia: "Tecnología y conectividad en el norte argentino: internet, telecomunicaciones e innovación en el Valle Calchaquí y el NOA.",
};

export function categoryDescription(slug: string, name: string): string {
  return DESCRIPTIONS[slug] ?? `Noticias de ${name} del Valle Calchaquí y el NOA en Killa TV.`;
}
