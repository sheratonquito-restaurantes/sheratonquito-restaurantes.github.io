# 🎉 Fiesta Anual · Hotel Sheraton Quito

Página web para la fiesta anual del hotel:

1. **Bienvenida** con código QR: cada persona escanea, escribe su nombre y aparece en la pantalla. Arriba del QR hay un contador (ej.: `23 / 50 registrados`).
2. Cuando se llega a la meta aparece el botón **"¡Ya estamos todos! Continuar ▶"**.
3. **Ruleta 1** con las personas registradas.
4. **Ruleta 2** con la lista completa del Excel.
5. **Nominaciones** (ej.: "El mejor amigo"): candidatos con foto, se vota con el QR desde el celular y con un clic se revela el ganador.
6. **Cierre** con el resumen de todos los ganadores.

Hay 12 temáticas. La principal es **Sheraton Quito**, con los colores oficiales del hotel (negro, beige y dorado) y su logo. Las otras son: Gala Sheraton, Noche de los Óscares, Fiesta Vallenata, Fiesta de Barrio, Disco Neón 80s, Navidad, Noche Tropical, Fiesta Mexicana, Años 20 · Gatsby, Carnaval, Año Nuevo). Cada una cambia los colores, las letras, los adornos, los colores de la ruleta y la música de fondo.

---

## 1. Publicarla en GitHub (sin instalar nada)

1. Entra a <https://github.com> con la cuenta del hotel.
2. Arriba a la derecha: **+ → New repository**.
   - Nombre: `fiesta-anual` (o el que quieras).
   - Marca **Public** → **Create repository**.
3. En el repositorio nuevo: **Add file → Upload files**.
4. Arrastra **todo el contenido** de la carpeta `C:\Proyectos\fiesta-anual-sheraton`:
   `index.html`, la carpeta `css`, la carpeta `js`, `LEEME.md` y los ejemplos.
   (Arrastra las carpetas completas, no solo los archivos sueltos.)
5. Abajo: **Commit changes**.
6. Ve a **Settings → Pages**:
   - *Source*: **Deploy from a branch**
   - *Branch*: **main** y carpeta **/ (root)** → **Save**.
7. En 1–2 minutos la página queda en:
   `https://NOMBRE-DE-LA-CUENTA.github.io/fiesta-anual/`

> Si ya usan la cuenta `sheratonquito-restaurantes`, la dirección sería
> `https://sheratonquito-restaurantes.github.io/fiesta-anual/`

---

## 2. Las dos direcciones

| Dirección | Para qué |
|---|---|
| `https://sheratonquito-restaurantes.github.io/fiesta/admin/` | **Administración y pantalla del proyector.** Al abrir muestra solo la portada (logo y nombre de la fiesta). Para entrar: botón discreto **🔒 Ingresar** abajo a la derecha → **usuario (o correo) y contraseña**. |
| `https://sheratonquito-restaurantes.github.io/fiesta/` | Pública. Si alguien la abre, solo ve un mensaje para escanear el QR. No tiene controles. |

Los QR de la pantalla llevan a la dirección pública, nunca a la de administración.

### Usuarios

- La **primera vez** que se abre `/fiesta/admin/` en una computadora, se crea el usuario **Administrador** (nombre, usuario o correo, contraseña).
- Después, en **⚙️ → 🔐 Usuarios**, el Administrador crea a los demás y les asigna la contraseña:
  - **Administrador:** puede cambiar toda la configuración y crear usuarios.
  - **Operador:** prepara y maneja la fiesta: en ⚙️ ve General, Temática, Música, Ruletas, Nominaciones y Registrados. **No ve** Conexión, Usuarios ni Respaldo.
- Las contraseñas se guardan **cifradas**. Con el **guardado en GitHub** conectado (ver abajo), los usuarios son los mismos en todas las computadoras.
- Para salir: botón **🚪** en la barra de abajo.

### 💾 Guardado en GitHub (todo queda en el repositorio, año por año)

Todo lo que se prepara (configuración, nominaciones con fotos, lista del Excel, usuarios) y lo que pasa en la fiesta (registros, votos y ganadores) se guarda en este mismo repositorio, en la carpeta `fiesta/guardado/<año>/`. Los archivos están **cifrados** con una **clave de guardado**: el repositorio es público, pero sin la clave nadie puede leerlos. Cada año queda guardado y sirve de base para el siguiente.

