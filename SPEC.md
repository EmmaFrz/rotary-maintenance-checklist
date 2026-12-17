# SPEC técnico — Maintenance Checklist (Rotary) digital

| | |
|---|---|
| Versión | 0.1 (borrador para desarrollo) |
| Fecha | 2026-12-02 |
| Cliente | Compressed Air Equipment and Parts, Inc. (Boca Raton, FL) |
| Plazo | 1 semana |
| Documento relacionado | `ROADMAP.md` (tareas para agentes) |

## 0. Convenciones

- **DEBE**: requisito obligatorio.
- **PROVISIONAL**: decisión que el cliente todavía no confirmó. Se implementa con el valor indicado y en un solo lugar de configuración, para poder cambiarla sin tocar el resto del código. Todas están en §19.
- Si algo no está en este documento, **no se inventa**: se anota como pregunta en §19.
- La app, el PDF y el correo van **en inglés**. Este documento está en español.

## 1. Objetivo

Reemplazar el formulario en papel "Maintenance Checklist – ROTARY" por una web en la que:

1. el técnico llena el formulario en una tablet (iPad o Android) o en una computadora;
2. el técnico y el cliente firman dibujando con el dedo, un lápiz o el mouse;
3. se genera un PDF igual al formulario de papel y se envía por correo al cliente y a la empresa;
4. los reportes se guardan 90 días en un dashboard donde se pueden ver, filtrar, descargar y reenviar.

## 2. Alcance

### 2.1 Incluido en v1

- Login de un único usuario (sin registro) con sesión de 24 h.
- Formulario "Rotary" completo, con todos los campos obligatorios y alertas de presión.
- Correo del cliente, que se ingresa después de llenar el formulario.
- Firma dibujada del técnico y del cliente.
- PDF fiel al papel, adjunto al correo.
- Envío al cliente con copia a la empresa.
- Dashboard: lista, búsqueda y filtros en el navegador, detalle, descarga del PDF y reenvío.
- Borrado automático de los reportes con más de 90 días.

### 2.2 Fuera de alcance en v1

- Otros formularios (reciprocante, secadores, etc.).
- Fotos o cualquier otro adjunto.
- Guardar clientes o equipos, autocompletado o historial por máquina.
- Roles, registro de usuarios o recuperación de contraseña desde la app.
- Modo sin conexión: la app necesita internet siempre.
- App nativa o de tienda: solo navegador.
- Integraciones (QuickBooks, CRM, etc.).
- Editar o borrar un reporte ya enviado.
- Precios, facturación o impuestos.
- GPS.
- Exportar a Excel o CSV.

## 3. Usuarios, login y sesión

- 3.1 Hay **un único usuario** y no hay roles. Tampoco hay pantalla de registro ni de "olvidé mi contraseña".
- 3.2 El usuario se crea, o se le cambia la contraseña, **solo** con el script `user:set` (§15.4), directamente en la base de datos.
- 3.3 La contraseña se guarda con **bcrypt** (costo 12). Nunca en texto plano ni en logs.
- 3.4 La sesión es una cookie `session` con un JWT firmado (HS256, `SESSION_SECRET`): `httpOnly`, `secure`, `sameSite=lax`, `path=/`.
- 3.5 La sesión dura **24 h absolutas desde el login** y no se renueva con la actividad. Al vencer:
  - las páginas redirigen a `/login?next=<ruta actual>`;
  - las APIs responden `401` y el cliente redirige al login;
  - el reporte en curso **no se pierde** (§5.6).
- 3.6 "Log out" borra la cookie y lleva al login.
- 3.7 Tras 5 intentos fallidos seguidos, el usuario queda bloqueado 15 min (`429`). Un login correcto reinicia el contador.
- 3.8 El error de login es siempre genérico: "Invalid username or password."

## 4. Pantallas

Toda la interfaz va en inglés. Se diseña primero para tablet (vertical y horizontal) y tiene que funcionar también en escritorio.

### 4.1 Barra superior (en todas las pantallas con sesión)

- Título "Maintenance Checklist".
- Pestañas **Dashboard** y **New Report**.
- Botón **Log out**.
- Si no hay conexión, un banner rojo: "No internet connection. Reconnect to send reports." (§16.1).

### 4.2 Login — `/login`

- Campos Username y Password, y botón "Log in".
- Si ya hay una sesión válida, redirige al Dashboard.

### 4.3 Dashboard — `/`

- Lista de los reportes de los últimos 90 días, del número más alto al más bajo. Arriba van los **borradores** (§5.9), del guardado más reciente al más antiguo.
- Columnas (PROVISIONAL): Form No. · Date of Inspection · Customer Name · Brand & Model · Serial No. · Sent to (correo del cliente) · Status (Draft / Sent / Failed) · Last sent. Un borrador no tiene Form No. todavía.
- Todos los filtros funcionan **en el navegador**, sin volver a pedir datos al servidor:
  - un buscador de texto que busca en el número, en todos los campos del formulario y en el correo, sin distinguir mayúsculas;
  - un rango de fechas sobre Date of Inspection (desde / hasta);
  - el estado: All, Draft, Sent o Failed.
- Cada fila tiene **View** (abre el detalle), **Download PDF** y **Resend**. Un borrador tiene **Continue** (abre New Report con sus datos) y **Delete** (pide confirmación).
- Texto fijo: "Reports are kept for 90 days."
- Estados de la pantalla:
  - cargando;
  - vacío: "No reports in the last 90 days.";
  - error, con un botón "Retry".
