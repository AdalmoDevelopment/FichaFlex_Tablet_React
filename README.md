# FichaFlex Tablets

App de fichaje para las tablets de las delegaciones. Los empleados pasan su tarjeta NFC y fichan
entrada, salida, comida, pausas, viajes con vehículo y peticiones de anticipo. Funciona en modo
kiosko (pantalla completa, sin marco, se reabre sola si se cierra).

## Cómo está montada

```
Tablet (Windows)
└─ Electron (electron/main.cjs) ── ventana kiosko con el build de React (dist/)
   ├─ API local Express :3000 (api/index.js) ── MySQL de FichaFlex (registros_new, pausas, ...)
   │                                         └─ FlexA /api/notifications/emit (avisos)
   └─ SQLite local (electron/local.db) ── modo offline, DESACTIVADO (ver abajo)
```

- **Frontend**: React + Vite + Tailwind (`src/`). Pantalla principal en `src/pages/MainPage.jsx`,
  fichaje en `src/pages/FichajesPage.jsx`.
- **Modo offline: desactivado** desde el commit `96aadce` por conflictos al fusionar los datos
  locales con los del servidor. Sin conexión, la tablet muestra "Dispositivo sin conexión" y no
  deja fichar. El código (`FichajesPageOffline.jsx`, `electron/db.cjs`, la sincronización en
  `NetworkContext.jsx`) sigue en el repo, comentado o sin usar.
- **API local** (`api/index.js`): la arranca Electron al iniciar. Además de los endpoints,
  manda cada minuto un latido a la tabla `tablets` (versión, IP, `last_conn`) que FlexA muestra
  en *Config > Tablets*.
- **Notificaciones**: los anticipos y los fichajes en día no laboral se envían a FlexA, que decide
  destinatarios y plantilla según la regla del `event_type` en *Config → Notificaciones*.
- **Logs**: `logs.json` en la raíz del proyecto (arranques, caídas del renderer, errores globales).

## Instalar una tablet nueva

Requisitos en la tablet: **Git** y **Node.js** instalados, y acceso de red al servidor MySQL y a FlexA.

1. Copia `setup.ps1` a la tablet y rellena `$notificationsApiKey` con la api key de la app
   registrada en FlexA (`POST /api/config/notification-apps`). **No la commitees** en el repo.
2. Abre PowerShell **como administrador** y ejecuta:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\setup.ps1
   ```
3. El script te pedirá los datos del `.env` (backend, BD, credenciales de Microsoft y si es tablet
   de test) y después:
   - clona el repo en `C:\FichaFlex_Tablet_React` (rama `main`, o `pre-prod` si es de test),
   - ejecuta `npm install`, compila y arranca la app,
   - crea en el escritorio los accesos directos **Start_FichaFlex** y **Ver_Config_ENV**,
   - crea el autoarranque al iniciar sesión (carpeta Startup),
   - programa la tarea **FichaFlex_AutoStart_Diario** (01:00) que vuelve a ejecutar el setup,
   - abre el ping (ICMP) en el firewall para que FlexA pueda comprobar si la tablet está encendida.
4. **Revisa el `.env`** (acceso directo *Ver_Config_ENV*). El setup escribe valores por defecto de
   Ses Veles Central que hay que adaptar a la delegación (ver [Variables de entorno](#variables-de-entorno)).
   > ⚠️ El setup escribe `TENANT_ID`, `CLIENT_ID` y `CLIENT_SECRET`, pero la app lee
   > `VITE_TENANT_ID`, `VITE_CLIENT_ID` y `VITE_CLIENT_SECRET`. Si la tablet debe mostrar el botón
   > de anticipos, renómbralas con el prefijo `VITE_`.
5. Tras cambiar el `.env`, recompila y reinicia (ver [Cambiar la configuración](#cambiar-la-configuración-de-una-tablet)).

## Variables de entorno

Viven en `C:\FichaFlex_Tablet_React\.env` (no se versiona: sobrevive a las actualizaciones).

| Variable | Para qué sirve |
| --- | --- |
| `VITE_DELEGACION_GLOBAL` | Delegación de la tablet (`Can Valero`, `Manacor`, `Muro`, `Ses Veles Central`, `Son Castello`...). Se guarda en cada fichaje y identifica la tablet en la tabla `tablets`. |
| `VITE_TAG_VERSION_PREFIX` / `_SUFFIX` | Etiqueta de versión en pantalla, p. ej. `SV v2.5.1aws`. |
| `VITE_EMPRESA_GLOBAL` | Empresa (`adalmo`). |
| `VITE_BACKGROUND_COLOR`, `VITE_BACKGROUND_COLOR_OPTIONS`, `VITE_TEXT_COLOR*` | Colores de la interfaz (Adalmo: `#7372a8`). |
| `VITE_HOST_GLOBAL` | Host al que llama el frontend: `http://<VITE_HOST_GLOBAL>:3000`, donde escucha la API. |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | Conexión MySQL de la API local. |
| `FLEXA_BACK_URL` | URL del backend de FlexA para las notificaciones. |
| `NOTIFICATIONS_API_KEY` | Api key de la tablet en FlexA. |
| `VITE_TENANT_ID`, `VITE_CLIENT_ID`, `VITE_CLIENT_SECRET` | Credenciales de Microsoft. Si falta alguna, no se muestra el botón de anticipos. |
| `PRE_PROD` | `true` → la tablet se actualiza desde la rama `pre-prod`; vacío → `main`. |
| `VITE_ENV` | Solo en desarrollo: `development` carga Vite (`localhost:5173`) en vez de `dist/`. |

