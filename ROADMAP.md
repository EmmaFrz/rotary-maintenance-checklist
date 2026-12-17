# ROADMAP — Maintenance Checklist (Rotary) digital

Plazo: 7 días · Fecha: 2026-12-02 · Referencia: `SPEC.md`. Si este documento y el SPEC no coinciden, manda el SPEC.

## Reglas para los agentes

- Lee `SPEC.md` completo antes de empezar. Cada tarea indica qué secciones aplican.
- No inventes requisitos. Si algo no está en el SPEC, no lo hagas: anótalo en el PR como pregunta.
- Lo marcado como PROVISIONAL en el SPEC se implementa con su valor por defecto, en un solo lugar: `lib/business-rules.ts`, `lib/form-schema.ts` o `lib/email/template.ts`.
- Los campos del formulario solo se definen en `lib/form-schema.ts`.
- Cada tarea va en una rama y un PR pequeño. Nombre de la rama: `t<id>-<nombre-corto>` (por ejemplo, `t3.4-signature-pad`).
- Antes de entregar, `lint`, `typecheck` y los tests tienen que pasar. Cada tarea trae sus propios tests.
- La interfaz, el PDF, el correo y el código van en inglés.
- Nunca subas secretos ni el archivo `.env`, y nunca escribas datos personales en los logs.
- Marca la casilla solo cuando se cumpla todo lo de "Hecho cuando".

Leyenda: `[ ]` pendiente · `[x]` hecha · 👤 la hace una persona, no un agente.

## Orden y paralelismo

```
Fase 0 (personas) ─────────────────────────────────────────────┐
Fase 1 Fundaciones ─┬─ Pista A: Fase 2  Login y sesión ────────┤
                    ├─ Pista B: Fase 3  Formulario ────────────┤
                    ├─ Pista C: Fase 4  PDF ───────────────────┼─► Fase 5 Envío ─► Fase 6 Dashboard ─► Fase 7 Retención ─► Fase 8 Calidad y entrega
                    └─ Pista D: T5.1    Módulo de correo ──────┘
```

- Cuando termina la Fase 1, las pistas A, B, C y D se pueden trabajar a la vez.
- T5.2 (enviar el reporte) junta todo: necesita T1.4, T1.6, T2.4, T4.2 y T5.1.
- La interfaz del Dashboard (T6.2) puede empezar con datos de prueba en cuanto exista T6.1.

## Calendario sugerido

| Día | Trabajo |
|---|---|
| 1 | Fase 0, Fase 1 y Fase 2 |
| 2 | T3.1–T3.3 y T3.6 · en paralelo, T4.1 y T5.1 |
| 3 | T3.4, T3.5 y T3.7 · T4.2 |
| 4 | T4.3 · Fase 5 |
| 5 | Fase 6 · Fase 7 |
| 6 | T8.1 y T8.2 · despliegue de prueba y T8.5 (tablets reales) |
| 7 | T8.3, T8.4 y T8.6 · ajustes finales |

---

## Fase 0 — Preparación 👤

- [ ] **H0.1 Cuentas a nombre del cliente** · SPEC §18
  - Crear GitHub (repositorio privado), Vercel y Neon, e invitar al desarrollador en cada una.
- [ ] **H0.2 Datos del correo** · SPEC §19 (P4, P5)
  - Conseguir el proveedor y las credenciales de la cuenta de envío (SMTP) y la dirección de la empresa para la copia.
  - *Bloquea la salida a producción. Tiene que llegar a más tardar el día 5.*
- [ ] **H0.3 Pendientes del cliente** · SPEC §19
  - Responder P1–P9 y confirmar D1–D11.
- [ ] **H0.4 Formulario original** · SPEC §19 (P7)
  - Conseguir el archivo original o un escaneo nítido. Es opcional, pero acelera la Fase 4.
- [ ] **H0.5 Tablets de prueba**
  - Tener un iPad y una tablet Android disponibles para el día 6.

## Fase 1 — Fundaciones