- En una tablet en vertical, la tabla puede tener su propio scroll horizontal o pasar a tarjetas, pero la página no debe tener scroll horizontal.

### 4.4 New Report — `/reports/new` (3 pasos)

Un indicador muestra los pasos: 1 Form → 2 Customer Email → 3 Review & Sign.

**Paso 1 — Form**

- Las secciones y campos de §6, en el mismo orden que el papel.
- Arriba aparece "Form No.: assigned when sent".
- Al tocar "Continue" se validan todos los campos (todos son obligatorios). Los campos con error quedan marcados y la página baja hasta el primero.
- Las alertas de §7 se muestran mientras se escribe.

**Paso 2 — Customer Email**

- Un solo campo, "Customer email" (`type=email`, sin autocorrección ni mayúscula automática).
- Texto de ayuda: "The report will be emailed to this address and a copy to the company."
- Se valida el formato. Botones "Back" y "Continue".
- El correo **no forma parte del formulario ni aparece en el PDF**.

**Paso 3 — Review & Sign**

- Resumen de solo lectura de todo el formulario y del correo.
- Dos recuadros de firma (§8): "Inspected By — {nombre}" y "Customer Signature", cada uno con su botón "Clear".
- Botón **Submit & Send**: solo se habilita si las dos firmas tienen trazo y hay conexión.
- Botón **Edit report**: vuelve al paso 1 y **borra las dos firmas**, después de confirmar ("Editing will clear both signatures.").
- Al tocar Submit & Send, el botón se deshabilita y muestra "Sending…" hasta recibir respuesta.

**Resultado**

- Enviado: "Report #{n} was sent to {customerEmail} with a copy to the company." Botones "New Report" y "Go to Dashboard".
- Guardado pero sin correo: "Report #{n} was saved, but the email could not be sent. You can resend it from the Dashboard."
- No guardado (fallo de red o del servidor): mensaje de error y botón "Try again". Los datos y las firmas se conservan.

### 4.5 Detalle — `/reports/[id]`

- Todos los campos, agrupados como en el papel y en solo lectura.
- Las imágenes de las dos firmas.
- Datos de envío: Sent to, Status, Times sent, First sent, Last sent y, si falló, el último error.
- Botones Download PDF, Resend y Back to Dashboard.
- Desde la app **no se puede editar ni borrar** un reporte.

## 5. Flujo y reglas del reporte

- 5.1 Un reporte corresponde a un llenado y a una sola máquina.
- 5.2 Orden de los pasos: Form → Customer Email → Review & Sign → Submit & Send. Que el correo vaya antes de las firmas es PROVISIONAL.
- 5.3 Sin las dos firmas no se puede enviar. El servidor no guarda reportes sin firmar.
- 5.4 Una vez enviado, el reporte queda **cerrado** y no se puede editar nunca.
- 5.5 Si se cambia algo después de firmar (con "Edit report"), las firmas se borran y hay que firmar de nuevo.
- 5.6 El reporte en curso se guarda en el dispositivo (PROVISIONAL):
  - Mientras se llena, todo (paso, datos, correo, firmas y `submissionId`) se guarda en `localStorage`, con la clave `rotary-draft-v1`. Así no se pierde si vence la sesión, se recarga la página o se cierra el navegador.
  - Si al abrir New Report hay algo guardado, aparece el diálogo "Continue the report in progress?" con Continue y Discard.
  - Se borra cuando el servidor confirma que guardó el reporte, aunque haya fallado el correo.
  - Esta copia del dispositivo no aparece en el Dashboard; para eso está "Save draft" (§5.9).
- 5.7 El `submissionId` (UUID v4) se genera al empezar un reporte nuevo. Sirve para que no se dupliquen reportes si se toca dos veces Submit o se reintenta (§14).
- 5.8 Al enviar, el servidor:
  1. valida la sesión y los datos (§6, §8);
  2. si ya existe un reporte con ese `submissionId`, lo devuelve sin volver a enviarlo;
  3. toma el siguiente número (§9);
  4. genera el PDF (§10);
  5. guarda el reporte con el PDF y `email_status = 'pending'`;
  6. envía el correo (§11);
  7. cambia `email_status` a `sent` o a `failed`;
  8. responde con el id, el número y el estado.

  Si falla alguno de los pasos 1 a 5, no se guarda nada y se responde con error. Si falla el paso 6, el reporte queda guardado como `failed`.

- 5.9 Borradores en el servidor (pedido del cliente: atender varios motores y firmar todo al final):
  - En cualquier paso de New Report, **Save draft** guarda en el servidor los datos y el correo, aunque estén incompletos (solo se limitan los largos). Las firmas **no** se guardan: se firman al continuar.
  - El borrador usa como id el `submissionId` del reporte. Tras guardarlo se borra la copia del dispositivo y se puede empezar otro reporte.
  - Desde el Dashboard, **Continue** abre `/reports/new?draft={id}` en el paso 1. Si el dispositivo ya tiene ese mismo reporte, se usa la copia del dispositivo (puede ser más nueva). Si tiene **otro** reporte sin guardar, aparece el diálogo "Another report is in progress" con "Save it as draft" y "Discard it".
  - Al enviar el reporte, el borrador se borra en la misma transacción. Un borrador ya enviado no se puede volver a guardar (`409`).
  - El número de formulario se asigna al enviar, no al guardar el borrador.

