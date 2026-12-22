export type FaqItem = { q: string; a: string };
export type FaqSection = { title: string; items: FaqItem[] };

export const FAQ: FaqSection[] = [
  {
    title: "Qué es FixMyCity",
    items: [
      { q: "¿FixMyCity es una página del municipio?", a: "No. FixMyCity es una herramienta ciudadana creada por GAIA para que reportes problemas de tu calle y lleguen al municipio responsable. En esta etapa piloto trabaja con el GAM de Colcapirhua." },
      { q: "¿Qué datos de mí recibe FixMyCity?", a: "Solo la ubicación del problema, la foto, la nota de voz y la descripción que tú adjuntes. Si quieres, también un celular o correo para seguimiento. No pedimos nombre ni contraseña. El detalle está en la política de privacidad." },
    ],
  },
  {
    title: "Usar FixMyCity",
    items: [
      { q: "¿Cómo hago un reporte?", a: "Toma una foto, confirma el lugar en el mapa y elige el tipo de problema. GAIA mira tu foto y sugiere el tipo y una descripción, que puedes cambiar. Toca «Enviar reporte» y guarda tu código FIX-XXXXXX." },
      { q: "¿Necesito registrarme?", a: "No. Puedes reportar sin crear cuenta. Tu teléfono guarda tus reclamos en «Mis reclamos». Si cambias de teléfono o borras los datos del navegador, ya no los verás ahí, por eso conviene anotar el código." },
      { q: "¿Puedo reportar sin señal?", a: "Sí. Si no hay conexión, el reporte queda guardado en tu teléfono y se envía solo cuando vuelva la señal." },
      { q: "¿Qué puedo reportar?", a: "Baches, basura, alumbrado público, fugas de agua, alcantarillado y otros problemas de la vía pública que le corresponden al municipio." },
      { q: "¿Qué no debo reportar con FixMyCity?", a: "Emergencias ni delitos. Si hay riesgo para la vida, llama a los servicios de emergencia. Tampoco reportes asuntos privados entre vecinos." },
      { q: "¿Los reportes son públicos?", a: "El mapa muestra el lugar, el tipo y el estado de cada reclamo para evitar duplicados. No muestra tu nombre, tu contacto, tus fotos ni tu descripción." },
      { q: "¿Para qué sirve dejar un celular o un correo?", a: "Es opcional. Sirve para que el municipio pueda contactarte si necesita más datos de tu reclamo. Solo lo ven tú y el personal de tu municipio. Por ahora FixMyCity no envía avisos a ese celular o correo: revisa el estado en «Mis reclamos» o en «Avisos»." },
    ],
  },
  {
    title: "Seguimiento",
    items: [
      { q: "¿Cómo sé si mi reclamo avanzó?", a: "Entra a «Mis reclamos» desde el mismo teléfono y abre el reclamo con tu código. Verás cada cambio de estado con su fecha." },
      { q: "¿Qué significan los estados?", a: "Recibido: tu reclamo quedó registrado en FixMyCity y espera que el municipio lo asigne. Asignado: lo tiene un área. En proceso: están trabajando en él. Resuelto: se arregló. No procede: el municipio lo cerró porque no le corresponde o no se pudo atender." },
      { q: "¿Qué hago si mi problema no se arregló?", a: "Mira el mapa de «Cerca de mí»: si ya existe un reclamo igual, toca «Me afecta también» para sumar tu apoyo. Los reclamos sin novedades por más de 30 días se marcan para su revisión." },
      { q: "¿Alguien lo marcó como resuelto y no se arregló?", a: "Abre el reclamo en «Mis reclamos» y, en «¿Se arregló?», toca «No, sigue igual». El reclamo vuelve a «En proceso» y el municipio lo ve marcado en su panel. Solo puede hacerlo quien lo reportó; si te sumaste con «Me afecta también», haz un reporte nuevo con una foto actual." },
    ],
  },
  {
    title: "Cuando algo no funciona",
    items: [
      { q: "¿Por qué dice que FixMyCity no cubre mi zona?", a: "FixMyCity está en piloto y solo recibe reportes dentro de las zonas habilitadas. Revisa que el marcador esté en el lugar correcto. Si estás en otra zona, aún no podemos recibir tu reporte." },
      { q: "¿Por qué no me deja grabar la nota de voz?", a: "Tu navegador necesita permiso para usar el micrófono. Toca el candado junto a la dirección, permite el micrófono para este sitio y vuelve a intentar. También puedes escribir la descripción." },
      { q: "¿Por qué la ubicación no es exacta?", a: "El GPS puede fallar dentro de edificios o con mala señal. Mueve el marcador en el mapa o busca la dirección en el cuadro de búsqueda." },
      { q: "¿Puedo editar o borrar mi reporte?", a: "Por ahora no. Si cometiste un error, envía uno nuevo con los datos correctos." },
    ],
  },
];