- [x] **T1.1 Proyecto base** · depende de: — · SPEC §15.1, §15.2
  - Next.js (App Router) con TypeScript estricto, Tailwind, ESLint y Prettier.
  - Vitest y Playwright configurados, con un test de ejemplo cada uno.
  - Las carpetas de SPEC §15.2 creadas.
  - Scripts `dev`, `lint`, `typecheck`, `test` y `test:e2e`.
  - Hecho cuando: `npm run dev` levanta y `lint`, `typecheck` y `test` pasan.
- [x] **T1.2 Variables de entorno y reglas de negocio** · depende de: T1.1 · SPEC §15.3
  - `lib/env.ts` valida con zod todas las variables al arrancar y da un error claro si falta alguna.
  - `lib/business-rules.ts` tiene todas las constantes de §15.3: límites, retención, sesión, zona horaria y textos de la empresa.
  - `.env.example` completo.
  - Hecho cuando: si falta una variable, el error se entiende; `env.ts` tiene tests.
- [x] **T1.3 Entorno local** · depende de: T1.1 · SPEC §15.5
  - `docker-compose.yml` con Postgres y Mailpit.
  - El README explica cómo levantar todo en local.
  - Hecho cuando: con `.env.example` copiado, `docker compose up` + `npm run dev` funcionan.
- [x] **T1.4 Base de datos** · depende de: T1.2, T1.3 · SPEC §13
  - Esquema de Drizzle para `users`, `reports` y `report_number_seq`, con `customType` para `bytea` si hace falta.
  - Primera migración y el script `npm run db:migrate`.
  - `lib/db/client.ts` funciona tanto con el Postgres local como con Neon.
  - Hecho cuando: la migración crea todo en una base vacía y un test inserta y lee un reporte.
- [x] **T1.5 Scripts de operación** · depende de: T1.4 · SPEC §3.2, §9, §15.4
  - `user:set` crea el usuario o lo actualiza, con la contraseña en bcrypt de costo 12.
  - `form-number:set <n>` hace que el próximo reporte reciba el número `n`.
  - Hecho cuando: los dos funcionan en local y están documentados en el README.
- [x] **T1.6 Definición única de campos** · depende de: T1.1 · SPEC §6
  - `lib/form-schema.ts` define los 29 campos con id, etiqueta, sección, tipo, máximo y orden, y deriva de esa lista el schema de zod.
  - También hay schemas de zod para `customerEmail`, para las firmas (data URL PNG de 500 KB o menos) y para el cuerpo completo de `POST /api/reports`.
  - Hecho cuando: hay tests de obligatorios, máximos, números (0–999.99, 2 decimales), fecha y correo.

## Fase 2 — Login y sesión (Pista A)

- [x] **T2.1 Sesión y contraseñas** · depende de: T1.2 · SPEC §3
  - `lib/auth/session.ts` crea y verifica el JWT (jose, HS256) con la cookie de §3.4 y un vencimiento absoluto de 24 h.
  - `lib/auth/password.ts` genera y verifica el hash con bcryptjs.
  - Hecho cuando: hay tests con un token válido, uno vencido y uno manipulado.
- [x] **T2.2 API de login y logout** · depende de: T1.4, T2.1 · SPEC §3.6–3.8, §14
  - `POST /api/auth/login` y `POST /api/auth/logout`.
  - Tras 5 fallos, bloqueo de 15 min (`429`), siempre con mensaje genérico.
  - Comprobación del header `Origin` en los POST.
  - Hecho cuando: hay tests de login correcto, incorrecto, bloqueo y desbloqueo.
- [x] **T2.3 Página de login** · depende de: T2.2 · SPEC §4.2
  - Formulario con Username y Password, errores y estado de carga.
  - Con sesión activa, va directo al Dashboard. Respeta `?next=`.
  - Hecho cuando: hay E2E de login correcto e incorrecto.