## 6. Campos del formulario

- Los campos se definen en **un solo archivo**, `lib/form-schema.ts`. De ahí salen el formulario, la validación (cliente y servidor, con zod), el detalle, la búsqueda y el PDF. Ningún otro archivo los lista a mano.
- Todos son **obligatorios**: no pueden quedar vacíos después de quitar los espacios.
- Todos son de **texto libre**, salvo la fecha y los dos campos de presión.
- Las longitudes máximas son PROVISIONALES. Se ajustan al maquetar el PDF (T4.2) para que todo quepa en su espacio.

| id | Etiqueta (UI y PDF) | Sección | Tipo | Máx. | Notas |
|---|---|---|---|---|---|
| inspectionDate | Date of Inspection | Header | date | — | Por defecto, hoy en `America/New_York`. Se muestra como MM/DD/YYYY |
| customerName | Customer Name | Header | text | 60 | |
| customerAddress | Customer Address | Header | textarea | 120 | Hasta 2 líneas en el PDF |
| contactPerson | Contact Person | Header | text | 60 | |
| brandModel | Brand & Model | Header | text | 40 | |
| serialNo | Serial No | Header | text | 40 | Sin autocorrección ni mayúscula automática |
| totalRunningHours | Total Running Hours | General Inspections | text | 20 | |
| pressOffLine | Press (Off Line) | General Inspections | text | 10 | En el PDF va en la misma línea que On Line: `off / on` |
| pressOnLine | Press (On Line) | General Inspections | text | 10 | |
| airendDischargeTemp | Airend Discharge Temperature | General Inspections | text | 20 | |
| oilFilterPressDrop | Oil Filter Press Drop (PSI) | General Inspections | number | — | De 0 a 999.99, hasta 2 decimales, teclado numérico. Alerta de §7 |
| separatorPressDrop | Separator Press Drop (PSI) | General Inspections | number | — | Igual que el anterior. Alerta de §7 |
| inletAirFilter | Inlet Air Filter | General Inspections | text | 20 | |
| coolantLevel | Coolant Level | General Inspections | text | 20 | |
| cleanScavengeOrificeScreen | Clean Scavenge Orifice & Screen | General Inspections | text | 20 | |
| roomAmbientTemp | Room Ambient Temperature | General Inspections | text | 20 | |
| motorGrease | Motor(s) Grease | General Inspections | text | 20 | |
| cleanOilAirRadiator | Clean Oil Air Radiator | General Inspections | text | 20 | |
| powerInput | Power Input | Electrical Inspection | text | 20 | |
| voltageFullLoad | Voltage (Full Load) | Electrical Inspection | text | 15 | |
| motorAmpL1 | Motor Amp L1 | Electrical Inspection | text | 10 | Un campo por línea (L1, L2, L3). En el PDF van en la misma fila: `Motor Amp L1 __ L2 __ L3 __` |
| motorAmpL2 | Motor Amp L2 | Electrical Inspection | text | 10 | |
| motorAmpL3 | Motor Amp L3 | Electrical Inspection | text | 10 | |
| coolantType | Coolant Type | Diagnostic Inspections — Fluid | text | 30 | |
| dewpoint | Dewpoint | Dryer Inspection | text | 15 | |
| blowOutCondenserCoils | Blow out condenser coils | Dryer Inspection | text | 15 | |
| dryerDrain | Drain | Dryer Inspection | text | 15 | |
| inlineFilterConditions | Conditions | Inline Filter | text | 15 | |
| inlineFilterDrain | Drain | Inline Filter | text | 15 | |
| comments | Comments | Comments | textarea | 700 | Obligatorio (PROVISIONAL). Hasta 8 líneas en el PDF |
| inspectedBy | Inspected By (name) | Signatures | text | 40 | Nombre del técnico; en el PDF va debajo de su firma |

Lo siguiente no forma parte de `formData`:

- `customerEmail`: se pide en el paso 2. Formato de correo válido, máximo 254 caracteres.
- `inspectorSignature` y `customerSignature`: se capturan en el paso 3 (§8).
- `formNumber`: lo asigna el servidor (§9).

## 7. Alertas de presión

- Los límites son constantes en `lib/business-rules.ts`:
  - `OIL_FILTER_LIMIT_PSI = 25`
  - `SEPARATOR_LIMIT_PSI = 9` (PROVISIONAL: el papel dice "9-12" y falta saber si es 9 o 12).
- Hay alerta cuando el valor es **mayor que** el límite. Si es igual, no hay alerta.
- En pantalla, junto al campo, aparece la etiqueta roja "CHANGE" con el texto "Greater than {limit} psi — change the filter/separator". Se actualiza mientras se escribe.
- La alerta **no impide** enviar el reporte.
- En el PDF, la alerta no aparece (PROVISIONAL, `SHOW_CHANGE_IN_PDF = false`). Si se activa, se imprime "CHANGE" en rojo a la derecha del valor.
- El texto "NOTE" del papel se imprime siempre en el PDF, tal cual.

## 8. Firmas

