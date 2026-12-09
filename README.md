# Reels Code

El código detrás de mis videos para redes. Cada carpeta es un proyecto independiente, con su demo en vivo.

🌐 **Catálogo con todas las demos:** https://francobalich.github.io/reels-code/

| Proyecto | Demo | Descripción |
|---|---|---|
| [arbol-navidad-3d](arbol-navidad-3d/) | [Probar](https://francobalich.github.io/reels-code/arbol-navidad-3d/) | Árbol de Navidad 3D en ASCII controlado con gestos de la mano (MediaPipe) |
| [ano-nuevo-3d](ano-nuevo-3d/) | [Probar](https://francobalich.github.io/reels-code/ano-nuevo-3d/) | Año Nuevo en ASCII: cuenta regresiva con los dedos, fuegos artificiales y brindis 3D |
| [builder-roulette](builder-roulette/) | [Probar](https://francobalich.github.io/reels-code/builder-roulette/) | Tragamonedas que sortea el próximo proyecto a construir con IA |

## Correr en local

```bash
python3 -m http.server 5188
```

Abrí http://localhost:5188 para ver el catálogo.

## Sumar un proyecto nuevo

1. Creá una carpeta con el proyecto (con su `index.html`) y una imagen `preview.jpg`.
2. Agregalo a la lista `PROJECTS` en [`index.html`](index.html) y a la tabla de este README.
3. Hacé commit y push: GitHub Pages lo publica solo.

Hecho por [Franco Balich](https://francobalich.com).