- [x] **T2.4 Protección de rutas** · depende de: T2.1 · SPEC §3.5, §16.3
  - Middleware: sin sesión, las páginas van a `/login?next=…` y las APIs responden `401`. Excepciones: login y cron.
  - Helper en el cliente: ante un `401`, redirige al login con `next`.
  - Hecho cuando: un E2E comprueba la redirección y un test comprueba el `401` en cada API.
- [x] **T2.5 Layout con sesión** · depende de: T2.4 · SPEC §4.1, §16.1, §16.3
  - Barra superior con las pestañas Dashboard y New Report y el botón Log out.
  - Banner sin conexión y un hook reutilizable `useOnline()`.
  - Cabeceras de seguridad de §16.3.
  - Hecho cuando: se navega entre pestañas y el banner aparece al cortar la red (E2E con `context.setOffline`).

## Fase 3 — Formulario New Report (Pista B)

- [x] **T3.1 Paso 1: formulario** · depende de: T1.6 · SPEC §4.4, §6, §16.1
  - Se construye a partir de `form-schema.ts`, por secciones y en el orden del papel.
  - La fecha muestra por defecto el día de hoy en `America/New_York`.
  - Teclado adecuado en cada campo, `maxLength`, letra de 16 px o más y elementos táctiles de 44 px o más.
  - Dos columnas en horizontal y una en vertical.
  - "Continue" valida, marca los errores y baja hasta el primero.
  - Hecho cuando: un E2E valida los campos obligatorios en viewport de iPad y de Android.
- [x] **T3.2 Alertas CHANGE** · depende de: T3.1 · SPEC §7
  - Etiqueta roja en vivo cuando el valor supera el límite. No impide enviar.
  - Hecho cuando: hay tests con 25, 25.01 y el límite del separador.
- [x] **T3.3 Paso 2: correo del cliente** · depende de: T3.1 · SPEC §4.4
  - Campo de correo con validación, texto de ayuda y botones Back y Continue.
  - Hecho cuando: hay tests con un correo válido y uno inválido.
- [x] **T3.4 Componente SignaturePad** · depende de: T1.1 · SPEC §8
  - Con signature_pad: funciona con dedo, lápiz y mouse, con `touch-action: none` y escala según `devicePixelRatio`.
  - Conserva el trazo al girar o cambiar el tamaño.
  - Tiene "Clear", detecta si está vacío con `isEmpty()` y exporta PNG.
  - Hecho cuando: un E2E dibuja con mouse y con eventos táctiles, gira el viewport y la firma sigue ahí.
- [x] **T3.5 Paso 3: revisión y firmas** · depende de: T3.3, T3.4 · SPEC §4.4, §5
  - Resumen de solo lectura y las dos firmas: "Inspected By — {nombre}" y "Customer Signature".
  - Submit & Send solo se habilita con las dos firmas y con conexión.
  - "Edit report" vuelve al paso 1 y borra las firmas tras confirmar.
  - Hecho cuando: un E2E comprueba cuándo se habilita el botón y que las firmas se borren.
- [x] **T3.6 Guardado local del reporte en curso** · depende de: T3.1 · SPEC §5.6, §5.7
  - Guarda en `localStorage` (`rotary-draft-v1`) el paso, los datos, el correo, las firmas y el `submissionId`.
  - Al abrir New Report, pregunta Continue / Discard. El guardado se borra cuando el servidor confirma que recibió el reporte.
  - Hecho cuando: un E2E recarga la página a mitad del reporte y lo recupera.
- [x] **T3.7 Pantalla de resultado** · depende de: T3.5 · SPEC §4.4
  - Cubre tres casos: enviado, guardado sin correo, y no guardado (con "Try again", que conserva todo).
  - Hecho cuando: los tres casos se ven bien con respuestas simuladas del API.

## Fase 4 — PDF (Pista C)

