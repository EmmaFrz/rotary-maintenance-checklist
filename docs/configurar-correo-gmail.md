# Cómo configurar su correo de Gmail para que la app envíe los reportes

**Para quién es:** la persona encargada de la cuenta de correo de la empresa. No hace falta saber de informática.
**Tiempo:** unos 15 minutos.
**Costo:** gratis. Gmail permite enviar unos 500 correos al día. Cada reporte cuenta como 2 (cliente + copia a la empresa), así que alcanza para unos 250 reportes diarios.

Ahora mismo la app usa un **buzón de prueba**: los correos no llegan a nadie. Al terminar esta guía, los reportes saldrán desde **su** cuenta de Gmail y llegarán de verdad a los clientes.

---

## Antes de empezar

Necesita:

- Una cuenta de Gmail que será la que envía los reportes. Puede ser una nueva solo para esto, por ejemplo `reportes.caep@gmail.com`. Los clientes verán esta dirección como remitente.
- Su teléfono móvil a mano: Google le pedirá confirmar algunos pasos.
- Acceso a la cuenta de **Vercel** donde está publicada la app. Si no lo tiene, haga solo la Parte 1 y siga las indicaciones del final de esa parte.

---

## Parte 1 · Crear una "contraseña de aplicación" en Gmail

La app **no usa** su contraseña normal de Gmail. Google le da una contraseña especial de 16 letras que sirve solo para que la app envíe correos. Se puede borrar cuando quiera, sin afectar a su cuenta.

### Paso 1 · Activar la verificación en dos pasos

Si ya la tiene activada, pase al paso 2.

1. Entre en **https://myaccount.google.com** con la cuenta de Gmail que enviará los reportes.
2. En el menú de la izquierda, haga clic en **Seguridad**.
3. Busque **Verificación en dos pasos** y haga clic.
4. Siga las instrucciones de Google: normalmente le pide su número de móvil y le envía un código por SMS.
5. Al final debe decir **Activada**.

### Paso 2 · Crear la contraseña de aplicación

1. Abra **https://myaccount.google.com/apppasswords**. Si Google le pide su contraseña otra vez, escríbala.
2. En **Nombre de la aplicación** escriba `Maintenance Checklist` y pulse **Crear**.
3. Aparece una ventana con una contraseña de **16 letras** en cuatro grupos, por ejemplo `abcd efgh ijkl mnop`.
4. **Cópiela ahora.** Google no vuelve a mostrarla. Si la pierde, puede borrarla y crear otra.

> **Si en el paso 2 Google dice que la opción no está disponible:** casi siempre falta activar la verificación en dos pasos (Paso 1). Si la cuenta es de empresa (Google Workspace), puede que el administrador tenga desactivadas las contraseñas de aplicación; pídale que las active.

### Paso 3 · Anote estos datos

| Dato | Qué poner |
|---|---|
| Dirección de Gmail | La cuenta que acaba de usar, por ejemplo `reportes.caep@gmail.com` |
| Contraseña de aplicación | Las 16 letras, **sin espacios**, por ejemplo `abcdefghijklmnop` |
| Correo de la empresa para las copias | La dirección donde la empresa quiere recibir una copia de cada reporte. Puede ser la misma de Gmail |

**Si no va a hacer la Parte 2 usted mismo:** envíe estos datos a la persona que mantiene la app **por un canal privado** (por teléfono o por un mensaje que borre después), nunca por un correo normal ni por un grupo. Con eso termina su parte.

---

## Parte 2 · Poner los datos en la app (Vercel)

1. Entre en **https://vercel.com** y abra el proyecto **rotary-maintenance-checklist**.
2. Arriba, haga clic en **Settings** y, en el menú de la izquierda, en **Environment Variables**.
3. Verá una lista de nombres en mayúsculas. Para cada fila de esta tabla, busque el nombre, pulse los **tres puntos (⋯)** a su derecha, elija **Edit**, cambie el valor y pulse **Save**:

   | Nombre | Valor nuevo |
   |---|---|
   | `SMTP_HOST` | `smtp.gmail.com` |
   | `SMTP_PORT` | `465` |
   | `SMTP_SECURE` | `true` |
   | `SMTP_USER` | Su dirección de Gmail |
   | `SMTP_PASS` | La contraseña de aplicación de 16 letras, sin espacios |
   | `MAIL_FROM` | `"Compressed Air Equipment and Parts" <su-direccion@gmail.com>` (con las comillas y los signos `< >`, y **la misma** dirección de Gmail) |
   | `COMPANY_EMAIL` | El correo de la empresa para las copias |

4. Los cambios **no se aplican solos**. Arriba, haga clic en **Deployments**. En la primera fila (la más reciente), pulse los **tres puntos (⋯)** y elija **Redeploy**. Confirme con **Redeploy**.
5. Espere a que el estado diga **Ready** (1 o 2 minutos).

---

## Parte 3 · Probar que funciona

1. Abra la app e inicie sesión.
2. Haga un reporte de prueba y, en el paso **Customer Email**, escriba **su propio correo**, no el de un cliente.
3. Firme y pulse **Submit & Send**.
4. Debe ver: *"Report #… was sent to … with a copy to the company."*
5. Revise su bandeja de entrada (y la carpeta de spam la primera vez): debe llegar el correo con el PDF adjunto. En la carpeta **Enviados** de Gmail también aparecerá.

### Si dice que no se pudo enviar

El reporte **queda guardado igualmente**. En el Dashboard aparece como **Failed**. Al abrirlo, en **Last error** se ve un código:

| Código | Qué significa | Qué hacer |
|---|---|---|
| `EAUTH` | Gmail rechazó el usuario o la contraseña | Revise `SMTP_USER` y `SMTP_PASS` (16 letras, sin espacios). Si no, cree otra contraseña de aplicación |
| `ESOCKET`, `ETIMEDOUT` o `ECONNECTION` | No se pudo conectar con Gmail | Revise `SMTP_HOST` = `smtp.gmail.com`, `SMTP_PORT` = `465` y `SMTP_SECURE` = `true` |
| `EENVELOPE` | La dirección del destinatario no es válida | Revise el correo del cliente |

Después de corregir algo en Vercel, repita el **Redeploy** (Parte 2, punto 4). Luego abra el reporte en el Dashboard y pulse **Resend**.

---

## Preguntas frecuentes

**¿La app puede leer mis correos?** No. La contraseña de aplicación solo se usa para enviar.

**¿Y si quiero dejar de usar esta cuenta?** En https://myaccount.google.com/apppasswords borre la contraseña "Maintenance Checklist". La app dejará de poder enviar hasta que se configure otra.

**¿Qué pasa si cambio la contraseña normal de Gmail?** Google borra automáticamente las contraseñas de aplicación. Tendrá que crear una nueva (Parte 1, paso 2) y cambiar `SMTP_PASS` en Vercel (Parte 2).

**¿Puedo usar Outlook o Hotmail en lugar de Gmail?** Microsoft limita cada vez más este tipo de envío en las cuentas personales, así que recomendamos Gmail. Si la empresa tiene Microsoft 365, consulte con quien mantiene la app.
