# Publicar "Entre Gloria y Glo" en internet (sin instalar nada)

Todo se hace desde el navegador. Al final tendrás una dirección tipo
`https://entre-gloria-y-glo.vercel.app` que funciona en cualquier móvil.

## Archivos que hay que subir
- `index.html`: la app
- `vercel.json`: configuración
- la carpeta `api` (con `gemini.mjs` dentro): el puente seguro con Gemini

No subas la carpeta `.claude`. `serve.ps1` y este archivo dan igual.

## 1. GitHub (guardar el proyecto)
1. Entra en https://github.com y crea una cuenta gratuita (o inicia sesión).
2. Arriba a la derecha: **+** → **New repository**.
3. Nombre: `entre-gloria-y-glo`. Marca **Private**. Pulsa **Create repository**.
4. En la página del repositorio vacío, pulsa el enlace **uploading an existing file**.
5. Arrastra `index.html`, `vercel.json` y la carpeta `api` desde el Explorador de archivos.
6. Pulsa **Commit changes**.

## 2. Vercel (publicar la app)
1. Entra en https://vercel.com → **Sign Up** → **Continue with GitHub**.
2. **Add New…** → **Project** → junto a `entre-gloria-y-glo` pulsa **Import**
   (si no aparece, pulsa "Adjust GitHub App Permissions" y dale acceso a ese repositorio).
3. Antes de publicar, abre **Environment Variables** y añade:
   - `GEMINI_API_KEY` = tu clave de Gemini (Google AI Studio)
   - `APP_ACCESS_CODE` = el código que quieras para entrar (ej. una palabra que solo sepáis vosotras)
4. Pulsa **Deploy**. En un minuto te da la dirección de la app.

## 3. Abrirla en el móvil
- Abre la dirección en Safari o Chrome.
- La primera vez que uses la IA te pedirá el código de acceso (se recuerda en ese móvil).
- Menú del navegador → **Añadir a pantalla de inicio** para tenerla como una app.

## Actualizar la app más adelante
En GitHub, abre el archivo (por ejemplo `index.html`) → icono del lápiz o **Add file → Upload files**
para sustituirlo → **Commit changes**. Vercel publica la nueva versión solo.

## A tener en cuenta
- El plan gratuito de Vercel (Hobby) es para uso personal y no comercial. Para lanzarla al público o a marcas, pasad al plan Pro.
- Cada imagen generada gasta de tu cuenta de Gemini: comparte el código solo con quien quieras.
- Si cambias `GEMINI_API_KEY` o `APP_ACCESS_CODE` en Vercel, pulsa **Redeploy** para que se apliquen.
