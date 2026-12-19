# Fénix Digital Bot (`fenix-digital-bot`)

Robot independiente en **Node.js + GitHub Actions** para **Fénix Digital** (`@somosfenixdigital` · `https://somosfenixdigital.vercel.app`).

## Qué hace todos los días automáticamente
- **09:30 hs (ARG):** genera tu **Radar Diario de Prospectos** en [data/prospects-today.md](data/prospects-today.md) con buscadores de negocios reales de tu zona + 2 guiones de DM listos para copiar, seguir y enviar en 5 minutos (100% seguro, 0 riesgo de baneo).
- **10:00, 14:00 y 20:30 hs (ARG):** publica **3 Historias 9:16** distintas al día (Mañana: Dolor · Mediodía: Proyecto Real · Noche: Cierre a WhatsApp `+54 9 11 6977-3348`), y en el mediodía también publica en tu Página de Facebook.
- **19:00 hs (ARG):** genera y publica **1 Reel diario** en **Instagram (`@somosfenixdigital`)** y **Facebook (`Fénix Digital`)** con links clicables a `https://somosfenixdigital.vercel.app`.

---

## Checklist rápido de conexión (casi todo ya lo tenés!)

### Paso 1 — Instagram y Facebook listos ✅
- [x] `@somosfenixdigital` en modo **Cuenta Profesional — Empresa**
- [x] Página de Facebook **Fénix Digital** (`FB_PAGE_ID = 1535194336345640`) vinculada a `@somosfenixdigital`

### Paso 2 — Crear repo en GitHub y subir este proyecto
- [ ] Crear repo en https://github.com/new llamado **`fenix-digital-bot`** (sin usar la palabra "ig")

### Paso 3 — Claves en GitHub Secrets (`Settings → Secrets and variables → Actions`)
Reutilizás tus mismas cuentas gratuitas de Cloudinary y Gemini:
- [ ] `CLOUDINARY_CLOUD_NAME` (`llrn8duu`)
- [ ] `CLOUDINARY_API_KEY` *(la misma de `pw-ig-bot`)*
- [ ] `CLOUDINARY_API_SECRET` *(la misma de `pw-ig-bot`)*
- [ ] `GEMINI_API_KEY` *(la misma de `pw-ig-bot`)*
- [ ] `FB_PAGE_ID` (`1535194336345640`)
- [ ] `IG_USER_ID` *(el ID numérico de `@somosfenixdigital` — lo sacamos en 10 seg en Graph API Explorer)*
- [ ] `META_ACCESS_TOKEN` *(con permisos `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`, **`pages_manage_posts`** para publicar también en Facebook)*

---

## Comandos locales
```bash
npm.cmd run check          # Ver estado del bot
npm.cmd run story:preview  # Probar una Historia 9:16 local
npm.cmd run preview        # Probar un Reel local
npm.cmd run prospects      # Generar hoy tu Radar Diario de Prospectos
```
