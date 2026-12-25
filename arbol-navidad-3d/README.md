# Árbol de Navidad 3D en ASCII + gestos con MediaPipe

Un árbol de Navidad 3D hecho solo con caracteres y colores, controlado con la mano desde la webcam.

| Gesto | Qué pasa |
|---|---|
| ✋ Mano abierta | Sobre el fondo de estrellas crece el árbol 3D (girando) |
| ✋↔ Mano abierta moviéndose | Hace girar el árbol hacia donde movés la mano, con inercia |
| ✌️ Victoria o 👍 pulgar arriba | Caen los regalos debajo del árbol, con rebote |
| 👋 Saludar (mano abierta de lado a lado) | Aparece "FELIZ NAVIDAD" con efecto de decodificación y confeti |
| 👎 Pulgar abajo | Reinicia todo para repetir la toma |
| 🤘 Cuernitos (índice y meñique arriba; también vale 🤟) | Oculta o muestra el panel de instrucciones, en cualquier momento |

Los pasos van en orden: árbol → regalos → saludo. Sobre la cámara se ve el seguimiento de los dedos (esqueleto de la mano con las puntas resaltadas) y el gesto que se está detectando; con `L` se oculta.

## Cómo correrlo

Necesita un servidor local, porque la cámara no anda abriendo el archivo directamente:

```bash
cd arbol-navidad-3d && python3 -m http.server 5188
```

Abrí http://localhost:5188 en **Chrome** y dale permiso a la cámara. Necesitás internet: MediaPipe se baja de un CDN.

## Formato

El lienzo es fijo de **1080×1920 (9:16)**, listo para Reels y TikTok, y se escala para entrar en la ventana sin deformarse. Lo que queda afuera es fondo gris claro, que no forma parte del video.

- **Arriba:** tu cámara, en un marco con la misma proporción del video (nunca se estira) y márgenes de fondo negro.
- **Abajo:** el árbol, los regalos y el mensaje.

## Música

El navegador genera la música en vivo, así que no hay archivos ni problemas de derechos: es "Jingle Bells" (1857, dominio público) con campanas, bajo y cascabeles. También hay efectos para cada etapa: el árbol aparece, los regalos caen y sale el mensaje. La música arranca cuando aparece el árbol.

Los navegadores solo dejan reproducir sonido después de que tocás algo. Antes de empezar, apretá una tecla o hacé clic en la página.

## Teclas

- `Espacio` / `→`: avanzar al siguiente paso sin gesto (sirve para ensayar o de respaldo)
- `G`: **grabar**. Empieza a grabar el lienzo 1080×1920 con el audio; al apretar `G` otra vez se descarga el video (`.mp4` en Chrome reciente, si no `.webm`)
- `M`: apagar o prender la música (los efectos siguen sonando)
- `R`: reiniciar
- `C`: mostrar u ocultar la cámara (sin cámara, el árbol usa toda la pantalla)
- `L`: mostrar u ocultar el seguimiento de los dedos y el gesto detectado
- `S`: mostrar u ocultar los datos técnicos (rotation, lights, chars, t)
- `H`: ocultar el panel de ayuda (igual no sale en la grabación)
- `F`: pantalla completa

## Tips para grabar el video

- Lo más simple es usar `G`: el video sale exacto en 1080×1920 con sonido, sin recortar nada.
- Si preferís grabar la pantalla, recortá el rectángulo negro: el gris de afuera marca el borde.
- Con buena luz de frente, la detección de la mano es mucho más estable.
- Mantené cada gesto unos 0,3 segundos para que se confirme.