- [x] **T4.1 Maqueta del PDF** · depende de: T1.6 · SPEC §10.1, §10.2
  - `lib/pdf/` dibuja el formulario completo en tamaño Letter con pdf-lib + fontkit y una fuente TTF incrustada.
  - Incluye los textos fijos, las líneas, los recuadros, el número en rojo y el espacio del logo.
  - `npm run pdf:sample` genera `tmp/sample.pdf`.
  - Hecho cuando: el PDF de muestra se parece al papel y tiene todos los textos fijos.
- [x] **T4.2 Ajuste de texto y firmas** · depende de: T4.1 · SPEC §10.3
  - Reducción del tamaño de letra, dirección en 2 líneas, Comments en 8 líneas y corte con "…" con aviso.
  - Firmas escaladas en su recuadro, con el nombre del técnico debajo.
  - Opción `SHOW_CHANGE_IN_PDF`.
  - Genera también `tmp/sample-max.pdf`, con todos los campos en su longitud máxima.
  - Hecho cuando: un test comprueba que ningún texto se sale de su recuadro y `sample-max.pdf` no tiene superposiciones.
- [ ] **T4.3 Revisión visual** 👤 · depende de: T4.2
  - Comparar `sample.pdf` y `sample-max.pdf` con la foto del formulario y pedir ajustes.
  - Hecho cuando: el responsable lo aprueba.

## Fase 5 — Envío

- [x] **T5.1 Módulo de correo** (Pista D) · depende de: T1.2 · SPEC §11
  - `lib/email/send.ts` con `sendReportEmail(report)`, usando nodemailer:
    - To: el cliente;
    - Cc y Reply-To: la empresa;
    - From: `MAIL_FROM`;
    - timeout de 20 s.
  - `lib/email/template.ts` arma el asunto y el cuerpo de §11, en texto y en HTML.
  - El único adjunto es el PDF.
  - Hecho cuando: un test contra Mailpit comprueba los destinatarios, el asunto, el cuerpo y que haya un solo adjunto PDF.
- [x] **T5.2 API para enviar el reporte** · depende de: T1.4, T1.6, T2.4, T4.2, T5.1 · SPEC §5.8, §9, §14
  - `POST /api/reports`: valida, evita duplicados con `submissionId`, toma el número de la secuencia, genera el PDF, guarda, envía y actualiza el estado.
  - Runtime Node, `maxDuration` de 30 s o más y cuerpo de hasta 2 MB.
  - Hecho cuando: hay tests de envío correcto, datos inválidos (400), doble envío (un solo reporte) y SMTP caído (queda `failed`).
- [x] **T5.3 Conectar el formulario con el API** · depende de: T3.5, T3.6, T3.7, T5.2
  - Submit & Send llama al API y maneja los errores y los tres resultados.
  - Ante un 401, manda al login y luego vuelve al reporte.
  - Borra el guardado local cuando el servidor confirma.
  - Hecho cuando: un E2E completo hace login → llenar → correo → firmar → enviar, y el correo llega a Mailpit.

## Fase 6 — Dashboard

- [x] **T6.1 API de lectura** · depende de: T1.4, T2.4 · SPEC §12, §14
  - `GET /api/reports` (sin firmas ni PDF) y `GET /api/reports/[id]` (con firmas), solo de los últimos 90 días.
  - Hecho cuando: hay tests de la lista, el detalle, el 404 y la exclusión de los reportes viejos.
- [x] **T6.2 Tabla y filtros** · depende de: T6.1, T2.5 · SPEC §4.3
  - Columnas, orden, búsqueda y filtros de fecha y estado, todo en el navegador.
  - Estados de carga, vacío y error, y el aviso de 90 días.
  - Sin scroll horizontal de la página en una tablet en vertical.
  - Hecho cuando: un E2E filtra por texto, fecha y estado.
- [x] **T6.3 Detalle** · depende de: T6.1 · SPEC §4.5
  - Todos los campos en solo lectura, las firmas y los datos de envío.
  - Hecho cuando: un E2E abre un reporte y comprueba sus datos.
- [x] **T6.4 Descargar PDF** · depende de: T6.1 · SPEC §10.1, §14
  - `GET /api/reports/[id]/pdf` y los botones en la tabla y en el detalle.
  - Hecho cuando: el archivo descargado es idéntico al guardado (mismo hash).
