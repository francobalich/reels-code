# Año Nuevo 3D en ASCII + gestos con MediaPipe

Una ciudad de noche hecha solo con caracteres, con fuegos artificiales y un brindis con champán en 3D, todo controlado con la mano desde la webcam. Está en formato vertical 1080×1920, listo para Reels y TikTok.

| Gesto | Qué pasa |
|---|---|
| ✋ Mano abierta | Se levanta la ciudad y aparece "2026" en el cielo |
| 3 → 2 → 1 dedos | Cuenta regresiva gigante en ASCII (✌️ cuenta como 2 y ☝️ como 1) |
| ✊ Puño | ¡BOOM! El 2026 explota en partículas, aparece el **2027** con fuegos y arranca la música |
| 👍 Pulgar arriba | Botella de champán 3D: salta el corcho y las copas entran a brindar (¡clink!) |
| 👋 Saludar | **FELIZ AÑO NUEVO 2027** con fuegos sin parar |
| 👌 Pellizco (pulgar e índice juntos, resto de los dedos estirados) | Lanzás un fuego artificial desde donde está tu dedo, en cualquier momento |
| ✋↔ Mano abierta moviéndose | Gira la botella y las copas |
| 👎 Pulgar abajo | Reinicia todo |
| ✊ Puño cerrado 2 segundos | Oculta o muestra el panel de instrucciones, en cualquier momento (el puño del ¡BOOM! no lo cambia) |

## Cómo correrlo

```bash
python3 -m http.server 5188
```

Desde la raíz del repo, abrí http://localhost:5188/ano-nuevo-3d/ en Chrome y dale permiso a la cámara.

## Teclas

- `Espacio` / `→`: avanzar al siguiente paso (la cuenta regresiva corre sola)
- `P`: lanzar un fuego artificial
- `G`: grabar el lienzo 1080×1920 con audio; al apretar `G` otra vez se descarga el video
- `M`: música · `R`: reiniciar · `C`: cámara · `L`: seguimiento de dedos · `S`: datos · `H`: ayuda · `F`: pantalla completa

## Ensayar una parte

- `?etapa=N` salta directo a una etapa: `1` ciudad, `3` 2027, `4` brindis, `5` final. Por ejemplo, `…/ano-nuevo-3d/?etapa=4`.
- `?hud=0` arranca sin el panel de ayuda.

## Sonido

El navegador genera todo en vivo, así que no hay archivos ni problemas de derechos de autor. La música es "Auld Lang Syne" (tradicional escocesa, dominio público) y arranca justo en el BOOM, como a la medianoche. También hay efectos: los cohetes silban, explotan con chisporroteo, salta el corcho y suena el brindis. Apretá una tecla o hacé clic antes de empezar para habilitar el sonido.