- Se usa la librería **signature_pad** dentro de un componente propio, `SignaturePad`.
- Funciona con dedo, lápiz (Apple Pencil o stylus) y mouse, mediante pointer events.
- Mientras se firma, la página **no** debe desplazarse ni hacer zoom (`touch-action: none` en el canvas).
- El canvas se escala según `devicePixelRatio` para que el trazo se vea nítido.
- Girar la tablet o cambiar el tamaño de la ventana **no borra** la firma: se guarda con `toData()` y se restaura con `fromData()`.
- Cada firma tiene su botón "Clear". Una firma vacía no es válida.
- Trazo negro sobre fondo transparente, exportado como PNG (data URL).
- El servidor solo acepta `data:image/png;base64,` que sea un PNG válido (comprueba la cabecera) y que pese 500 KB o menos por firma.
- Las firmas se guardan en la base de datos como bytes (PNG).

## 9. Número de formulario

- Se usa la secuencia de Postgres `report_number_seq`. El número se asigna **solo al enviar**, no al abrir el formulario; así los reportes abandonados no gastan números.
- El número es único y creciente. Si un envío falla antes de guardarse puede quedar un salto, y eso es aceptable.
- El número inicial es PROVISIONAL y se fija antes de salir a producción con `form-number:set` (§15.4). Si se sigue usando papel, conviene elegir un rango que no choque con los números impresos (por ejemplo, 291052).
- Se muestra tal cual, sin ceros a la izquierda, en rojo y arriba a la derecha del PDF, como en el papel.

## 10. PDF

### 10.1 General

- Se genera en el servidor con **pdf-lib** y **@pdf-lib/fontkit**.
- Tamaño **Letter** (612 × 792 pt), vertical y de una sola página.
- Debe verse **igual al formulario de papel**: misma distribución, textos, títulos, líneas y recuadros. Se redibuja en vectores; la foto no se usa como fondo.
- Se **incrusta** una fuente TTF sans-serif de licencia libre (por ejemplo, Noto Sans o Liberation Sans). Las fuentes estándar de PDF no soportan todos los acentos y caracteres especiales.
- Las etiquetas van en negro y los valores en azul oscuro (`#1F3A93`, PROVISIONAL), para que parezcan escritos a mano.
- Nombre del archivo: `Maintenance-Checklist-{formNumber}.pdf`.
- Metadatos: Title "Maintenance Checklist {formNumber}" y Author "Compressed Air Equipment and Parts, Inc.".
- El PDF se genera **una sola vez**, al enviar, y se guarda. Las descargas y los reenvíos usan **ese mismo archivo**; no se regenera.

### 10.2 Distribución

De arriba hacia abajo, según la foto del formulario. El esquema abrevia algunos textos; en el PDF van completos, como en §6.

```
+--------------------------------------------------------------------------+
|                                                         291052  (rojo)   |
| [logo de la empresa]                    Maintenance Checklist - ROTARY   |
|  (nombre y "Parts & Service!!!")        ===============================  |
|                                     Ph. 561-213-7679 · www.caepinc.com   |
| Date of Inspection: ___________         Brand & Model: ______________    |
| Customer Name:      ___________         Serial No:     ______________    |
| Customer Address:   ___________                                          |
|                     ___________                                          |
| Contact Person:     ___________                                          |
| +--------------------------------+-------------------------------------+ |
| | General Inspections            | Electrical Inspection   POWER INPUT | |
| | Total Running Hours     _____  |                              _____  | |
| | Press (Off Line/On Line) __/__ | Voltage (Full Load)          _____  | |
| | Airend Discharge Temp.  _____  | Motor Amp  L1 ___ L2 ___ L3 ___     | |
| | Oil Filter Press Drop   _____  |-------------------------------------| |
| | Separator Press Drop    _____  | Diagnostic Inspections              | |
| | Inlet Air Filter        _____  | FLUID                               | |
| | Coolant Level           _____  |   o Coolant Type            _____   | |
| | Clean Scavenge Orifice  _____  |-------------------------------------| |
| | Room Ambient Temp.      _____  | Dryer Inspection                    | |
| | Motor(s) Grease         _____  | Dewpoint                    _____   | |
| | Clean OIL AIR Radiator  _____  | Blow out condenser coils    _____   | |
| |                                | Drain                       _____   | |
| |                                |-------------------------------------| |
| |                                | Inline Filter                       | |
| |                                | Conditions _____     Drain _____    | |
| +--------------------------------+-------------------------------------+ |
| NOTE:                                                                    |
| Oil Filter Press Drop (PSI) Greater than 25 psi (CHANGE)                 |
| Separator Press Drop (PSI) Greater than 9-12 psi (CHANGE)                |
|                                                                          |
| Comments                                                                 |
| ______________________________________________________________ (x8)      |
|                                                                          |
| Inspected By: [firma técnico]          Customer Signature: [firma]       |
|               {nombre}                                                   |
|                                                                          |
| By: Compressed Air Equipment and Parts Inc, Boca Raton Fl, Ph. 561-213-7679 · www.caepinc.com |
+--------------------------------------------------------------------------+
```

Los textos fijos son iguales a los del papel, con dos correcciones (PROVISIONAL):

- Membrete: el logo de la empresa (`lib/pdf/assets/logo.png`, que ya incluye "Compressed Air Equipment and Parts, Inc." y "Parts & Service!!!") y, bajo el título, "Ph. 561-213-7679 · www.caepinc.com".
- "Maintenance Checklist - ROTARY", en negrita y subrayado.
- "NOTE:", "Oil Filter Press Drop (PSI) Greater than 25 psi (CHANGE)" y "Separator Press Drop (PSI) Greater than 9-12 psi (CHANGE)". En el papel falta el ")" después de "(PSI" en la segunda línea; aquí se corrige.
- "Inspected By :". El papel dice "Inspectied"; aquí se corrige.
- Pie: "By: Compressed Air Equipment and Parts Inc, Boca Raton Fl, Ph. 561-213-7679 · www.caepinc.com".