> Las variables `VITE_*` se **incrustan en el build** al compilar: cambiarlas no tiene efecto
> hasta ejecutar `npm run build`. Las demás las lee la API al arrancar.

Si se añade una variable nueva, añádela también a `$envDefaults` en `setup.ps1` para que las
tablets ya instaladas la reciban en la siguiente actualización nocturna.

## Cambiar la configuración de una tablet

1. Edita el `.env` (acceso directo *Ver_Config_ENV*).
2. En PowerShell, desde `C:\FichaFlex_Tablet_React`:
   ```powershell
   npm run build   # necesario si has cambiado alguna VITE_*
   ```
3. Reinicia la app: cierra el proceso (Administrador de tareas → `electron.exe`) y abre
   *Start_FichaFlex*, o reinicia la tablet.

## Cómo se actualizan las tablets

Cada noche a las 00:00, la tarea programada ejecuta `setup.ps1`, que:

1. descarta cambios locales (`git reset --hard`) y se pone en `origin/main` u `origin/pre-prod` según `PRE_PROD`,
2. ejecuta `npm install` y añade al `.env` las variables nuevas que falten,
3. recompila los módulos nativos (`npm run rebuild`), hace el build y arranca la app.

Es decir: **lo que se mergea en `main` llega a todas las tablets de producción esa noche.**

### Publicar una versión

1. Desarrolla en una rama y mergea en `pre-prod`. Las tablets de test (`PRE_PROD = true`) la
   reciben esa noche, o al momento si ejecutas `setup.ps1` en ellas.
2. Sube la versión en `package.json` (`npm version patch|minor`). Se ve en pantalla y en FlexA.
3. Ejecuta los tests (`npm test`) y comprueba la tablet de test.
4. Mergea `pre-prod` en `main`.

## Desarrollo local

```bash
npm install
npm run rebuild   # compila better-sqlite3 (modo offline) para la versión de Electron
npm run dev       # API (nodemon) + Vite + Electron
```

Para el modo desarrollo, en el `.env` pon `VITE_ENV = 'development'`. La API apunta a la BD que
indique el `.env`: **usa una BD de pruebas**, porque los fichajes son reales.

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Entorno de desarrollo completo con recarga en caliente. |
| `npm run build` | Build de producción en `dist/`. |
| `npm start` | Arranca Electron con el build de `dist/`. |
| `npm test` | Tests (Jest). |
| `npm run lint` | ESLint. |

## Tests

```bash
npm test
```

- `tests/api.test.js`: importa la **API real** (`api/index.js`) con MySQL, `dotenv` y `fetch`
  mockeados. Cubre validación de tarjeta, fichajes (transacción, rollback, fecha de turno
  nocturno, pausas), avisos de día no laboral a FlexA, viajes con vehículo y anticipos. No
  necesita BD ni red.
- `tests/fichajeLogic.test.js`: reglas de qué acciones se permiten en cada estado (`src/funcs/fichajeLogic.js`).

Cuando cambies un endpoint, añade el caso a `tests/api.test.js` y **ejecuta los tests antes de
hacer push**: lo que llega a `main` se despliega esa misma noche.

Si al cambiar `babel.config.js` los tests siguen fallando igual, limpia la caché de Jest:
`npx jest --clearCache`.

## Resolución de problemas

| Síntoma | Qué mirar |
| --- | --- |
| La tablet sale como desconectada en FlexA | ¿Está la app abierta? FlexA hace ping a la IP: si responde, la app está cerrada; si no, no hay red o está apagada. Revisa `logs.json`. |
| Pantalla en blanco al arrancar | Falta `dist/index.html` o el build falló. Ejecuta `npm run build` a mano y revisa el error. |
| Error de `better-sqlite3` / `NODE_MODULE_VERSION` | Módulo nativo compilado para otra versión: `npm run rebuild`. |
| No sale el botón de anticipos | Faltan `VITE_TENANT_ID`, `VITE_CLIENT_ID` o `VITE_CLIENT_SECRET` en el `.env` (con el prefijo `VITE_`) o no se recompiló. |
| No llegan avisos a RRHH | `FLEXA_BACK_URL` y `NOTIFICATIONS_API_KEY` en el `.env`, y la regla del evento en FlexA. Los errores aparecen en la consola de la API. |
| La tablet no se actualiza | Tarea programada *FichaFlex_AutoStart_Diario* en el Programador de tareas. Ejecuta `setup.ps1` a mano para ver el error. |
