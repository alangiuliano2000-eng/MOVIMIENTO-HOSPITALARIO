# Movimiento Hospitalario — Área Hospitalaria

Aplicación web para gestionar el informe mensual de movimiento hospitalario (matriz de días `1` al `31` para Población Asignada, Fuera de Área, Maternidad y Ginecología, Clínica General, Cirugía y Pediatría), con carga directa desde bases de datos Excel (`.xlsx`, `.xls`, `.csv`), exportación a Excel e impresión oficial en formato apaisado.

## Publicación en GitHub Pages

Este repositorio ya incluye la configuración necesaria para publicarse en **GitHub Pages**:
- `vite.config.ts` configurado con `base: './'` para que las rutas funcionen en subdirectorios de GitHub Pages (`https://usuario.github.io/repositorio/`).
- Workflow automático en `.github/workflows/deploy.yml`.
- Archivo `public/.nojekyll` para evitar conflictos con Jekyll.

### Pasos para publicar en tu repositorio de GitHub

1. Subí todo el contenido del proyecto a tu repositorio en GitHub (rama `main`).
2. En GitHub, entrá a **Settings → Pages**.
3. En **Build and deployment → Source**, seleccioná **GitHub Actions** (no "Deploy from a branch", ya que la aplicación usa Vite + TypeScript y requiere compilación).
4. El workflow **Publicar en GitHub Pages** se ejecutará automáticamente y te mostrará el enlace público en la pestaña **Actions**.

## Desarrollo local

```bash
npm install
npm run dev
```

Para generar la compilación de producción en `dist/`:

```bash
npm run build
```
