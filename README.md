# Movimiento Hospitalario — Área Hospitalaria

Aplicación web para gestionar el informe mensual de movimiento hospitalario (matriz de días `1` al `31` para Población Asignada, Fuera de Área, Maternidad y Ginecología, Clínica General, Cirugía y Pediatría), con carga directa desde bases de datos Excel (`.xlsx`, `.xls`, `.csv`), exportación a Excel e impresión oficial en formato apaisado.

## Publicación en GitHub Pages

El proyecto queda listo para publicarse con cualquiera de estas dos opciones en **Settings → Pages**:

1. **Opción recomendada (GitHub Actions)**: En *Build and deployment → Source*, elegí **GitHub Actions**. El workflow `.github/workflows/deploy.yml` compila y publica automáticamente al subir cambios.
2. **Opción directa desde rama (`/docs`)**: En *Build and deployment → Source*, elegí **Deploy from a branch**, rama `main` y carpeta **`/docs`**. La carpeta `docs/` ya contiene la versión compilada con rutas relativas (`./assets/...`) y `.nojekyll`.

> Nota: Si GitHub Pages queda apuntando a `/ (root)`, `index.html` redirigirá automáticamente hacia `./docs/` cuando detecte que no se compiló la fuente.

## Desarrollo local

```bash
npm install
npm run dev
```

Para actualizar la compilación en `dist/` y `docs/`:

```bash
npm run build
npx vite build --outDir docs --emptyOutDir
```