Logo: entregado por el cliente (2026-12-06). Se dibuja arriba a la izquierda como membrete, escalado y sin deformarse. El mismo logo aparece en la web (barra superior y login, `public/logo.png`).

### 10.3 Ajuste del texto

- Campos de una línea: se escriben a 10 pt y, si no caben, se reducen hasta 7 pt. Si aun así no caben, se cortan con "…" y se registra un aviso. Con los máximos de §6 no debería ocurrir.
- Customer Address: hasta 2 líneas.
- Comments: se reparte en las 8 líneas a 10 pt, y puede bajar hasta 8 pt.
- Firmas: el PNG se escala para caber en su recuadro (unos 200 × 55 pt) sin deformarse y se apoya sobre la línea. El nombre del técnico va debajo de su firma, a 8 pt.
- Ningún texto puede montarse sobre otro ni salirse de la página.

### 10.4 Herramienta de muestra

- El script `npm run pdf:sample` genera dos archivos para revisarlos a ojo:
  - `tmp/sample.pdf`, con datos de ejemplo;
  - `tmp/sample-max.pdf`, con todos los campos en su longitud máxima y firmas de prueba.

## 11. Correo

- Se envía por **SMTP con nodemailer**, con la cuenta que dará el cliente (pendiente, §19).
- Todo el envío pasa por una sola función, `sendReportEmail(report)`, en `lib/email/`. Así se puede cambiar el método (por ejemplo, a Microsoft Graph o a un servicio de envío) sin tocar el resto del código.
- Destinatarios:
  - **To**: el correo del cliente.
  - **Cc**: `COMPANY_EMAIL` (PROVISIONAL que vaya en Cc).
  - **Reply-To**: `COMPANY_EMAIL`.
  - **From**: `MAIL_FROM`.
- Adjunto: **solo el PDF** del reporte (`application/pdf`). Sin imágenes, sin logo incrustado y sin otros archivos.
- El mensaje va en texto plano y en un HTML simple equivalente.
- Asunto y cuerpo (PROVISIONAL, pendientes de aprobación del cliente):

```
Subject: Maintenance Checklist #{formNumber} – {customerName}

Hello,

Please find attached the maintenance checklist for the inspection performed on {MM/DD/YYYY}
({brandModel}, S/N {serialNo}).

If you have any questions, reply to this email or call us at 561-213-7679.

Thank you,
Compressed Air Equipment and Parts, Inc.
Boca Raton, FL
```

- El reenvío usa el mismo PDF guardado, los mismos destinatarios (cliente y copia a la empresa) y el mismo asunto. El destinatario no se puede cambiar.
- Si el envío falla, se guarda un resumen del error técnico en `email_error` (sin datos personales) y el estado queda en `failed`.
- Timeout de SMTP: 20 s.

## 12. Retención de 90 días

- Cuando `created_at` tiene más de 90 días (`RETENTION_DAYS = 90`), se borra el reporte completo: datos, firmas y PDF.
- Una tarea programada llama cada día a `GET /api/cron/purge` (Vercel Cron, §18). La llamada necesita `Authorization: Bearer {CRON_SECRET}`; sin él, responde `401`.
- Además, todas las consultas del dashboard y del detalle filtran `created_at >= now() - 90 días`, por si la tarea no se ejecutó.
- Un reporte borrado ya no se puede ver, descargar ni reenviar (`404`).
- Los borradores siguen la misma regla sobre `updated_at`: si no se guardan en 90 días, la tarea diaria los borra y el dashboard deja de mostrarlos.

## 13. Base de datos (PostgreSQL)

Se usa el ORM **Drizzle** con migraciones (`drizzle-kit`). Esquema de referencia:

```sql
CREATE SEQUENCE report_number_seq START WITH 1;

CREATE TABLE users (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username           text NOT NULL UNIQUE,
  password_hash      text NOT NULL,
  failed_login_count integer NOT NULL DEFAULT 0,
  locked_until       timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reports (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id       uuid NOT NULL UNIQUE,
  form_number         bigint NOT NULL UNIQUE,
  form_data           jsonb NOT NULL,              -- campos de §6, validados con el schema
  customer_email      text NOT NULL,
  inspector_signature bytea NOT NULL,              -- PNG
  customer_signature  bytea NOT NULL,              -- PNG
  pdf                 bytea NOT NULL,              -- el PDF exacto que se envió
  email_status        text NOT NULL CHECK (email_status IN ('pending','sent','failed')),
  email_error         text,
  send_count          integer NOT NULL DEFAULT 0,  -- solo envíos exitosos
  first_sent_at       timestamptz,
  last_sent_at        timestamptz,
  created_by          uuid NOT NULL REFERENCES users(id),
  created_at          timestamptz NOT NULL DEFAULT now()  -- momento de la firma y el envío
);

CREATE INDEX reports_created_at_idx ON reports (created_at);

CREATE TABLE drafts (                              -- borradores (§5.9)
  id                  uuid PRIMARY KEY,            -- el submissionId del reporte
  form_data           jsonb NOT NULL,              -- puede estar incompleto
  customer_email      text NOT NULL,
  created_by          uuid NOT NULL REFERENCES users(id),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
```

