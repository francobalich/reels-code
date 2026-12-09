# Árbol de Navidad 3D en ASCII + gestos con MediaPipe

Un árbol de Navidad 3D hecho solo con caracteres y colores, controlado con la mano desde la webcam.

| Gesto | Qué pasa |
|---|---|
| ✋ Mano abierta | Sobre el fondo de estrellas crece el árbol 3D (girando) |
| ☝️ Índice arriba | Caen los regalos debajo del árbol, con rebote |
| ✊ Puño | Aparece "FELIZ NAVIDAD" con efecto de decodificación y confeti |

Los pasos van en orden: árbol → regalos → mensaje. Así, cuando pasás de la mano abierta al índice, el puño que se forma un instante en el medio no dispara el mensaje antes de tiempo.

## Cómo correrlo

Necesita un servidor local, porque la cámara no anda abriendo el archivo directamente:

```bash
cd arbol-navidad-3d && python3 -m http.server 5188
```

Abrí http://localhost:5188 en **Chrome** y dale permiso a la cámara. Necesitás internet: MediaPipe se baja de un CDN.

## Teclas

- `Espacio` / `→`: avanzar al siguiente paso sin gesto (sirve para ensayar o de respaldo)
- `R`: reiniciar
- `H`: ocultar el panel de ayuda (hacelo antes de grabar)
- `C`: mostrar u ocultar el recuadro de la cámara (por defecto está oculto)
- `S`: mostrar u ocultar los datos técnicos (rotation, lights, chars, t)
- `F`: pantalla completa

## Tips para grabar el video

- Para Reels o TikTok, poné la ventana del navegador en vertical (9:16): el texto se parte solo en dos líneas.
- Grabá la pantalla con `Cmd+Shift+5` u OBS. Si querés que se te vea en cámara, en OBS sumá la webcam como capa aparte.
- Con buena luz de frente, la detección de la mano es mucho más estable.
- Mantené cada gesto unos 0,3 segundos para que se confirme.
