# Midnight Lilies

Un ramo de lirios que crece, florece y se mece en la noche, dibujado con puntos braille. Hecho con HTML, CSS y JavaScript, sin dependencias.

**[Ver la animación](https://erickdc7.github.io/midnight-lilies/)**

![Ramo de lirios blancos y azules hecho de puntos sobre fondo negro](assets/img/preview.png)

## Qué se ve

1. Una mariposa azul se posa en un capullo solitario.
2. Del punto que toca salen rizos y chispas.
3. Brotan los demás tallos, hojas y capullos.
4. Los lirios giran hacia ti y se abren.
5. El ramo se mece con el viento, se apaga y nace otro distinto.

## Controles

| Tecla | Acción |
|---|---|
| `Espacio` | Pausar o reanudar |
| `R` | Otro ramo |
| `S` | Guardar imagen (PNG) |
| `T` | Guardar el cuadro como texto braille |
| `F` | Pantalla completa |

En pantallas táctiles, toca el ramo para pausarlo o reanudarlo. Si tu sistema pide menos movimiento, el ramo aparece ya abierto y quieto.

## Probarlo en local

Necesitas [Node.js](https://nodejs.org) 20 o posterior. No hay que instalar nada más.

```bash
npm start   # http://localhost:8080
npm test
```

Abrir `index.html` con doble clic no funciona: los navegadores solo cargan módulos de JavaScript desde un servidor.

## Personalizarlo

Colores, posición de las flores, viento y tiempos están en [`assets/js/config.js`](assets/js/config.js).

## Estructura

```
index.html
assets/
  css/styles.css
  img/               iconos y vista previa
  js/
    main.js          bucle, controles y teclado
    config.js        ajustes
    renderer.js      de los puntos a la pantalla
    dot-buffer.js    cuadrícula de puntos: profundidad, contornos y tramado
    layout.js        adaptación a cada pantalla
    math.js, palette.js
    scene/           lirios, hojas, ramitas, mariposa, rizos y partículas
tests/               pruebas (node --test)
tools/server.js      servidor local
```

## Créditos

Adaptación web de [ASCII Lily Bloom](https://github.com/lumeirene/ascii-lily-bloom), creado en Python por [@lumeirene](https://github.com/lumeirene). Licencia [MIT](LICENSE).

Icono: ilustración de valecroc0. No está cubierta por la licencia MIT de este proyecto.