- No hay tablas de clientes ni de equipos.
- `email_status` guarda el resultado del **último** intento de envío. `send_count`, `first_sent_at` y `last_sent_at` solo cuentan los envíos exitosos.
- En Drizzle, `bytea` puede necesitar un `customType`.

## 14. API (Route Handlers de Next.js, runtime Node.js)

Todas las rutas necesitan sesión, salvo el login y el cron. Las entradas y respuestas son JSON, salvo el PDF. Se validan con zod, usando el mismo schema que el cliente.

| Método y ruta | Entrada | Respuesta |
|---|---|---|
| `POST /api/auth/login` | `{ username, password }` | `204` + cookie · `401` credenciales incorrectas · `429` usuario bloqueado |
| `POST /api/auth/logout` | — | `204` y borra la cookie |
| `GET /api/reports` | — | `200` con la lista de los últimos 90 días, por número descendente, **sin** firmas ni PDF: `id, formNumber, formData, customerEmail, emailStatus, emailError, sendCount, firstSentAt, lastSentAt, createdAt` |
| `GET /api/reports/[id]` | — | `200` con lo mismo más `inspectorSignature` y `customerSignature` (data URL PNG) · `404` |
| `GET /api/reports/[id]/pdf` | — | `200 application/pdf` con `Content-Disposition: attachment; filename="Maintenance-Checklist-{n}.pdf"` · `404` |
| `POST /api/reports` | `{ submissionId, formData, customerEmail, inspectorSignature, customerSignature }` | `201 { id, formNumber, emailStatus }` · `200` con lo mismo si el `submissionId` ya existía (no se reenvía) · `400 { errors }` · `401` |
| `POST /api/reports/[id]/resend` | — | `200 { emailStatus, sendCount, lastSentAt, emailError }` · `404` |
| `GET /api/drafts` | — | `200` con los borradores de los últimos 90 días, del guardado más reciente: `id, formData, customerEmail, createdAt, updatedAt` |
| `GET /api/drafts/[id]` | — | `200` con lo mismo para un borrador · `404` |
| `PUT /api/drafts/[id]` | `{ formData, customerEmail }` (campos vacíos permitidos) | `200` con el borrador · `400 { errors }` · `409` si ese reporte ya se envió |
| `DELETE /api/drafts/[id]` | — | `204` · `404` |
| `GET /api/cron/purge` | header `Authorization: Bearer {CRON_SECRET}` | `200 { deleted, deletedDrafts }` · `401` |

- Las rutas que generan PDF o envían correo llevan `export const runtime = 'nodejs'` y `maxDuration` de 30 s o más.
- `POST /api/reports` acepta cuerpos de hasta 2 MB.
- Los errores de servidor responden `500 { error: "Something went wrong" }`, sin detalles internos.

## 15. Stack, estructura y configuración

### 15.1 Stack

| Parte | Elección |
|---|---|
| Lenguaje | TypeScript en modo estricto |
| Framework | Next.js, versión estable actual, con App Router (front y back en un solo proyecto) |
| Estilos | Tailwind CSS |
| Validación | zod, compartido entre cliente y servidor |
| Base de datos | PostgreSQL: Neon en producción y Docker en local |
| ORM | Drizzle ORM + drizzle-kit |
| Sesión | `jose` (JWT) en cookie |
| Contraseñas | `bcryptjs` |
| Firma | `signature_pad` |
| PDF | `pdf-lib` + `@pdf-lib/fontkit` |
| Correo | `nodemailer` |
| Tests | Vitest (unitarios) + Playwright (E2E) |
| Hosting | Vercel, con Vercel Cron |
| Runtime | Node.js LTS |

### 15.2 Estructura de carpetas

```
app/
  login/page.tsx
  (app)/layout.tsx                 # barra superior, pestañas y banner sin conexión
  (app)/page.tsx                   # Dashboard
  (app)/reports/new/page.tsx       # New Report (3 pasos)
  (app)/reports/[id]/page.tsx      # Detalle
  api/auth/login/route.ts
  api/auth/logout/route.ts
  api/reports/route.ts             # GET lista, POST enviar
  api/reports/[id]/route.ts
  api/reports/[id]/pdf/route.ts
  api/reports/[id]/resend/route.ts
  api/cron/purge/route.ts
components/                        # SignaturePad, FormSection, Field, ReportTable, ...
lib/
  form-schema.ts                   # ÚNICA definición de campos + zod
  business-rules.ts                # límites, retención, sesión, datos de la empresa
  env.ts                           # lectura y validación de variables de entorno
  auth/                            # session.ts, password.ts, rate-limit.ts
  db/                              # schema.ts, client.ts, queries.ts
  pdf/                             # generate.ts, layout.ts, text-fit.ts, assets/ (fuente, logo)
  email/                           # send.ts, template.ts
  draft/                           # guardado local del reporte en curso
middleware.ts                      # protección de rutas (o el archivo equivalente según la versión de Next.js)
scripts/                           # set-user.ts, set-form-number.ts, pdf-sample.ts
drizzle/                           # migraciones
tests/                             # unit/ y e2e/
docker-compose.yml                 # postgres + mailpit
.env.example
vercel.json                        # cron
README.md
```

### 15.3 Variables de entorno

`lib/env.ts` las valida al arrancar.