**A) Crear el permiso de GitHub (una vez al año, lo hace quien administra el repositorio)**

1. En GitHub: foto de perfil → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. Nombre: `Fiesta anual - guardado`. Vencimiento: **1 año**.
3. **Resource owner:** `sheratonquito-restaurantes`.
4. **Repository access:** *Only select repositories* → `sheratonquito-restaurantes.github.io`.
5. **Permissions → Repository permissions → Contents: Read and write** (nada más).
6. **Generate token** y copia el texto que empieza con `github_pat_` (solo se muestra una vez). Si la organización pide aprobar el permiso, apruébalo en la configuración de la organización.

**B) Configurar el guardado (una sola vez)**

1. Inventa una **clave de guardado** larga (mínimo 10 caracteres, por ejemplo una frase) y guárdala bien: sin ella no se pueden leer los datos.
2. En la computadora donde está preparada la fiesta, como Administrador: **⚙️ → 📶 Conexión → 💾 Guardado en GitHub** → clave → **Conectar** → pega el permiso `github_pat_…` → **Configurar el guardado** → **⬆ Guardar en 2026 lo de esta computadora**.

El permiso queda guardado en el repositorio **cifrado** con la clave; las demás computadoras solo necesitan la clave.

**C) Las demás computadoras (la tuya, la del proyector)**

En la portada de `/fiesta/admin/` → **🔒 Ingresar** → **💾 Conectar esta computadora al guardado en GitHub** → la clave → **⬇ Usar lo guardado**. Luego se ingresa con los usuarios guardados.

**D) Guardar**

- Se guarda solo unos segundos después de cada cambio (los registros de la noche, cada 2 minutos).
- En la barra de abajo: **💾 Guardar** (hay cambios sin guardar: clic para guardar ya, o **Ctrl+S**) · **✔ Guardado** · **⚠ No se guardó** (sin internet o permiso vencido: clic para reintentar) · **💾 Solo en esta computadora** (esa computadora no está conectada).
- Al cerrar la página con cambios sin guardar, el navegador avisa.

**E) El año siguiente**

⚙️ → 📶 Conexión → **📅 Cambiar de año / año nuevo** → **📋 Empezar 2027 con la base de 2026**: copia la configuración, nominaciones, lista y usuarios del año anterior (con QR nuevos y sin registros viejos). El año anterior queda guardado tal cual para consultarlo. Recuerda crear un permiso nuevo cuando venza el anterior (paso A) y pegarlo de nuevo.

> La música propia (MP3) no se guarda en GitHub: se sube en cada computadora (⚙️ → Música).
> GitHub Pages en cuentas gratuitas no permite hacer la página privada; por eso la administración pide usuario y contraseña y todo lo guardado va cifrado.

## 3. Preparar la fiesta (en la computadora que va al proyector)

Abre la dirección de **administración**, ingresa con tu usuario y mueve el mouse: abajo a la derecha aparecen los controles. Pulsa **⚙️** (o la tecla **C**).

La primera pantalla es la **portada**: el logo del hotel al centro con el nombre de la fiesta, brillos, confeti y música (la música empieza al primer clic o tecla). Con **espacio** o **▶** se pasa a la pantalla del QR.

| Pestaña | Qué se configura |
|---|---|
| 🏠 General | Nombre del evento, subtítulo, mensaje, **para cuántas personas es**, logo (por defecto el **logo oficial del hotel**, que se toma del catálogo; se puede cambiar por otro), pedir el área, qué partes de la fiesta se usan y el texto de cierre |
| 🎨 Temática | Elegir el estilo de la fiesta |
| 🎵 Música | Encender/apagar, volumen, música de la temática o **tu propia canción MP3**, efectos de sonido |
| 🎡 Ruleta 1 | Título, premio y **quién gana**: el primero que salga, **mejor de 3** (1.º y 2.º eliminados, 3.º gana) u otro orden (ej.: gana el 5.º) |
| 🎡 Ruleta 2 | Lo mismo + **subir el Excel** con todos los nombres + no repetir a quienes ganaron en la Ruleta 1 |
| 🏆 Nominaciones | Crear nominaciones, poner candidatos con **nombre y foto**, ordenarlas |
| 👥 Registrados | Ver la lista, agregar a alguien a mano, quitar repetidos, descargar la lista |
| 📶 Conexión | **Guardado en GitHub** (clave, año, año nuevo), estado de la conexión con los celulares y "Empezar evento nuevo" (solo Administrador) |
| 💾 Respaldo | Descargar / cargar toda la configuración (para pasarla a otra computadora) |

