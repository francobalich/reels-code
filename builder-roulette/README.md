# Builder Roulette

Una tragamonedas de un rodillo, con estética de laboratorio futurista, que sortea el próximo invento a construir con IA en la serie de videos. Está en formato vertical 1080×1920, listo para grabar Reels, TikTok y Shorts.

## Cómo sortea

1. Elige la **dificultad** según estas probabilidades:

   | Nivel | Tiempo | Probabilidad |
   |---|---|---|
   | 1 | 5–15 min | 35% |
   | 2 | 15–30 min | 35% |
   | 3 | 30–60 min | 20% |
   | 4 | 1–3 h | 8% |
   | 5 | 3–8 h | 2% |

2. Elige un proyecto al azar de ese nivel y el rodillo acelera, gira y frena justo ahí.

- Los proyectos completados no vuelven a salir, salvo que actives "incluir completados".
- Si filtrás por categoría o nivel, las probabilidades se reparten entre los niveles que todavía tienen proyectos. Por ejemplo, con solo los niveles 4 y 5 quedan 80% y 20%.

## Uso

- **▶ SORTEAR** (o `Espacio`): tira el rodillo.
- Después del sorteo podés elegir **↻ OTRA VEZ** para volver a sortear o **✓ COMPLETADO** para marcar el proyecto.
- **☰ Catálogo y filtros** (o `C`): filtrás por categoría y dificultad, agregás, editás, borrás y marcás proyectos como pendientes o completados.
- `M` o **♪** silencia el sonido · `G` graba el lienzo con audio · `H` oculta la ayuda · `F` pantalla completa.
- `?hud=0` arranca sin la ayuda ni el botón del catálogo, para grabar limpio. `?spin` sortea solo al cargar.

## Catálogo

- El catálogo original está en [`data/projects.json`](data/projects.json): cada proyecto tiene `id`, `name`, `category`, `difficulty` (1 a 5) y `completed`. Ahí también se pueden editar los tiempos, las probabilidades (`weight`) y los colores de cada nivel.
- Los cambios que hacés desde la app se guardan en el LocalStorage del navegador.
- **Exportar JSON** descarga el catálogo actual para reemplazar el archivo, y **Restaurar catálogo original** vuelve al del repo.

## Correrlo

```bash
python3 -m http.server 5188
```

Desde la raíz del repo, abrí http://localhost:5188/builder-roulette/. Hace falta un servidor local porque la app carga el JSON con `fetch`.