| Variable | Ejemplo | Para qué |
|---|---|---|
| `DATABASE_URL` | `postgres://...` | Postgres (en Neon, la cadena "pooled") |
| `SESSION_SECRET` | 32 o más caracteres aleatorios | Firmar la cookie de sesión |
| `SMTP_HOST` | `smtp.example.com` | Servidor de correo |
| `SMTP_PORT` | `465` | |
| `SMTP_SECURE` | `true` | `true` para TLS directo (465); `false` para STARTTLS (587) |
| `SMTP_USER` / `SMTP_PASS` | | Credenciales de la cuenta de envío |
| `MAIL_FROM` | `"Compressed Air Equipment and Parts <service@example.com>"` | Remitente |
| `COMPANY_EMAIL` | `service@example.com` | Copia (Cc) y Reply-To |
| `CRON_SECRET` | valor aleatorio | Proteger la tarea de borrado |

Las constantes de negocio van en `lib/business-rules.ts`, no en variables de entorno, porque el navegador también las usa:

- `OIL_FILTER_LIMIT_PSI = 25`
- `SEPARATOR_LIMIT_PSI = 9`
- `SHOW_CHANGE_IN_PDF = false`
- `RETENTION_DAYS = 90`
- `SESSION_HOURS = 24`
- `LOGIN_MAX_ATTEMPTS = 5`
- `LOGIN_LOCK_MINUTES = 15`
- `APP_TIMEZONE = 'America/New_York'`
- los textos fijos de la empresa para el PDF y el correo.

### 15.4 Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta el servidor local |
| `npm run db:migrate` | Aplica las migraciones |
| `npm run user:set -- --username <u> --password <p>` | Crea el usuario o le cambia la contraseña |
| `npm run form-number:set -- <n>` | Hace que el próximo reporte tenga el número `n` |
| `npm run pdf:sample` | Genera los PDFs de muestra (§10.4) |
| `npm test` | Corre los tests unitarios |
| `npm run test:e2e` | Corre los tests E2E |
| `npm run lint` / `npm run typecheck` | Revisan la calidad del código |

### 15.5 Entorno local

- `docker-compose.yml` levanta **Postgres** y **Mailpit** (SMTP en el puerto 1025 y bandeja web en el 8025), para probar los correos sin enviarlos de verdad.
- `.env.example` trae todas las variables apuntando a esos servicios.

## 16. Requisitos no funcionales

### 16.1 Dispositivos y uso

- Navegadores soportados:
  - iPad con Safari (versión actual de iPadOS y la anterior);
  - tablets Android con la versión actual de Chrome;
  - escritorio con las versiones actuales de Chrome, Edge, Safari y Firefox.
- Funciona en vertical y en horizontal, sin scroll horizontal de la página. No debe romperse en anchos de 360 px.
- Los elementos táctiles miden al menos 44 × 44 px. Los campos usan letra de 16 px o más, para evitar el zoom automático de iOS.
- Cada campo abre el teclado adecuado: `inputmode="decimal"` en las presiones y `type="email"` en el correo.
- La app necesita internet siempre. Si `navigator.onLine` es falso, aparece el banner rojo y se deshabilitan Submit & Send y Resend. No hay cola de envíos sin conexión.

### 16.2 Rendimiento

- El Dashboard está listo en menos de 2 s con 500 reportes.
- Submit & Send (PDF y correo) tarda normalmente menos de 10 s.

### 16.3 Seguridad

- Solo HTTPS (lo da Vercel).
- Cookie `httpOnly`, `secure` y `sameSite=lax`. En cada `POST` se comprueba que el header `Origin` sea el del propio sitio.
- Todas las páginas y APIs están protegidas, salvo el login y el cron.
- Contraseñas con bcrypt de costo 12, bloqueo por intentos (§3.7) y mensaje de error genérico.
- Los secretos van solo en variables de entorno, y `.env` queda fuera de git.
- Los logs no llevan datos personales; solo el id y el número del reporte.
- Cabeceras:
  - `X-Frame-Options: DENY` (o CSP `frame-ancestors 'none'`);
  - `Referrer-Policy: no-referrer`;
  - `X-Content-Type-Options: nosniff`.
- El servidor valida todo lo que recibe; no confía en la validación del navegador.
- Al entregar, `npm audit` no muestra vulnerabilidades altas ni críticas.

## 17. Criterios de aceptación

