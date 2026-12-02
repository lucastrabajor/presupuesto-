# Mi Presupuesto (PWA)

App de presupuesto mensual 100 % del lado del cliente: HTML + CSS + JavaScript puro, sin dependencias ni backend. Los datos se guardan en LocalStorage.

## Ejecutar localmente
Un service worker necesita `http://localhost` o HTTPS (no funciona abriendo el archivo con `file://`). Desde esta carpeta:

    python3 -m http.server 8080      # o: npx serve .

Abrí http://localhost:8080.

## Instalar en el celular
Publicá la carpeta por HTTPS (GitHub Pages, Netlify, Cloudflare Pages, etc.) y abrí la URL:
- **Android (Chrome):** menú ⋮ → "Instalar app".
- **iPhone (Safari):** Compartir → "Agregar a inicio".
En Chrome/Edge de escritorio aparece el ícono de instalar en la barra de direcciones.

## Respaldos
Ajustes → Datos: exportar/importar JSON y exportar CSV. Los datos viven en el navegador, así que conviene exportar un respaldo de vez en cuando.

## Actualizaciones
Si cambiás archivos, subí el número de `V` en `sw.js` (por ejemplo `presupuesto-v2`) para que los dispositivos renueven la caché.
