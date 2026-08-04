# 🎮 Escape del Mainframe

Prototipo de videojuego 2D de plataformas y acción, hecho íntegramente con **JavaScript vanilla, HTML5 Canvas y CSS**, sin librerías ni frameworks. Proyecto final de la asignatura de Sistemas de Software Informático (ISSI).

> Eres un **Antivirus Core** que debe escapar de un mainframe hostil recorriendo **3.000 metros** a través de 3 fases progresivas, esquivando 9 tipos de enemigos y gestionando una tienda con economía congelada.

## ✨ Características destacadas

- **Máquina de estados finita (FSM):** `START → PLAYING → GAMEOVER / VICTORY`.
- **3 fases con zonas seguras** (checkpoints) y dificultad creciente.
- **9 tipos de enemigos** con IA progresiva (3 → 6 → 9 enemigos por fase).
- **Generación procedural multi-fila** (4 carriles paralelos).
- **Tienda dinámica** con 4 productos y precios congelados.
- **Combate:** misil, repulsor y *ground pound*.
- **Habilidades del jugador:** triple salto y escudo recargable con cooldown.
- **Físicas desacopladas** por ejes (X / Y independientes) y anti-*sticky input*.
- **Audio procedural** sintetizado en vivo con la **Web Audio API** (osciladores).
- **Fondos animados por fase:** Matrix, Synthwave y Alarma.
- **Cinemática de victoria automatizada** en 4 fases.
- **Optimización:** *garbage collection* manual para uso de RAM.

## 🧠 Lo que aprendí construyéndolo

- Diseñar una arquitectura modular en JS vanilla (14 módulos desacoplados).
- Implementar una FSM para gestionar el flujo del juego.
- Trabajar con el Canvas 2D, partículas y render procedural.
- Sintetizar audio con la Web Audio API en lugar de cargar archivos.
- Depurar bugs críticos (p. ej. el *boot crash* de pantalla negra por parsing del DOM).

## 🛠️ Tecnologías

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![HTML5 Canvas](https://img.shields.io/badge/HTML5_Canvas-E34F26?logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS-1572B6?logo=css3&logoColor=white)
![Web Audio API](https://img.shields.io/badge/Web_Audio_API-000000?logo=webaudio&logoColor=white)

## 🚀 Cómo ejecutar

No requiere instalación ni dependencias:

1. Clona el repositorio.
2. Abre `index.html` en tu navegador.
3. ¡Juega!

```bash
git clone https://github.com/cMauricioAngel/juego-2d-js.git
```

## 📁 Estructura

```
juego-2d-js/
├── index.html   # Markup y contenedor del canvas
├── game.js      # Toda la lógica del juego (14 módulos)
├── style.css    # Estilos de la interfaz
└── README.md
```

## 📌 Notas

- Proyecto académico, en estado de prototipo final.
- *Game design* y programación: Mauricio Champi.

---

_Juego desarrollado como proyecto final de ISSI._