| # | Criterio |
|---|---|
| AC-01 | Un login correcto lleva al Dashboard. Uno incorrecto muestra el mensaje genérico. Tras 5 fallos, el usuario queda bloqueado 15 min. |
| AC-02 | Pasadas 24 h del login, cualquier acción lleva al login. Al volver a entrar, el reporte en curso sigue ahí. |
| AC-03 | Sin sesión, las páginas redirigen al login y las APIs responden 401. |
| AC-04 | No se puede pasar del paso 1 con campos vacíos, y cada campo con error queda marcado. |
| AC-05 | Oil Filter en 25 no da alerta; en 25.01 aparece "CHANGE". Lo mismo con Separator y su límite. La alerta no impide enviar. |
| AC-06 | Con un correo de formato inválido no se puede pasar del paso 2. |
| AC-07 | Submit & Send está deshabilitado si falta una firma. "Clear" borra la firma, y "Edit report" borra las dos después de confirmar. |
| AC-08 | Se puede firmar con el dedo en iPad y en Android, con lápiz y con mouse. La página no se mueve al firmar, y girar la tablet no borra la firma. |
| AC-09 | Al enviar se asigna el siguiente número, y llega un correo al cliente con copia a la empresa: asunto y texto en inglés y un único adjunto PDF. |
| AC-10 | Tocar dos veces Submit & Send crea un solo reporte y envía un solo correo. |
| AC-11 | El PDF es Letter, de una página, con la misma distribución que el papel. Incluye todos los valores, las dos firmas, el nombre del técnico y el número en rojo. Con datos de longitud máxima, nada se superpone ni se sale. |
| AC-12 | Si falla el SMTP, el reporte queda guardado como "Failed" y se puede reenviar. |
| AC-13 | El Dashboard muestra solo los últimos 90 días, del más nuevo al más viejo. La búsqueda y los filtros de fecha y estado funcionan sin recargar. |
| AC-14 | El detalle muestra todos los datos y las firmas, sin ninguna forma de editar. |
| AC-15 | Download PDF descarga exactamente el PDF que se envió. |
| AC-16 | Resend pide confirmación, envía el mismo PDF a los mismos destinatarios y actualiza el estado, las veces enviado y la fecha. |
| AC-17 | La tarea de borrado elimina los reportes de más de 90 días, y sin `CRON_SECRET` responde 401. |
| AC-18 | Sin conexión aparece el banner y no se puede enviar ni reenviar. |
| AC-19 | Toda la interfaz, el PDF y el correo están en inglés, con fechas en formato MM/DD/YYYY. |

## 18. Despliegue y entrega

1. Crear las cuentas a nombre del cliente: GitHub (repositorio privado), Vercel y Neon. Invitar al desarrollador como colaborador en cada una.
2. Crear la base de datos en Neon y poner `DATABASE_URL` en Vercel.
3. Cargar en Vercel todas las variables de §15.3 para producción.
4. Configurar en `vercel.json` la tarea diaria:
   ```json
   { "crons": [{ "path": "/api/cron/purge", "schedule": "0 9 * * *" }] }
   ```
   Las 09:00 UTC son las 4–5 a. m. en Florida. Si la variable `CRON_SECRET` existe, Vercel la envía en `Authorization: Bearer {CRON_SECRET}`.
5. Desplegar y ejecutar `db:migrate`, `user:set` con las credenciales del cliente y `form-number:set` con el número inicial.
6. Hacer una prueba de humo en producción: login, un reporte real enviado a un correo de prueba, descarga y reenvío.
7. Probar en las tablets reales (iPad y Android).
8. Entregar un `README.md` que explique:
   - cómo cambiar la contraseña;
   - cómo cambiar el número del formulario;
   - dónde están las variables de entorno;
   - cómo cambiar la cuenta de correo;
   - cómo ver los logs.

## 19. Pendientes y decisiones provisionales

### 19.1 Pendientes del cliente

| # | Tema | Valor provisional | ¿Bloquea? |
|---|---|---|---|
| P1 | Límite del separador: ¿9 o 12 psi? | 9 psi | No |
| P2 | ¿"CHANGE" aparece también en el PDF? | No | No |
| P3 | Número inicial del formulario | Se fija con el script | Sí, para producción |
| P4 | Cuenta de correo de envío: proveedor (Gmail/Workspace, Microsoft 365 u otro) y credenciales | Mailpit en local | Sí, para producción |
| P5 | Dirección de correo de la empresa para la copia | — | Sí, para producción |
| P6 | Texto y asunto del correo | El de §11 | No |
| P7 | Archivo original o escaneo nítido del formulario, y logo | Se redibuja desde la foto. Logo recibido el 2026-12-06 | No |
| P8 | Presupuesto mensual, plan de hosting y dominio propio | Vercel + Neon, con la dirección `*.vercel.app` | Sí, para producción |
| P9 | Acceso del desarrollador: ¿solo a las cuentas o también un segundo usuario en la app? | Solo a las cuentas | No |

Notas:

- P4: en Microsoft 365, el envío por SMTP con usuario y contraseña puede estar desactivado. Si es así, se cambia el método dentro de `lib/email/` (Microsoft Graph u otro servicio de envío).
- P8: el plan gratuito de Vercel es solo para uso personal no comercial, así que para un cliente corresponde el plan de pago (confirmar el precio al contratar). Si el presupuesto es cero, se evalúa otro hosting; el código no cambia, salvo la tarea programada.

### 19.2 Propuestas por confirmar

Ya están implementadas así por defecto.

| # | Propuesta |
|---|---|
| D1 | Orden de los pasos: Form → Customer Email → Review & Sign. |
| D2 | El correo del cliente no aparece en el PDF. |
| D3 | Date of Inspection con selector de fecha, que muestra hoy por defecto, en formato MM/DD/YYYY. |
| D4 | "Inspected By" lleva el nombre en texto y la firma dibujada; en el PDF, el nombre va debajo de la firma. |
| D5 | El reporte en curso se guarda en el dispositivo para no perderlo (§5.6). |
| D6 | Columnas y filtros del Dashboard (§4.3). |
| D7 | La copia a la empresa va en Cc. |
| D8 | PDF en tamaño Letter, valores en azul y las dos erratas del papel corregidas. |
| D9 | Comments es obligatorio, como el resto de los campos. |
| D10 | Si falla el correo, el reporte queda guardado y se reenvía desde el Dashboard. |
| D11 | Longitudes máximas de §6. |