**Importante:** la configuración se guarda en el navegador de esa computadora. Si la preparas en una y proyectas en otra, usa **💾 Respaldo → Descargar** y luego **Cargar** en la otra.

### El Excel

- Formato `.xlsx` o `.csv` (si es `.xls` antiguo, guárdalo como `.xlsx`).
- Se usa la primera hoja. Si hay una columna **"Nombre"** (y **"Apellido"**), se juntan. Si no hay encabezados, se toma la primera columna.
- Hay un ejemplo: `ejemplo-lista.xlsx`.

---

## 4. El día de la fiesta

1. Abre la página en la computadora del proyector y pulsa **F** (pantalla completa).
2. Haz un clic en cualquier parte para que empiece la música (el navegador lo exige).
3. La gente escanea el QR y se registra. Cuando llega a la meta, pulsa **Continuar**.
4. En la ruleta: **¡GIRAR!** (o barra espaciadora). Si es "mejor de 3", gira 3 veces: los dos primeros salen eliminados y el tercero gana.
   - **🎁 Otro premio** vuelve a sortear con los que quedan (el ganador ya no entra).
   - El premio se puede escribir directamente en la pantalla de la ruleta.
5. En las nominaciones: la gente escanea el QR y vota. Pulsa **🥁 Revelar ganador**. Si hay empate, aparece **Desempatar al azar**.
6. **Continuar ▶** pasa a la siguiente parte.

### Teclas rápidas

| Tecla | Acción |
|---|---|
| Espacio / Enter | Girar la ruleta / revelar ganador / cerrar el anuncio |
| → / ← | Siguiente / anterior pantalla |
| F | Pantalla completa |
| M | Música sí / no |
| C | Configuración |

---

## 5. ¿Cómo llegan los registros y votos a la pantalla?

Por internet. **Sin configurar nada** funciona con dos servidores públicos y gratuitos (EMQX y HiveMQ) al mismo tiempo, y **los datos viajan cifrados**: solo quien tiene el QR del evento puede leerlos.

Si prefieren un servicio propio del hotel, pueden usar **Firebase** (gratis):

1. Entra a <https://console.firebase.google.com> → **Agregar proyecto** (ej.: `fiesta-sheraton`).
2. Menú **Compilación → Realtime Database → Crear base de datos** (ubicación: Estados Unidos) → modo **bloqueado**.
3. Pestaña **Reglas**, pega esto y **Publicar**:
   ```json
   {
     "rules": {
       "fiesta": {
         "$evento": { ".read": true, ".write": true }
       }
     }
   }
   ```
4. Copia la dirección que aparece arriba (algo como `https://fiesta-sheraton-default-rtdb.firebaseio.com`).
5. En la página: **⚙️ → 📶 Conexión**, pégala y pulsa **Probar Firebase**.

---

## 6. Consejos

- Para revisar todas las pantallas sin gente: **⚙️ → 👥 Registrados → 🧪 Agregar personas de prueba** y avanza con ▶ o el menú ☰. Antes de la fiesta bórralas con **Borrar todos los registros**.
- Prueben **antes** con 2 o 3 celulares (usando datos móviles y el Wi-Fi del salón).
- Para borrar las pruebas: **⚙️ → 📶 Conexión → Empezar evento nuevo** (los registros, votos y ganadores empiezan en cero; la configuración y las fotos se mantienen; el QR cambia).
- Un celular = un registro. Si alguien no tiene celular, agrégalo en **👥 Registrados**.
- Usa fotos pequeñas para los candidatos (la página igual las reduce).
- Si se recarga la página, no se pierde nada: registros, votos y ganadores quedan guardados.

## Archivos

```
index.html          → la página pública (registro y voto)
admin/index.html    → administración y pantalla del proyector (con usuario y contraseña)
css/estilos.css     → diseño y temáticas
js/app.js           → pantallas, ruletas, nominaciones y configuración
js/temas.js         → las 12 temáticas (colores, adornos, música)
js/musica.js        → música generada y efectos de sonido
js/conexion.js      → conexión en vivo con los celulares
js/nube.js          → guardado en GitHub (cifrado, por año)
guardado/           → (la crea la página) archivos cifrados de cada año
js/excel.js         → lectura del Excel / CSV
ejemplo-lista.xlsx  → ejemplo de lista para la Ruleta 2
```
