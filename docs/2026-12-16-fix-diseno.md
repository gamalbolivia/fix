# FIX, submarca de GAIA: diseño

Fecha: 2026-12-16. Estado: pendiente de aprobación.

## Intención
FIX es una plataforma para que ciudadanos reporten problemas urbanos (baches, basura, alumbrado, agua) a su gobierno municipal. GAIA (Government Artificial Intelligence Agent) pone la IA: clasifica, detecta duplicados y enruta cada reporte al área responsable. Se reconstruye desde cero a partir de la app de SEMAPA Repara (propia del usuario), mejorando lo observado en ella y en la app de Innova Cochabamba.

## Principio rector: mejorar todo
SEMAPA Repara tiene unos 10 años y se hizo con la tecnología de entonces. De ella solo se toma la idea del flujo; nada se hereda tal cual. Todo se rediseña con tecnología actual:
- **Identidad y diseño:** marca FIX nueva, sistema de diseño propio, modo claro y oscuro, botones y campos grandes, tipografía legible en cualquier pantalla.
- **Reporte:** captura en un solo paso con GPS automático y foto comprimida; la IA propone categoría y descripción desde la foto; se pueden enviar varias fotos y un audio.
- **Velocidad:** envío inmediato con progreso, confirmación y número de seguimiento; listas que cargan al instante, con estados de carga y errores claros.
- **Sin conexión:** el reporte se guarda en el teléfono y se envía solo al volver la señal; mapa en caché, sin descargas manuales de 30 MB.
- **Seguimiento:** línea de tiempo por reclamo (recibido, asignado, en proceso, resuelto), con aviso al ciudadano.
- **Participación:** mapa de reclamos cercanos, detección de duplicados y "me afecta también".
- **Acceso:** inicio de sesión que se recuerda (correo, teléfono o Google), sin códigos de validación manuales.
- **Municipio:** panel web con mapa de calor, filtros, asignación por área, tiempos de respuesta y exportación.
- **Calidad:** accesible (WCAG), rápida en teléfonos modestos y con mala conexión, y segura (datos protegidos, política de privacidad actual).
- **Alcance:** multi-municipio y en varios idiomas (español primero; quechua después).

## Metas
- Reportar en menos de un minuto: foto, categoría, ubicación y detalle opcional.
- Seguimiento con estados visibles; "Mis reclamos" y "Otros reclamos".
- IA de GAIA: clasifica la foto, detecta duplicados cercanos y enruta al área.
- Envío directo, sin pasar por WhatsApp.
- Funciona para varios municipios, con marca FIX de GAIA.
- Panel web para el personal municipal.

## No metas
- No es app nativa de tienda en esta etapa.
- No atiende emergencias.
- No copia código, logos ni textos de SEMAPA Repara, de Innova Cochabamba ni de FixMyStreet.

## Antimetas (fracaso aunque funcione)
- Mapa que se cierra al hacer zoom.
- Sesión que no se recuerda.
- Campos o fotos duplicados.
- Texto ilegible en celular.

## Restricciones
- Marca: FIX no usa "SEMAPA Repara" ni "FixMyStreet".
- Idioma inicial: español.
- Mapa y ubicación libres: GPS del dispositivo más datos de OpenStreetMap.

## Enfoques considerados
1. Reutilizar el código de SEMAPA Repara: rápido, pero hay dudas sobre a quién pertenece el código. Descartado por el usuario.
2. Reconstrucción limpia con replica-skill (elegido): sin riesgo de derechos, permite mejorar todo.
3. Clonar FixMyStreet (código abierto, AGPL): pensado para el Reino Unido y obliga a publicar los cambios. Descartado.

Mapas, entre tres opciones:
- A. Servidores públicos de OSM: gratis, solo para piloto.
- B. OSM vía proveedor con plan gratuito: estable, con límites y clave.
- C. Autoalojado: sin límites, más trabajo inicial.
Elegido: empezar con A con capa intercambiable y pasar a C cuando un municipio firme.

Formato: web responsive que se ajusta a celular y tablet (decisión del usuario). Instalable en el teléfono.

## Decisiones técnicas (calls del asistente, corregibles)
- Next.js, Supabase (base de datos, autenticación y fotos) y Vercel.
- Cámara y GPS desde el navegador.
- Capa de mapas intercambiable (Leaflet o MapLibre).

## Pendiente para el constructor
- Enlace o acceso a SEMAPA Repara para el análisis completo (replica-recon).
- Lista final de categorías y áreas municipales de enrutamiento.
- Modelo de IA para clasificar fotos (a definir en el plan).
- Municipio piloto.