- [x] **T6.5 Reenviar** · depende de: T6.1, T5.1 · SPEC §11, §14
  - `POST /api/reports/[id]/resend`, con confirmación y actualización del estado en pantalla. Se deshabilita sin conexión.
  - Hecho cuando: un E2E reenvía y en Mailpit aparece el segundo correo con el mismo adjunto.

## Fase 7 — Retención

- [x] **T7.1 Borrado a los 90 días** · depende de: T1.4 · SPEC §12, §18
  - `GET /api/cron/purge` protegido con `CRON_SECRET`, y `vercel.json` con la tarea diaria.
  - Hecho cuando: un test comprueba que solo se borra lo de más de 90 días y que sin el secreto responde 401.

## Fase 8 — Calidad, despliegue y entrega

- [x] **T8.1 E2E completo** · depende de: Fases 2–7 · SPEC §17
  - Playwright con viewports de iPad y de tablet Android, con un test por cada criterio de aceptación que se pueda automatizar.
  - Hecho cuando: todos pasan.
- [x] **T8.2 Revisión de seguridad** · depende de: Fases 2–7 · SPEC §16.3
  - Repasar la lista de §16.3 y correr `npm audit`.
  - Hecho cuando: todo se cumple o queda anotado como riesgo aceptado.
- [x] **T8.3 Despliegue a producción** · depende de: H0.1, H0.2, T8.1 · SPEC §18
  - Variables en Vercel, migraciones en Neon, `user:set`, `form-number:set` y cron activo.
  - Hecho cuando: la app responde en la URL de producción y el login funciona.
  - Simulado en local mientras faltan H0.1 y H0.2: `npm run mock:start` + `npm run test:smoke` (ver `docs/mock-production.md`).
  - Despliegue de **prueba** hecho en la cuenta de Vercel del desarrollador: https://rotary-maintenance-checklist.vercel.app (Neon + correo de prueba Ethereal; migraciones, usuario y número inicial desde `npm run vercel-build`; responde y el login funciona). Marcada el 2026-12-03 por decisión del responsable con este despliegue de prueba; al pasar a las cuentas y el SMTP del cliente (H0.1, H0.2) hay que repetir los pasos de README §2.
- [x] **T8.4 Prueba de humo en producción** 👤 · depende de: T8.3
  - Enviar un reporte real a un correo de prueba, descargarlo y reenviarlo.
  - Automatizada contra el simulacro local y contra el despliegue de prueba (`npm run test:smoke` con `SMOKE_BASE_URL`: 9/9 en escritorio, Android e iPad). Marcada el 2026-12-03 por decisión del responsable; repetir en la producción del cliente.
- [ ] **T8.5 Prueba en tablets reales** 👤 · depende de: T5.3, T6.5, H0.1, H0.5
  - En un despliegue de prueba (preview de Vercel), con un iPad (Safari) y una tablet Android (Chrome):
    - llenar un reporte;
    - firmar con el dedo;
    - enviarlo;
    - girar la pantalla;
    - revisar el PDF recibido.
  - Cada problema que aparezca se anota como tarea nueva.
- [x] **T8.6 README de operación y entrega** · depende de: T8.3 · SPEC §18
  - Explica cómo cambiar la contraseña, el número del formulario y la cuenta de correo, dónde están las variables, cómo ver los logs y cómo desplegar.
  - Hecho cuando: otra persona puede seguirlo sin ayuda.

## Cambios pedidos después de la entrega

- [x] **C1 Borradores en el servidor** · SPEC §4.3, §5.9, §12, §13, §14
  - "Save draft" en New Report guarda el reporte incompleto, sin firmas; el Dashboard lo muestra como Draft con Continue y Delete. Al enviarlo, el borrador desaparece.
  - Hecho cuando: un E2E guarda dos motores, termina uno desde el Dashboard (firma y envío) y el otro sigue como borrador.
