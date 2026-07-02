
//  "Escape del mainframe" version final - parte javascript
//  Proyecto final ISSI — version final
//
//  Estructura del proyecto :
//   Máquina de Estados Finitos (FSM): START/PLAYING/GAMEOVER/VICTORY
//   Sistema de 3 Fases con Zonas Seguras (Checkpoints)
//   Tienda Dinámica con 4 productos y precios congelados
//   Modulo 1: Sistema de multi-Salto(Triple Jump)
//   Modulo 2: Mainframe amenazante (4x velocidad que antes)
//   Modulo 3: Escudo recargable con cooldown (10s)
//   Modulo 4: Efectos visuales avanzados (gradientes y partículas)
//   Modulo 5: Plataformas apiladas de alta densidad (
//   Modulo 6: Audio Procedural con Web Audio API (osciladores)
//   Modulo 7: Cinemática de Victoria Automatizada (4 fases)
//   Errores mas complicados de arreglar:
//   Generador Procedural MULTI-FILA (4 carriles paralelos)
//   9 tipos de enemigos progresivos (3→6→9)
//   Fondos Animados por Fase (Matrix/Synthwave/Alarma)
//   Garbage Collection manual para optimización de RAM
//   Físicas desacopladas por ejes (X / Y independientes)
//   Anti-Sticky Input con timestamps y knockback estricto
//   La animacion que se reproduce al llegar a la meta de 3kmetros
//
//  MÓDULOS IMPLEMENTADOS:
//  [1]  settings      → Constantes globales del sistema
//  [2]  systemState   → Máquina de estados (FSM)
//  [3]  player        → Entidad controlable (Antivirus Core)
//  [4]  camera        → Sistema de cámara con scroll
//  [5]  shop          → Tienda con 4 productos y precios CONGELADOS
//  [6]  world         → Generador procedural MULTI-FILA
//  [7]  combat        → Misil, Repulsor, Ground Pound
//  [8]  enemies       → 9 tipos con IA progresiva
//  [9]  effects       → Sistema de partículas y efectos visuales
//  [10] render        → Renderizado procedural de entidades
//  [11] shaders       → Fondos animados por fase
//  [12] audioEngine   → Sintetizador procedural con Web Audio API
//  [13] cinematic     → Secuencia de victoria automatizada (4 fases)
//  [14] startup       → Encapsulamiento seguro del arranque (FIX BOOT CRASH)
//
//  ★ FIX CRÍTICO v26: El arranque completo se envuelve en
//     window.addEventListener('load', ...) garantizando que el
//     DOM esté parseado antes de registrar cualquier listener
//     sobre #gameCanvas o #msgBtn. Esto elimina el TypeError
//     "Cannot read properties of null (reading 'addEventListener')"
//     que era la causa raíz de la pantalla negra.
// ═══════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════
//  [GLOBALES] DECLARACIÓN INICIAL DE TODAS LAS VARIABLES
//  ★ Todas se inicializan con valores válidos para evitar
//    undefineds durante el primer frame del game loop.
// ═══════════════════════════════════════════════════════

// ★ Referencias al DOM (se asignan en initDOM())
let canvas = null;
let ctx = null;

// ★ Arrays de entidades del mundo — todos vacíos al arranque
let platforms   = [];
let movPlatsV   = [];
let coins       = [];
let enemies     = [];
let projectiles = [];
let missiles    = [];
let windZones   = [];
let parts       = [];
let shockwaves  = [];
let trapPlats   = [];

// ★ Estado del input anti-sticky
let keys = {};
let keyTimestamps = {};
let lastMouseX = 0;
let lastMouseY = 0;

// ★ Contadores y generador procedural
let frameCount = 0;
let nextChunkX = 0;
let lastPlatX = 0;
let lastPlatY = 400;

// ★ Amenaza perseguidora (Mainframe)
let dangerX = -300;
let dangerSpeed = 0.55;

// ★ Sistema de combos
let comboCount = 0;
let comboTimer = 0;

// ★ Transición visual entre fases
let phaseTransitionTimer = 0;
let phaseTransitionText = '';
let shopFeedback = null;

// ★ Estado de la cinemática de victoria (espejo local)
let cinematicGlitchParticles = [];
let cinematicTypedText = '';
let cinematicTypeIndex = 0;
let cinematicTypeTimer = 0;
let cinematicCurrentLine = 0;
let cinematicCreditsOffset = 0;

// ═══════════════════════════════════════════════════════
//  [MÓDULO 14] INICIALIZACIÓN SEGURA DEL DOM
//  ★ FIX CRÍTICO: Captura segura de referencias del DOM
//    y prevención de excepciones nulas. Se invoca dentro
//    del window.load handler para garantizar parseo completo.
// ═══════════════════════════════════════════════════════
function initDOM() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas ? canvas.getContext('2d') : null;

    if (!canvas || !ctx) {
        console.error('[ERROR FATAL] No se pudo obtener el canvas o contexto 2D');
        console.error('Canvas:', canvas, '| Context:', ctx);
        return false;
    }

    // ★ Asegurar dimensiones lógicas internas fijas
    canvas.width = 900;
    canvas.height = 540;

    console.log('[OK] DOM inicializado | Canvas:', canvas.width, 'x', canvas.height);
    return true;
}

// ═══════════════════════════════════════════════════════
//  [MÓDULO 1] CONFIGURACIÓN GLOBAL DEL SISTEMA
//  Agrupamos todas las constantes en un objeto semántico
//  para facilitar el balanceo y la lectura del código.
// ═══════════════════════════════════════════════════════
const settings = {
    // Dimensiones del canvas (resolución lógica interna)
    W: 900,
    H: 540,

    // ── Físicas del jugador ───────────────────────────
    gravity: 0.55,           // Aceleración hacia abajo por frame
    jumpForce: -13,          // Impulso vertical del salto (negativo = arriba)
    moveSpeed: 5.0,          // Velocidad horizontal base
    maxVx: 14,               // Velocidad horizontal máxima
    maxVy: 18,               // Velocidad vertical máxima
    friction: 0.70,          // Fricción al soltar teclas (0-1)

    // ── Dash (impulso rápido) ─────────────────────────
    dashSpeed: 13,
    dashDuration: 12,
    dashCooldown: 60,

    // ── Misil ofensivo ────────────────────────────────
    missileSpeed: 8,
    missileRadius: 100,
    missileCooldown: 120,

    // ── Repulsor cinético (escudo defensivo) ──────────
    repulsorDuration: 15,
    repulsorRadius: 90,
    repulsorCooldown: 150,
    repulsorKnockback: 10,

    // ── Ground Pound (caída de impacto) ───────────────
    poundSpeed: 18,
    poundShockwave: 140,
    poundCooldown: 50,

    // ── Sistema de Fases (Checkpoints) ────────────────
    goalDistance: 3000,      // Meta: 3000 metros
    phaseDistance: 1000,
    totalPhases: 3,
    safeZonePositions: [1000, 2000],
    safeZoneWidthPx: 1200,   // 1200px = 120m de zona segura

    // ── Tienda dinámica ───────────────────────────────
    shopInteractionDist: 80,
    maxPurchasesPerShop: 2,
    shopItemSpacing: 150,    // ★ Separación entre productos (px)

    // ── Seguridad de controles ────────────────────────
    keyTimeout: 5000,        // 5s = tecla pegada (auto-reset)
    knockbackMaxFrames: 12,  // 0.2s máximo de knockback

    // ── Conectividad de plataformas ───────────────────
    maxGapX: 110,
    maxGapY: 80,
    platformRows: [460, 360, 260, 160],  // ★ 4 filas verticales

    // ── ★ MÓDULO 2: Amenaza perseguidora (VELOCIDAD BRUTAL)
    dangerBaseSpeed: 2.8,    // ★ VELOCIDAD BASE 5x (era 0.5)
    dangerAccelPerPhase: 0.35,

    // ── ★ MÓDULO 3: Escudo recargable ─────────────────
    shieldCooldownMax: 600,  // 10 segundos de recarga (600 frames)

    // ── ★ MÓDULO 6: Audio procedural ─────────────────
    musicVolume: 0.30,
    sfxVolume: 0.25,

    // ── ★ MÓDULO 7: Cinemática de victoria ────────────
    cinematicDuration: 480,

    // ── Colores Neo-Cyberpunk ─────────────────────────
    colors: {
        bg: '#060612',
        platform: '#141426',
        neonCyan: '#00ffff',
        neonGreen: '#39ff14',
        neonMagenta: '#ff007f',
        neonRed: '#ff003c',
        neonOrange: '#ff6b00',
        neonYellow: '#fac775',
        player: '#ff007f',
        playerCyan: '#00ffff',
        shopNpc: '#39ff14',
        shopTable: '#8b4513',
        virusRed: '#ff3333',
        virusPurple: '#aa00ff',
        virusGreen: '#39ff14',
        virusDark: '#660000'
    }
};

// ═══════════════════════════════════════════════════════
//  [MÓDULO 2] MÁQUINA DE ESTADOS FINITOS (FSM)
//  Controla el ciclo de vida del software.
//    · 'START'     → Pantalla inicial, esperando input
//    · 'PLAYING'   → Game loop activo
//    · 'GAMEOVER'  → Derrota, mostrar estadísticas
//    · 'VICTORY'   → Meta alcanzada, secuencia cinematográfica
// ═══════════════════════════════════════════════════════
const systemState = {
    current: 'START',
    phase: 1,
    distance: 0,
    kills: 0,
    coins: 0,
    startTime: 0,
    endTime: 0,
    portalSpawned: false,
    portalX: 0,
    visitedSafeZones: [],
    threatFrozen: false,

    // ★ MÓDULO 7: Variables de cinemática de victoria
    cinematicTimer: 0,
    cinematicPhase: 0,       // 0=Ascenso, 1=Colapso, 2=Terminal, 3=Créditos

    // ★ Transición entre estados de la FSM
    transition(newState) {
        this.current = newState;
        console.log('[FSM] Transición → ' + newState);
        if (newState === 'VICTORY') {
            this.cinematicTimer = 0;
            this.cinematicPhase = 0;
            cinematicGlitchParticles = [];
            cinematicTypedText = '';
            cinematicTypeIndex = 0;
            cinematicTypeTimer = 0;
            cinematicCurrentLine = 0;
            cinematicCreditsOffset = 0;
        }
    }
};

// ═══════════════════════════════════════════════════════
//  [MÓDULO 3] ENTIDAD JUGADOR (ANTIVIRUS CORE)
//  Núcleo hexagonal magenta/cian con estela binaria.
//  Encapsula posición, velocidad, habilidades y mejoras.
// ═══════════════════════════════════════════════════════
const player = {
    // Posición y dimensiones (hitbox)
    x: 100, y: 400,
    w: 22, h: 28,

    // Vectores de velocidad (física)
    vx: 0, vy: 0,

    // Estados de movimiento
    onGround: false,
    facing: 1,              // 1 = derecha, -1 = izquierda
    frame: 0,

    // Estados de invencibilidad (i-frames)
    inv: 0,

    // ★ MÓDULO 1: Sistema de Multi-Salto Corregido
    maxJumps: 2,            // ★ Saltos máximos (2 por defecto, 3 con mejora)
    jumpsLeft: 2,

    // ── Historial de posiciones para efecto Ghosting ──
    history: [],
    maxHistory: 5,

    // ── Cooldowns de habilidades ──────────────────────
    dashTimer: 0,
    dashCd: 0,
    airDashUsed: false,

    missileCd: 0,
    missileCdMax: 120,
    missileCdBonus: 0,

    repulsorTimer: 0,
    repulsorCd: 0,

    // ── Ground Pound ──────────────────────────────────
    isPounding: false,
    poundShockwaveDone: false,
    poundCooldown: 0,

    // ── Sistema de saltos (coyote/buffer) ─────────────
    coyoteTimer: 0,
    jumpBuffer: 0,

    // ── Knockback (empuje por daño) ───────────────────
    knockbackTimer: 0,
    knockbackVx: 0,
    knockbackVy: 0,

    // ── Drop-through (bajar plataformas con S) ────────
    dropTimer: 0,

    // ── ★ MÓDULO 3: Escudo recargable ─────────────────
    hasShield: false,        // ★ ¿Tiene la mejora de escudo? (permanente)
    isShielded: false,       // ★ ¿Escudo activo actualmente?
    shieldCooldown: 0,       // ★ Frames restantes de recarga

    // ── Mejoras compradas en tienda ───────────────────
    upgrades: {
        shield: false,
        missileCd: 0,
        speedBoost: 0,
        tripleJump: false
    },

    // Reiniciar estado del jugador (al iniciar partida)
    reset() {
        this.x = 100; this.y = 400;
        this.vx = 0; this.vy = 0;
        this.onGround = false;
        this.facing = 1;
        this.frame = 0;
        this.inv = 0;
        this.isShielded = false;

        // ★ MÓDULO 1: Resetear sistema de multi-salto
        this.maxJumps = 2;
        this.jumpsLeft = 2;

        this.history = [];
        this.dashTimer = 0; this.dashCd = 0;
        this.airDashUsed = false;
        this.missileCd = 0;
        this.missileCdMax = 120;
        this.missileCdBonus = 0;
        this.repulsorTimer = 0; this.repulsorCd = 0;
        this.isPounding = false;
        this.poundShockwaveDone = false;
        this.poundCooldown = 0;
        this.coyoteTimer = 0; this.jumpBuffer = 0;
        this.knockbackTimer = 0;
        this.knockbackVx = 0; this.knockbackVy = 0;
        this.dropTimer = 0;

        // ★ MÓDULO 3: Resetear escudo
        this.hasShield = false;
        this.isShielded = false;
        this.shieldCooldown = 0;

        this.upgrades = {
            shield: false,
            missileCd: 0,
            speedBoost: 0,
            tripleJump: false
        };
    }
};

// ═══════════════════════════════════════════════════════
//  [MÓDULO 4] SISTEMA DE CÁMARA
//  La cámara sigue al jugador de forma suave.
//  Usamos camera.x para desplazar el mundo visualmente
//  mediante ctx.translate(-camera.x, 0).
// ═══════════════════════════════════════════════════════
const camera = {
    x: 0,
    targetX: 0,
    smoothing: 0.15,

    update() {
        // El jugador debe estar a 250px del borde izquierdo
        this.targetX = player.x - 250;
        // La cámara NUNCA retrocede (estilo infinito)
        if (this.targetX > this.x) {
            this.x += (this.targetX - this.x) * this.smoothing;
        }
    },

    reset() {
        this.x = 0;
        this.targetX = 0;
    }
};

// ═══════════════════════════════════════════════════════
//  [MÓDULO 5] TIENDA DINÁMICA CON 4 PRODUCTOS
//  ★ Precios congelados al momento de entrada a la zona.
//  ★ Mesa con 4 productos separados 150px.
//  ★ Máximo 2 compras por tienda.
// ═══════════════════════════════════════════════════════
const shop = {
    // ★ 4 Productos disponibles en la tienda
    products: [
        {
            id: 'shield',
            name: 'ESCUDO',
            desc: 'Absorbe daño (recarga 10s)',
            color: '#00ffff',
            icon: 'shield',
            priceFactor: 0.4
        },
        {
            id: 'missileCd',
            name: 'TURBO MISIL',
            desc: '-25% CD misil permanente',
            color: '#ff6b00',
            icon: 'rocket',
            priceFactor: 0.7
        },
        {
            id: 'speedBoost',
            name: 'OVERCLOCK',
            desc: '+15% velocidad permanente',
            color: '#39ff14',
            icon: 'bolt',
            priceFactor: 0.9
        },
        {
            id: 'tripleJump',
            name: 'NÚCLEO CUÁNTICO',
            desc: 'Desbloquea 3er salto en el aire',
            color: '#a855f7',
            icon: 'triple',
            priceFactor: 0.8
        }
    ],

    npcs: [],
    frozenPrices: { 1000: null, 2000: null },
    purchasesMade: { 1000: 0, 2000: 0 },
    shopInitialized: { 1000: false, 2000: false },

    // ═══ INICIALIZACIÓN ESTÁTICA DE PRECIOS ═══
    // ★ Calcula los precios UNA VEZ y los CONGELA
    initializeShop(zonePosition) {
        if (this.shopInitialized[zonePosition]) return;
        const currentCoins = systemState.coins;
        this.frozenPrices[zonePosition] = [
            Math.max(1, Math.floor(currentCoins * this.products[0].priceFactor)),
            Math.max(1, Math.floor(currentCoins * this.products[1].priceFactor)),
            Math.max(1, Math.floor(currentCoins * this.products[2].priceFactor)),
            Math.max(1, Math.floor(currentCoins * this.products[3].priceFactor))
        ];
        this.purchasesMade[zonePosition] = 0;
        this.shopInitialized[zonePosition] = true;
        console.log('[SHOP] Precios congelados en zona ' + zonePosition + 'm:', this.frozenPrices[zonePosition]);
    },

    getFrozenPrice(zonePosition, productIndex) {
        if (!this.frozenPrices[zonePosition]) return 999;
        return this.frozenPrices[zonePosition][productIndex];
    },

    // ═══ LÓGICA DE COMPRA CON LÍMITE ═══
    tryPurchase(productIndex, zonePosition) {
        if (this.purchasesMade[zonePosition] >= settings.maxPurchasesPerShop) {
            return { success: false, message: 'SISTEMA AGOTADO' };
        }
        const price = this.getFrozenPrice(zonePosition, productIndex);
        const product = this.products[productIndex];

        if (systemState.coins < price) {
            return { success: false, message: 'DATOS INSUFICIENTES' };
        }

        // ★ Aplicar mejora según el tipo
        if (product.id === 'shield') {
            player.upgrades.shield = true;
            player.hasShield = true;
            player.isShielded = true;
            player.shieldCooldown = 0;
        } else if (product.id === 'missileCd') {
            player.upgrades.missileCd++;
            player.missileCdMax = Math.max(30, Math.floor(player.missileCdMax * 0.75));
        } else if (product.id === 'speedBoost') {
            player.upgrades.speedBoost++;
            if (player.upgrades.speedBoost <= 3) {
                settings.moveSpeed += 0.8;
            }
        } else if (product.id === 'tripleJump') {
            player.upgrades.tripleJump = true;
            player.maxJumps = 3;
            player.jumpsLeft = 3;
        }

        systemState.coins -= price;
        this.purchasesMade[zonePosition]++;
        updateHUD();
        audioEngine.sfxPurchase();
        return { success: true, message: '+ ' + product.name, price: price };
    },

    isShopExhausted(zonePosition) {
        return this.purchasesMade[zonePosition] >= settings.maxPurchasesPerShop;
    },

    // ═══ SPAWN DE NPC EN ZONA SEGURA ═══
    spawnNpcAt(safeZoneStartX, zonePosition) {
        const npcX = safeZoneStartX + settings.safeZoneWidthPx / 2 - 15;
        const npcY = 480 - 40;
        this.initializeShop(zonePosition);
        this.npcs.push({
            x: npcX, y: npcY, w: 24, h: 36,
            zoneStartX: safeZoneStartX,
            zoneEndX: safeZoneStartX + settings.safeZoneWidthPx,
            zonePosition: zonePosition,
            tableX: npcX - 250,
            tableY: 480 - 20,
            active: true
        });
    },

    // ═══ VERIFICAR INTERACCIÓN CON TIENDA ═══
    checkInteraction() {
        for (const npc of this.npcs) {
            if (!npc.active) continue;
            const playerCenterX = player.x + player.w / 2;
            const playerCenterY = player.y + player.h / 2;
            if (playerCenterX < npc.zoneStartX || playerCenterX > npc.zoneEndX) continue;
            if (this.isShopExhausted(npc.zonePosition)) continue;

            for (let i = 0; i < this.products.length; i++) {
                const product = this.products[i];
                const prodX = npc.tableX + 50 + i * settings.shopItemSpacing;
                const prodY = npc.tableY - 25;
                const d = Math.sqrt(
                    Math.pow(playerCenterX - prodX, 2) +
                    Math.pow(playerCenterY - prodY, 2)
                );
                if (d < settings.shopInteractionDist) {
                    if (keys['e'] || keys['E'] || keys['ArrowUp']) {
                        keys['e'] = false; keys['E'] = false; keys['ArrowUp'] = false;
                        const result = this.tryPurchase(i, npc.zonePosition);
                        if (result.success) {
                            spawnPts(prodX, prodY, product.color, 15);
                            shopFeedback = { text: result.message, color: product.color, timer: 90 };
                        } else {
                            shopFeedback = { text: result.message, color: '#ff003c', timer: 90 };
                        }
                        return;
                    }
                }
            }
        }
    },

    reset() {
        this.npcs = [];
        this.frozenPrices = { 1000: null, 2000: null };
        this.purchasesMade = { 1000: 0, 2000: 0 };
        this.shopInitialized = { 1000: false, 2000: false };
    }
};

// ═══════════════════════════════════════════════════════
//  [MÓDULO 6] GENERADOR PROCEDURAL MULTI-FILA
//  ★ 4 carriles paralelos apilados verticalmente.
//  ★ Distancia horizontal reducida para mayor densidad.
//  ★ Conectividad garantizada entre chunks.
// ═══════════════════════════════════════════════════════

// ═══ FUNCIÓN AUXILIAR: ¿Estamos en zona segura? ═══
function isInSafeZone(xPixel) {
    for (const pos of settings.safeZonePositions) {
        const startPx = pos * 10;
        const endPx = startPx + settings.safeZoneWidthPx;
        if (xPixel >= startPx && xPixel <= endPx) return true;
    }
    return false;
}

// ═══ OBTENER ZONA SEGURA QUE CONTIENE UNA X ═══
function getSafeZoneAt(xPixel) {
    for (const pos of settings.safeZonePositions) {
        const startPx = pos * 10;
        const endPx = startPx + settings.safeZoneWidthPx;
        if (xPixel >= startPx && xPixel <= endPx) {
            return { start: startPx, end: endPx, pos: pos };
        }
    }
    return null;
}

//  CONECTIVIDAD ALGORÍTMICA DE PLATAFORMAS
//  Genera una plataforma SIEMPRE alcanzable desde la última
function generateConnectedPlatform(startX) {
    const targetRow = settings.platformRows[Math.floor(Math.random() * settings.platformRows.length)];
    const dy = targetRow - lastPlatY;
    let finalY = targetRow;
    if (Math.abs(dy) > settings.maxGapY) {
        let closestRow = settings.platformRows[0];
        let minDist = Math.abs(settings.platformRows[0] - lastPlatY);
        for (const row of settings.platformRows) {
            const d = Math.abs(row - lastPlatY);
            if (d < minDist) { minDist = d; closestRow = row; }
        }
        finalY = closestRow;
    }
    finalY += Math.floor(Math.random() * 20 - 10);

    const widthMin = 100 - (systemState.phase - 1) * 10;
    const widthRange = 70 - (systemState.phase - 1) * 10;
    const w = widthMin + Math.floor(Math.random() * Math.max(30, widthRange));

    const gapX = 40 + Math.floor(Math.random() * 60);
    const platX = Math.max(startX, lastPlatX + gapX);

    lastPlatX = platX + w;
    lastPlatY = finalY;
    return { x: platX, y: finalY, w: w, h: 18 };
}

// ═══ GENERADOR DE CHUNK NORMAL (peligroso) ═══
function generateNormalChunk(startX) {
    if (isInSafeZone(startX)) return false;
    const chunkWidth = 800;
    let x = startX;
    let platformsGenerated = 0;

    while (x < startX + chunkWidth) {
        if (isInSafeZone(x)) break;

        const numPlats = 4 + Math.floor(Math.random() * 3);
        for (let i = 0; i < numPlats; i++) {
            if (isInSafeZone(lastPlatX + 50)) break;
            const plat = generateConnectedPlatform(x);
            platforms.push(plat);
            platformsGenerated++;

            if (Math.random() < 0.85) {
                coins.push({ x: plat.x + plat.w / 2, y: plat.y - 32, collected: false });
            }

            const movPlatChance = 0.20 + (systemState.phase - 1) * 0.10;
            if (Math.random() < movPlatChance && plat.w > 100) {
                movPlatsV.push({
                    x: plat.x + plat.w / 2 - 40,
                    y: plat.y - 60,
                    w: 80, h: 14,
                    baseY: plat.y - 60,
                    amplitude: 40 + Math.random() * 30,
                    speed: 0.02 + Math.random() * 0.01,
                    phase: Math.random() * Math.PI * 2
                });
            }

            if (systemState.phase === 3 && Math.random() < 0.20 && plat.w > 100) {
                trapPlats.push({
                    x: plat.x, y: plat.y, w: plat.w, h: 18,
                    triggered: false, timer: 0, alpha: 1
                });
            }

            const enemyChance = 0.50 + (systemState.phase - 1) * 0.15;
            if (Math.random() < enemyChance && plat.w > 80) {
                spawnEnemyByPhase(plat.x, plat.y, plat.w);
            }
        }

        const windChance = 0.15 + (systemState.phase - 1) * 0.05;
        if (Math.random() < windChance && x > 600) {
            windZones.push({
                x: x + 50, y: 180, w: 100, h: 300,
                force: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random())
            });
        }
        x += 160 + Math.floor(Math.random() * 50);
    }

    if (platformsGenerated > 0) {
        nextChunkX = Math.max(nextChunkX, x);
    }
    return platformsGenerated > 0;
}

// ═══ SPAWNER DE ENEMIGOS POR FASE ═══
// Fase 1: 3 tipos | Fase 2: 6 tipos | Fase 3: 9 tipos
function spawnEnemyByPhase(platX, y, w) {
    if (enemies.length >= 40) return;
    let type;
    if (systemState.phase === 1) {
        const r = Math.random();
        if (r < 0.40)      type = 'patrol';
        else if (r < 0.70) type = 'fly';
        else               type = 'jumper';
    }
    else if (systemState.phase === 2) {
        const r = Math.random();
        if (r < 0.15)      type = 'patrol';
        else if (r < 0.25) type = 'fly';
        else if (r < 0.35) type = 'jumper';
        else if (r < 0.50) type = 'splitter';
        else if (r < 0.65) type = 'phantom';
        else if (r < 0.80) type = 'shooter';
        else               type = 'chase';
    }
    else {
        const r = Math.random();
        if (r < 0.10)      type = 'patrol';
        else if (r < 0.18) type = 'fly';
        else if (r < 0.26) type = 'jumper';
        else if (r < 0.34) type = 'splitter';
        else if (r < 0.42) type = 'phantom';
        else if (r < 0.50) type = 'shooter';
        else if (r < 0.58) type = 'chase';
        else if (r < 0.70) type = 'diagonalShooter';
        else if (r < 0.82) type = 'smartMine';
        else               type = 'dasher';
    }
    createEnemy(type, platX, y, w);
}

// ═══ CREADOR DE ENEMIGOS (9 tipos únicos) ═══
function createEnemy(type, platX, y, w) {
    if (type === 'patrol') {
        enemies.push({
            x: platX + 20, y: y - 24, w: 22, h: 24, vx: 1.5, type: 'patrol',
            platLeft: platX, platRight: platX + w - 22, alive: true
        });
    }
    else if (type === 'chase') {
        enemies.push({
            x: platX + 20, y: y - 24, w: 22, h: 24, vx: 1.5, type: 'chase',
            platLeft: platX, platRight: platX + w - 22, alive: true
        });
    }
    else if (type === 'fly') {
        enemies.push({
            x: platX + w / 2, y: y - 80, w: 24, h: 24, vx: 1.8, type: 'fly',
            baseY: y - 80, phase: Math.random() * Math.PI * 2,
            platLeft: platX - 40, platRight: platX + w + 40, alive: true
        });
    }
    else if (type === 'jumper') {
        enemies.push({
            x: platX + 20, y: y - 24, w: 22, h: 24, vx: 1.2, vy: 0, type: 'jumper',
            platLeft: platX, platRight: platX + w - 22,
            groundY: y, jumpTimer: 60 + Math.floor(Math.random() * 40),
            alive: true
        });
    }
    else if (type === 'shooter') {
        enemies.push({
            x: platX + w / 2 - 12, y: y - 26, w: 24, h: 26, vx: 0, type: 'shooter',
            shootTimer: 60 + Math.floor(Math.random() * 60), alive: true
        });
    }
    else if (type === 'splitter') {
        enemies.push({
            x: platX + 20, y: y - 26, w: 26, h: 26, vx: 1.6, type: 'splitter',
            platLeft: platX, platRight: platX + w - 26, alive: true, isSplit: false
        });
    }
    else if (type === 'phantom') {
        enemies.push({
            x: platX + w / 2, y: y - 70, w: 26, h: 26, vx: 0, type: 'phantom',
            baseX: platX + w / 2, baseY: y - 70,
            state: 'hidden', ambushTimer: 0, alive: true
        });
    }
    else if (type === 'diagonalShooter') {
        enemies.push({
            x: platX + w / 2 - 14, y: y - 28, w: 28, h: 28, vx: 0, type: 'diagonalShooter',
            burstTimer: 80 + Math.floor(Math.random() * 40), alive: true
        });
    }
    else if (type === 'smartMine') {
        enemies.push({
            x: platX + w / 2, y: y - 60, w: 22, h: 22, vx: 0, type: 'smartMine',
            baseY: y - 60, phase: Math.random() * Math.PI * 2, alive: true
        });
    }
    else if (type === 'dasher') {
        enemies.push({
            x: platX + w / 2 - 14, y: y - 28, w: 28, h: 28, vx: 0, type: 'dasher',
            dashState: 'idle', dashTimer: 0, dashVx: 0,
            homeX: platX + w / 2 - 14, alive: true
        });
    }
}

// ═══ LÓGICA DE TRANSICIÓN DE CHUNKS SEGUROS ═══
function generateSafeZoneChunk(safeZoneStartPx, zonePosition) {
    const startX = safeZoneStartPx;
    platforms.push({
        x: startX, y: 480, w: settings.safeZoneWidthPx, h: 20, isSafeZone: true
    });
    lastPlatX = startX + settings.safeZoneWidthPx;
    lastPlatY = 480;
    for (let i = 0; i < 5; i++) {
        const coinX = startX + 100 + i * 200;
        coins.push({ x: coinX, y: 440, collected: false });
    }
    shop.spawnNpcAt(startX, zonePosition);
    nextChunkX = Math.max(nextChunkX, startX + settings.safeZoneWidthPx);
}

// ═══ VERIFICAR Y GENERAR ZONAS SEGURAS ═══
function checkAndGenerateSafeZones() {
    for (const pos of settings.safeZonePositions) {
        const startPx = pos * 10;
        const endPx = startPx + settings.safeZoneWidthPx;
        if (systemState.visitedSafeZones.includes(pos)) continue;
        if (nextChunkX >= startPx - 300 && nextChunkX < endPx) {
            if (nextChunkX < startPx) nextChunkX = startPx;
            generateSafeZoneChunk(startPx, pos);
            systemState.visitedSafeZones.push(pos);
            phaseTransitionTimer = 180;
            phaseTransitionText = '★ ZONA SEGURA ' + systemState.visitedSafeZones.length + ' ★';
            return;
        }
    }
}

function generateInitialGround() {
    platforms.push({ x: -100, y: 480, w: 500, h: 20 });
    lastPlatX = 400;
    lastPlatY = 400;
    for (let i = 0; i < 5; i++) {
        if (isInSafeZone(nextChunkX)) {
            checkAndGenerateSafeZones();
        } else {
            generateNormalChunk(nextChunkX);
        }
    }
}

// ═══════════════════════════════════════════════════════
//  INICIALIZACIÓN DEL SISTEMA
//  ★ Resetea TODO el estado del juego a valores iniciales.
// ═══════════════════════════════════════════════════════
function initGame() {
    console.log('[INIT] Inicializando juego...');
    platforms = []; movPlatsV = []; coins = []; enemies = [];
    projectiles = []; missiles = []; windZones = [];
    parts = []; shockwaves = []; trapPlats = [];

    camera.reset();
    player.reset();
    shop.reset();

    systemState.phase = 1;
    systemState.distance = 0;
    systemState.kills = 0;
    systemState.coins = 0;
    systemState.startTime = Date.now();
    systemState.endTime = 0;
    systemState.portalSpawned = false;
    systemState.portalX = settings.goalDistance * 10;
    systemState.visitedSafeZones = [];
    systemState.threatFrozen = false;
    systemState.cinematicTimer = 0;
    systemState.cinematicPhase = 0;

    settings.moveSpeed = 5.0;

    nextChunkX = 0;
    lastPlatX = 0;
    lastPlatY = 400;
    dangerX = -300;
    dangerSpeed = settings.dangerBaseSpeed;
    comboCount = 0;
    comboTimer = 0;
    frameCount = 0;
    phaseTransitionTimer = 0;
    phaseTransitionText = '';
    shopFeedback = null;

    cinematicGlitchParticles = [];
    cinematicTypedText = '';
    cinematicTypeIndex = 0;
    cinematicTypeTimer = 0;
    cinematicCurrentLine = 0;
    cinematicCreditsOffset = 0;

    keys = {};
    keyTimestamps = {};

    generateInitialGround();
    updateHUD();
    console.log('[INIT] Juego inicializado correctamente');
}

// ═══════════════════════════════════════════════════════
//  TRANSICIONES DE LA FSM
// ═══════════════════════════════════════════════════════
function startGame() {
    console.log('[START] Iniciando juego...');
    initGame();
    systemState.transition('PLAYING');

    // Ocultar overlay INMEDIATAMENTE
    const overlay = document.getElementById('msgOverlay');
    if (overlay) {
        overlay.classList.remove('show');
        overlay.style.display = 'none';
    }

    // Iniciar música procedural según fase 1
    audioEngine.setPhase(1);
    audioEngine.playMusic();

    keys = {};
    keyTimestamps = {};
    console.log('[START] Juego iniciado - Estado: PLAYING');
}

function triggerGameOver(reason) {
    systemState.endTime = Date.now();
    systemState.transition('GAMEOVER');
    audioEngine.stopMusic();
    audioEngine.sfxHit();
    const time = ((systemState.endTime - systemState.startTime) / 1000).toFixed(1);
    const html = '<span style="color:#ff003c">' + reason + '</span><br><br>' +
        'Distancia: <b class="key-cyan">' + Math.floor(systemState.distance) + 'm</b><br>' +
        'Monedas: <b class="key-yellow">' + systemState.coins + '</b><br>' +
        'Enemigos: <b class="key-magenta">' + systemState.kills + '</b><br>' +
        'Tiempo: <b class="key-green">' + time + 's</b>';
    showMsg('Fallo del sistema', html, '¿Reintentar?');
}

// ═══════════════════════════════════════════════════════
//  [MÓDULO 7] GATILLO DE VICTORIA → CINEMÁTICA
//  La cinemática se ejecuta en 4 fases controladas por
//  systemState.cinematicPhase y cinematicTimer.
// ═══════════════════════════════════════════════════════
function triggerVictory() {
    systemState.endTime = Date.now();
    systemState.transition('VICTORY');
    audioEngine.stopMusic();
    audioEngine.sfxExplode();
    console.log('[VICTORY] Cinemática iniciada — 4 fases');
}

// ═══════════════════════════════════════════════════════
//  HUD Y OVERLAYS
// ═══════════════════════════════════════════════════════
function updateHUD() {
    const dEl = document.getElementById('distEl');
    const pEl = document.getElementById('phaseEl');
    const kEl = document.getElementById('killsEl');
    const cEl = document.getElementById('coinsEl');
    if (dEl) dEl.textContent = Math.floor(systemState.distance);
    if (pEl) pEl.textContent = systemState.phase;
    if (kEl) kEl.textContent = systemState.kills;
    if (cEl) cEl.textContent = systemState.coins;
}

function updateSkillHud() {
    const el = document.getElementById('skHud');
    if (!el) return;
    if (player.hasShield && !player.isShielded && player.shieldCooldown > 0) {
        el.style.color = '#555';
        el.textContent = '🛡 ' + Math.round((1 - player.shieldCooldown / settings.shieldCooldownMax) * 100) + '%';
    } else if (player.repulsorTimer > 0) {
        el.style.color = '#00ffff';
        el.textContent = '🛡 SHIELD!';
    } else if (player.repulsorCd > 0) {
        el.style.color = '#555';
        el.textContent = '🛡 ' + Math.round((1 - player.repulsorCd / settings.repulsorCooldown) * 100) + '%';
    } else if (player.missileCd > 0) {
        el.style.color = '#555';
        const effCd = Math.max(30, player.missileCdMax - player.missileCdBonus);
        el.textContent = '🚀 ' + Math.round((1 - player.missileCd / effCd) * 100) + '%';
    } else {
        el.style.color = '#39ff14';
        el.textContent = '🚀 LISTO';
    }
}

function showMsg(title, sub, btn) {
    const overlay = document.getElementById('msgOverlay');
    const titleEl = document.getElementById('msgTitle');
    const subEl = document.getElementById('msgSub');
    const btnEl = document.getElementById('msgBtn');
    if (titleEl) titleEl.textContent = title;
    if (subEl) subEl.innerHTML = sub;
    if (btnEl) btnEl.textContent = btn;
    if (overlay) {
        overlay.classList.add('show');
        overlay.style.display = 'flex';
    }
}

function hideMsg() {
    const overlay = document.getElementById('msgOverlay');
    if (overlay) {
        overlay.classList.remove('show');
        overlay.style.display = 'none';
    }
}

// ═══════════════════════════════════════════════════════
//  UTILIDADES GEOMÉTRICAS
// ═══════════════════════════════════════════════════════
function rc(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx &&
           ay < by + bh && ay + ah > by;
}

function dist(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
}

function spawnPts(x, y, col, n) {
    n = n || 8;
    for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 / n) * i + Math.random() * 0.4;
        parts.push({
            x: x, y: y,
            vx: Math.cos(a) * (2 + Math.random() * 2.5),
            vy: Math.sin(a) * 3 - 1,
            life: 1,
            col: col
        });
    }
}

// ═══════════════════════════════════════════════════════
//  SISTEMA DE DAÑO AL JUGADOR
//  ★ MÓDULO 3: Escudo recargable con cooldown
// ═══════════════════════════════════════════════════════
function killPlayer(msg) {
    if (player.inv > 0) return;

    // ★ Si tiene escudo activo, absorber el daño
    if (player.hasShield && player.isShielded) {
        player.isShielded = false;
        player.shieldCooldown = settings.shieldCooldownMax;
        player.inv = 60;
        audioEngine.sfxHit();
        for (let i = 0; i < 30; i++) {
            const a = (Math.PI * 2 / 30) * i;
            const r = 30 + Math.random() * 20;
            parts.push({
                x: player.x + player.w / 2 + Math.cos(a) * r,
                y: player.y + player.h / 2 + Math.sin(a) * r,
                vx: Math.cos(a) * 2,
                vy: Math.sin(a) * 2,
                life: 1,
                col: '#00ffff'
            });
        }
        shopFeedback = { text: '🛡 ESCUDO ABSORBIÓ', color: '#00ffff', timer: 60 };
        return;
    }

    spawnPts(player.x + 11, player.y + 14, settings.colors.neonMagenta, 25);
    triggerGameOver(msg);
}

// ═══════════════════════════════════════════════════════
//  SISTEMA DE COMBATE
// ═══════════════════════════════════════════════════════

// ── 1. LANZAMIENTO DE MISIL ───────────────────────────
function launchMissile(targetX, targetY) {
    if (player.missileCd > 0) return;
    const startX = player.x + player.w / 2;
    const startY = player.y + player.h / 2;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    missiles.push({
        x: startX, y: startY,
        vx: (dx / d) * settings.missileSpeed,
        vy: (dy / d) * settings.missileSpeed,
        targetX: targetX, targetY: targetY,
        life: 120
    });
    player.missileCd = player.missileCdMax;
    audioEngine.sfxExplode();
}

// ── EXPLOSIÓN DE MISIL ────────────────────────────────
function explodeMissile(m) {
    audioEngine.sfxExplode();
    for (let i = 0; i < 30; i++) {
        const a = (Math.PI * 2 / 30) * i;
        parts.push({
            x: m.targetX, y: m.targetY,
            vx: Math.cos(a) * (4 + Math.random() * 4),
            vy: Math.sin(a) * (4 + Math.random() * 4),
            life: 1,
            col: settings.colors.neonOrange
        });
    }
    for (const e of enemies) {
        if (!e.alive) continue;
        const d = dist(e.x + e.w / 2, e.y + e.h / 2, m.targetX, m.targetY);
        if (d < settings.missileRadius) killEnemy(e);
    }
}

// ── 2. REPULSOR CINÉTICO (Escudo Defensivo) ───────────
function activateRepulsor() {
    if (player.repulsorCd > 0 || player.repulsorTimer > 0) return;
    player.repulsorTimer = settings.repulsorDuration;
    audioEngine.sfxDash();
    shockwaves.push({
        x: player.x + player.w / 2,
        y: player.y + player.h / 2,
        radius: 10,
        maxRadius: settings.repulsorRadius,
        life: 1,
        col: settings.colors.neonCyan,
        type: 'repulsor'
    });
    for (const e of enemies) {
        if (!e.alive) continue;
        const d = dist(e.x + e.w / 2, e.y + e.h / 2,
                      player.x + player.w / 2, player.y + player.h / 2);
        if (d < settings.repulsorRadius) {
            const dx = (e.x + e.w / 2) - (player.x + player.w / 2);
            const dy = (e.y + e.h / 2) - (player.y + player.h / 2);
            const nd = d || 1;
            e.x += (dx / nd) * settings.repulsorKnockback * 5;
            e.y += (dy / nd) * settings.repulsorKnockback * 3;
        }
    }
    for (const p of projectiles) {
        const d = dist(p.x, p.y, player.x + player.w / 2, player.y + player.h / 2);
        if (d < settings.repulsorRadius) {
            p.vx = -p.vx * 1.5;
            p.vy = -p.vy * 1.5;
            p.deflected = true;
        }
    }
}

// ── 3. GROUND POUND (Caída de Impacto) ────────────────
function startGroundPound() {
    if (player.onGround || player.isPounding || player.poundCooldown > 0) return;
    player.isPounding = true;
    player.poundShockwaveDone = false;
    player.vx = 0;
    player.vy = settings.poundSpeed;
    player.poundCooldown = settings.poundCooldown;
}

function triggerPoundShockwave() {
    if (player.poundShockwaveDone) return;
    player.poundShockwaveDone = true;
    audioEngine.sfxExplode();
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h;
    shockwaves.push({
        x: cx, y: cy, radius: 10,
        maxRadius: settings.poundShockwave, life: 1,
        col: settings.colors.neonMagenta, type: 'pound'
    });
    for (let i = 0; i < 20; i++) {
        const side = i < 10 ? -1 : 1;
        parts.push({
            x: cx, y: cy,
            vx: side * (2 + Math.random() * 4),
            vy: -Math.random() * 3,
            life: 1,
            col: settings.colors.neonMagenta
        });
    }
    for (const e of enemies) {
        if (!e.alive) continue;
        if (e.type === 'fly' || e.type === 'phantom' || e.type === 'smartMine') continue;
        const d = dist(e.x + e.w / 2, e.y + e.h / 2, cx, cy);
        if (d < settings.poundShockwave) killEnemy(e);
    }
}

function killEnemy(e) {
    if (!e.alive) return;
    audioEngine.sfxHit();
    if (e.type === 'splitter' && !e.isSplit) {
        e.alive = false;
        const halfW = e.w / 2;
        const halfH = e.h / 2;
        enemies.push({
            x: e.x - 10, y: e.y, w: halfW, h: halfH, vx: -2.4, type: 'splitter',
            platLeft: e.x - 100, platRight: e.x + 100, alive: true, isSplit: true
        });
        enemies.push({
            x: e.x + e.w, y: e.y, w: halfW, h: halfH, vx: 2.4, type: 'splitter',
            platLeft: e.x - 100, platRight: e.x + 100, alive: true, isSplit: true
        });
        spawnPts(e.x + e.w / 2, e.y + e.h / 2, settings.colors.neonOrange, 15);
    } else {
        e.alive = false;
        spawnPts(e.x + e.w / 2, e.y + e.h / 2, settings.colors.neonRed, 12);
    }
    systemState.kills++;
    updateHUD();
}

// ═══════════════════════════════════════════════════════
//  [MÓDULO 12] MOTOR DE AUDIO PROCEDURAL (Web Audio API)
//  ★ Sintetizador interno con osciladores sawtooth/square.
//  ★ NO usa archivos externos — ondas generadas matemáticamente.
//  ★ Tempo y pitch se aceleran según fase (1→2→3).
//  ★ SFX: jump (pitido agudo), explode (ruido blanco filtrado),
//    coin/purchase (campanilla armónica), hit (thud grave),
//    dash (barrido sawtooth).
//  ★ AudioContext se inicializa ESTRICTAMENTE tras interacción
//    del usuario (click en #msgBtn) para evitar bloqueos del
//    navegador (política autoplay).
// ═══════════════════════════════════════════════════════
const audioEngine = {
    ctx: null,
    masterGain: null,
    musicGain: null,
    sfxGain: null,
    musicPlaying: false,
    musicScheduler: null,
    currentPhase: 1,
    bpm: 110,
    nextNoteTime: 0,
    currentStep: 0,

    // ═══ INICIALIZACIÓN PEREZOSA DEL AudioContext ═══
    // ★ Se llama desde el handler del botón #msgBtn para
    //   cumplir con la política de autoplay de Chrome/Firefox.
    init() {
        if (this.ctx) return true;
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) { console.warn('[AUDIO] Web Audio API no disponible'); return false; }
            this.ctx = new AC();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.8;
            this.masterGain.connect(this.ctx.destination);

            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = settings.musicVolume;
            this.musicGain.connect(this.masterGain);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = settings.sfxVolume;
            this.sfxGain.connect(this.masterGain);

            // ★ Algunos navegadores arrancan en estado suspended
            if (this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
            console.log('[AUDIO] Web Audio API inicializado | sampleRate:', this.ctx.sampleRate);
            return true;
        } catch (e) {
            console.warn('[AUDIO] Error al inicializar:', e);
            return false;
        }
    },

    // ═══ CAMBIO DE FASE MUSICAL ═══
    // Fase 1: 110 BPM (base cyberpunk)
    // Fase 2: 140 BPM (acelerado)
    // Fase 3: 170 BPM (alerta crítica)
    setPhase(phase) {
        this.currentPhase = phase;
        this.bpm = 110 + (phase - 1) * 30;
        console.log('[AUDIO] Fase musical →', phase, '| BPM:', this.bpm);
    },

    // ═══ INICIAR BUCLE MUSICAL ═══
    playMusic() {
        if (!this.ctx || this.musicPlaying) return;
        this.musicPlaying = true;
        this.nextNoteTime = this.ctx.currentTime + 0.1;
        this.currentStep = 0;
        this._scheduleLoop();
        console.log('[AUDIO] Música procedural iniciada');
    },

    stopMusic() {
        this.musicPlaying = false;
        if (this.musicScheduler) {
            clearTimeout(this.musicScheduler);
            this.musicScheduler = null;
        }
        console.log('[AUDIO] Música detenida');
    },

    // ═══ PLANIFICADOR LOOK-AHEAD (25ms) ═══
    _scheduleLoop() {
        if (!this.musicPlaying || !this.ctx) return;
        const secondsPerStep = 60.0 / this.bpm / 4; // semicorcheas
        while (this.nextNoteTime < this.ctx.currentTime + 0.1) {
            this._playStep(this.currentStep, this.nextNoteTime);
            this.nextNoteTime += secondsPerStep;
            this.currentStep = (this.currentStep + 1) % 16;
        }
        const self = this;
        this.musicScheduler = setTimeout(function() { self._scheduleLoop(); }, 25);
    },

    // ═══ PASO MUSICAL (16 pasos por compás) ═══
    _playStep(step, time) {
        // ★ Bajo sawtooth en cuartos (steps 0,4,8,12) — patrón cyberpunk
        const bassNotes = [55, 0, 0, 0, 55, 0, 0, 0, 73, 0, 0, 0, 65, 0, 0, 0];
        if (bassNotes[step] > 0) {
            this._playNote('sawtooth', bassNotes[step], time, 0.35, 0.18);
        }

        // ★ Kick (sub-bass) en steps 0 y 8
        if (step === 0 || step === 8) {
            this._playKick(time);
        }

        // ★ Hi-hat (ruido blanco filtrado) en steps impares
        if (step % 2 === 1) {
            this._playHat(time);
        }

        // ★ Arpegio melódico square — más agudo según fase
        const leadPattern = [220, 0, 277, 0, 330, 0, 277, 0, 220, 0, 277, 0, 440, 0, 330, 0];
        if (leadPattern[step] > 0) {
            const pitchMult = 1 + (this.currentPhase - 1) * 0.08;
            this._playNote('square', leadPattern[step] * pitchMult, time, 0.12, 0.06);
        }

        // ★ En fase 3 añadimos alarmas (pitos agudos) cada 4 steps
        if (this.currentPhase === 3 && (step === 6 || step === 14)) {
            this._playNote('square', 1320, time, 0.08, 0.05);
        }
    },

    // ═══ NOTA INDIVIDUAL (oscilador + envelope ADSR) ═══
    _playNote(type, freq, time, duration, vol) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(vol, time + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(time);
        osc.stop(time + duration);
    },

    // ═══ KICK (sine con pitch drop) ═══
    _playKick(time) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(50, time + 0.1);
        gain.gain.setValueAtTime(0.4, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(time);
        osc.stop(time + 0.15);
    },

    // ═══ HI-HAT (ruido blanco con highpass) ═══
    _playHat(time) {
        if (!this.ctx) return;
        const noise = this.ctx.createBufferSource();
        const buffer = this.ctx.createBuffer(1, 1000, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        noise.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 7000;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.06, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);
        noise.start(time);
        noise.stop(time + 0.04);
    },

    // ═══ SFX: SALTO (pitido digital agudo square) ═══
    sfxJump() {
        if (!this.ctx) return;
        const time = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, time);
        osc.frequency.exponentialRampToValueAtTime(880, time + 0.1);
        gain.gain.setValueAtTime(0.18, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(time);
        osc.stop(time + 0.12);
    },

    // ═══ SFX: EXPLOSIÓN (ruido blanco con lowpass barrido) ═══
    sfxExplode() {
        if (!this.ctx) return;
        const time = this.ctx.currentTime;
        const noise = this.ctx.createBufferSource();
        const buffer = this.ctx.createBuffer(1, 8000, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        noise.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, time);
        filter.frequency.exponentialRampToValueAtTime(200, time + 0.3);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.4, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        noise.start(time);
        noise.stop(time + 0.3);
    },

    // ═══ SFX: MONEDA (campanilla armónica seno) ═══
    sfxCoin() {
        if (!this.ctx) return;
        const time = this.ctx.currentTime;
        const freqs = [880, 1320, 1760];
        for (let i = 0; i < freqs.length; i++) {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freqs[i];
            const startT = time + i * 0.04;
            gain.gain.setValueAtTime(0, startT);
            gain.gain.linearRampToValueAtTime(0.12, startT + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.001, startT + 0.18);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(startT);
            osc.stop(startT + 0.18);
        }
    },

    // ═══ SFX: COMPRA (campanilla armónica triangle ascendente) ═══
    sfxPurchase() {
        if (!this.ctx) return;
        const time = this.ctx.currentTime;
        const freqs = [523, 659, 784, 1047];
        for (let i = 0; i < freqs.length; i++) {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freqs[i];
            const startT = time + i * 0.06;
            gain.gain.setValueAtTime(0, startT);
            gain.gain.linearRampToValueAtTime(0.15, startT + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.001, startT + 0.28);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(startT);
            osc.stop(startT + 0.28);
        }
    },

    // ═══ SFX: IMPACTO (sawtooth grave descendente) ═══
    sfxHit() {
        if (!this.ctx) return;
        const time = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, time);
        osc.frequency.exponentialRampToValueAtTime(60, time + 0.15);
        gain.gain.setValueAtTime(0.2, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(time);
        osc.stop(time + 0.15);
    },

    // ═══ SFX: DASH (barrido sawtooth descendente) ═══
    sfxDash() {
        if (!this.ctx) return;
        const time = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(800, time);
        osc.frequency.exponentialRampToValueAtTime(200, time + 0.15);
        gain.gain.setValueAtTime(0.12, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(time);
        osc.stop(time + 0.15);
    }
};

// ═══════════════════════════════════════════════════════
//  [MÓDULO 13] CINEMÁTICA DE VICTORIA (4 FASES)
//  ★ Fase 0: Corte de control — jugador atraído al centro,
//    elevación con oscilación sinusoidal, anillos cian/magenta.
//  ★ Fase 1: Colapso del Mainframe — barra roja devora el
//    escenario, plataformas y enemigos se desintegran en
//    partículas glitch corruptas.
//  ★ Fase 2: Terminal Matrix — fondo negro absoluto, efecto
//    teletipo con texto verde neón y jerga de sistemas ISSI.
//  ★ Fase 3: Créditos y Reinicio — scroll vertical ascendente
//    con créditos del proyecto y botón "REINICIAR NÚCLEO".
// ═══════════════════════════════════════════════════════
const VICTORY_LINES = [
    'CONEXIÓN ENTRANTE...',
    'PURGANDO MALWARE...',
    'ELIMINANDO CODIGO MALICIOSO: 100%...',
    'INTEGRIDAD DEL FIREWALL RESTABLECIDA...',
    'SISTEMA SEGURO.'
];

const CREDITS_LINES = [
    '*** ESCAPE DEL MAINFRAME ***',
    '',
    'PROYECTO FINAL',
    'INTRODUCCION A LA INGENIERIA',
    'DE SISTEMAS E INFORMATICA',
    '',
    '*** Gracias por jugar ***',
];

// ═══ ACTUALIZACIÓN DE LA CINEMÁTICA ═══
function updateCinematic() {
    systemState.cinematicTimer++;

    // ── FASE 0: ASCENSO CONTROLADO (180 frames) ──
    if (systemState.cinematicPhase === 0) {
        // Corte de Control: inputs desactivados, jugador atraído al centro
        keys = {};
        const targetX = camera.x + settings.W / 2 - player.w / 2;
        player.x += (targetX - player.x) * 0.08;
        // Elevación vertical con oscilación sinusoidal
        const targetY = 220;
        player.y += (targetY - player.y) * 0.05;
        player.y += Math.sin(systemState.cinematicTimer * 0.08) * 1.5;
        player.vy = 0; player.vx = 0;

        // Emitir anillos expansivos cian y magenta alternados
        if (systemState.cinematicTimer % 8 === 0) {
            const col = (systemState.cinematicTimer % 16 === 0) ? '#00ffff' : '#ff007f';
            shockwaves.push({
                x: player.x + player.w / 2,
                y: player.y + player.h / 2,
                radius: 10,
                maxRadius: 80,
                life: 1,
                col: col,
                type: 'cinematic'
            });
        }
        // Partículas binarias acompañantes
        if (systemState.cinematicTimer % 4 === 0) {
            for (let i = 0; i < 4; i++) {
                const a = Math.random() * Math.PI * 2;
                parts.push({
                    x: player.x + player.w / 2,
                    y: player.y + player.h / 2,
                    vx: Math.cos(a) * 2,
                    vy: Math.sin(a) * 2,
                    life: 1,
                    col: Math.random() < 0.5 ? '#00ffff' : '#ff007f'
                });
            }
        }

        if (systemState.cinematicTimer >= 180) {
            systemState.cinematicPhase = 1;
            systemState.cinematicTimer = 0;
            audioEngine.sfxExplode();
            // Inicializar partículas glitch a partir de todas las plataformas y enemigos
            for (const p of platforms) {
                for (let i = 0; i < 8; i++) {
                    cinematicGlitchParticles.push({
                        x: p.x + Math.random() * p.w,
                        y: p.y + Math.random() * p.h,
                        vx: (Math.random() - 0.5) * 3,
                        vy: -Math.random() * 4 - 1,
                        rot: Math.random() * Math.PI * 2,
                        rotSpeed: (Math.random() - 0.5) * 0.2,
                        size: 4 + Math.random() * 6,
                        col: Math.random() < 0.5 ? '#ff003c' : '#ff007f',
                        life: 1
                    });
                }
            }
            for (const e of enemies) {
                cinematicGlitchParticles.push({
                    x: e.x + e.w / 2, y: e.y + e.h / 2,
                    vx: (Math.random() - 0.5) * 4,
                    vy: -Math.random() * 5 - 1,
                    rot: Math.random() * Math.PI * 2,
                    rotSpeed: (Math.random() - 0.5) * 0.2,
                    size: 5 + Math.random() * 4,
                    col: '#aa00ff', life: 1
                });
            }
            for (const mp of movPlatsV) {
                cinematicGlitchParticles.push({
                    x: mp.x + mp.w / 2, y: mp.y,
                    vx: (Math.random() - 0.5) * 3,
                    vy: -Math.random() * 3,
                    rot: 0, rotSpeed: 0.1,
                    size: 4, col: '#39ff14', life: 1
                });
            }
            platforms = []; enemies = []; coins = [];
            movPlatsV = []; trapPlats = []; projectiles = [];
            console.log('[CINEMATIC] Fase 1: Colapso del Mainframe');
        }
    }
    // ── FASE 1: COLAPSO DEL MAINFRAME (180 frames) ──
    else if (systemState.cinematicPhase === 1) {
        // La barra roja parpadea violentamente y se expande devorando todo
        const blink = Math.floor(systemState.cinematicTimer / 4) % 2 === 0;
        const expandRate = (settings.W + 400) / 180;
        dangerX += expandRate;
        if (blink) dangerX += 8; // parpadeo violento

        // Actualizar partículas glitch
        for (const gp of cinematicGlitchParticles) {
            gp.x += gp.vx;
            gp.y += gp.vy;
            gp.vy += 0.18; // gravedad glitch
            gp.rot += gp.rotSpeed;
            gp.life -= 0.004;
        }
        cinematicGlitchParticles = cinematicGlitchParticles.filter(function(p) {
            return p.life > 0 && p.y < settings.H + 60;
        });

        // Partículas extra que nacen del borde izquierdo (efecto "devorar")
        if (systemState.cinematicTimer % 3 === 0) {
            for (let i = 0; i < 6; i++) {
                cinematicGlitchParticles.push({
                    x: dangerX,
                    y: Math.random() * settings.H,
                    vx: (Math.random() - 0.5) * 4,
                    vy: -Math.random() * 3,
                    rot: 0, rotSpeed: 0.15,
                    size: 3 + Math.random() * 5,
                    col: '#ff003c', life: 0.8
                });
            }
        }

        if (systemState.cinematicTimer >= 180) {
            systemState.cinematicPhase = 2;
            systemState.cinematicTimer = 0;
            cinematicTypedText = '';
            cinematicTypeIndex = 0;
            cinematicTypeTimer = 0;
            cinematicCurrentLine = 0;
            console.log('[CINEMATIC] Fase 2: Terminal Matrix');
        }
    }
    // ── FASE 2: TERMINAL MATRIX (teletipo) ──
    else if (systemState.cinematicPhase === 2) {
        cinematicTypeTimer++;
        // Velocidad de tecleo: 1 carácter cada 4 frames
        if (cinematicTypeTimer >= 4 && cinematicCurrentLine < VICTORY_LINES.length) {
            cinematicTypeTimer = 0;
            const fullLine = VICTORY_LINES[cinematicCurrentLine];
            if (cinematicTypeIndex < fullLine.length) {
                cinematicTypedText += fullLine[cinematicTypeIndex];
                cinematicTypeIndex++;
                // Sonido de tecla
                if (cinematicTypeIndex % 2 === 0) {
                    audioEngine.sfxJump();
                }
            } else {
                cinematicTypedText += '\n';
                cinematicCurrentLine++;
                cinematicTypeIndex = 0;
            }
        }

        // Cuando se teclean todas las líneas + pausa de 90 frames, ir a créditos
        if (cinematicCurrentLine >= VICTORY_LINES.length && systemState.cinematicTimer > 90) {
            systemState.cinematicPhase = 3;
            systemState.cinematicTimer = 0;
            cinematicCreditsOffset = 0;
            audioEngine.sfxPurchase();
            console.log('[CINEMATIC] Fase 3: Créditos y Reinicio');
        }
    }
    // ── FASE 3: CRÉDITOS Y REINICIO ──
    else if (systemState.cinematicPhase === 3) {
        cinematicCreditsOffset += 0.8;
        // Repetir el scroll infinitamente
        const totalHeight = CREDITS_LINES.length * 26;
        if (cinematicCreditsOffset > totalHeight + settings.H) {
            cinematicCreditsOffset = 0;
        }
    }

    // Actualizar partículas residuales y ondas expansivas
    shockwaves = shockwaves.filter(function(s) { return s.life > 0; });
    for (const s of shockwaves) {
        s.radius += (s.maxRadius - s.radius) * 0.2;
        s.life -= 0.04;
    }
    parts = parts.filter(function(p) { return p.life > 0; });
    for (const p of parts) {
        p.x += p.vx; p.y += p.vy;
        p.vy += 0.1; p.life -= 0.04;
    }
}

// ═══════════════════════════════════════════════════════
//  UPDATE PRINCIPAL (solo en PLAYING)
//  ★ Gestión dinámica de saltos y escudo recargable
//  ★ Control de velocidad del Mainframe brutal
//  ★ Sistema anti-teclas-pegadas con timestamps
// ═══════════════════════════════════════════════════════
function update() {
    if (systemState.current !== 'PLAYING') return;
    frameCount++;

    // ── [A] Sistema anti-teclas-pegadas con timestamps
    const now = Date.now();
    for (const key in keyTimestamps) {
        if (keys[key] && now - keyTimestamps[key] > settings.keyTimeout) {
            keys[key] = false;
            delete keyTimestamps[key];
        }
    }

    // ── [B] KNOCKBACK CON TIMER ESTRICTO (0.2s max)
    if (player.knockbackTimer > 0) {
        player.vx = player.knockbackVx;
        player.vy = player.knockbackVy;
        player.knockbackTimer--;
        if (player.knockbackTimer === 0) {
            player.knockbackVx = 0;
            player.knockbackVy = 0;
        }
    }

    // ── [C] MOVIMIENTO HORIZONTAL
    const leftPressed = keys['ArrowLeft'] || keys['a'] || keys['A'];
    const rightPressed = keys['ArrowRight'] || keys['d'] || keys['D'];

    if (player.knockbackTimer > 0) {
        // Solo knockback
    } else if (player.isPounding) {
        player.vx = 0;
    } else if (player.dashTimer > 0) {
        player.vx = settings.dashSpeed * player.facing;
        player.dashTimer--;
    } else if (leftPressed) {
        player.vx = -settings.moveSpeed;
        player.facing = -1;
    } else if (rightPressed) {
        player.vx = settings.moveSpeed;
        player.facing = 1;
    } else {
        player.vx *= settings.friction;
        if (Math.abs(player.vx) < 0.1) player.vx = 0;
    }

    // Safety check: movimiento fantasma
    if (!leftPressed && !rightPressed && player.dashTimer === 0 &&
        player.knockbackTimer === 0 && !player.isPounding) {
        if (Math.abs(player.vx) > 0.5) player.vx = 0;
    }

    // ── [D] GROUND POUND (S en aire)
    if ((keys['ArrowDown'] || keys['s'] || keys['S']) && !player.onGround && !player.isPounding) {
        startGroundPound();
    }

    // ── [E] BAJAR PLATAFORMA (S en suelo)
    if ((keys['ArrowDown'] || keys['s'] || keys['S']) && player.onGround && !player.isPounding) {
        player.dropTimer = 15;
        player.vy = 2.5;
        player.onGround = false;
    }
    if (player.dropTimer > 0) player.dropTimer--;

    // ── [F] COYOTE TIME + JUMP BUFFER
    if (player.onGround) {
        player.coyoteTimer = 7;
        player.airDashUsed = false;
        player.jumpsLeft = player.maxJumps;
    } else {
        if (player.coyoteTimer > 0) player.coyoteTimer--;
    }

    const jumpPressed = keys['ArrowUp'] || keys['w'] || keys['W'] || keys[' '];
    if (jumpPressed) {
        player.jumpBuffer = 7;
    } else {
        if (player.jumpBuffer > 0) player.jumpBuffer--;
    }

    // ── [G] SALTO TRIPLE REAL
    if (player.jumpBuffer > 0 && !player.isPounding) {
        if (player.onGround || player.coyoteTimer > 0) {
            player.vy = settings.jumpForce;
            player.onGround = false;
            player.coyoteTimer = 0;
            player.jumpBuffer = 0;
            player.jumpsLeft = player.maxJumps - 1;
            audioEngine.sfxJump();
        } else if (player.jumpsLeft > 0) {
            player.vy = settings.jumpForce;
            player.jumpBuffer = 0;
            player.jumpsLeft--;
            spawnPts(player.x + 11, player.y + 28, settings.colors.neonCyan, 6);
            audioEngine.sfxJump();
        }
    }

    // ── [H] DASH (Shift)
    if (keys['Shift'] && player.dashCd === 0 && !player.isPounding) {
        const canGround = player.onGround || player.coyoteTimer > 0;
        const canAir = !player.onGround && !player.airDashUsed;
        if (canGround || canAir) {
            keys['Shift'] = false;
            player.dashTimer = settings.dashDuration;
            player.dashCd = settings.dashCooldown;
            if (!player.onGround) {
                player.airDashUsed = true;
                player.vy = 0;
            }
            spawnPts(player.x + 11, player.y + 14, settings.colors.neonMagenta, 10);
            audioEngine.sfxDash();
        }
    }
    if (player.dashCd > 0) player.dashCd--;

    // ── [I] REPULSOR (E)
    if ((keys['e'] || keys['E']) && player.repulsorCd === 0) {
        keys['e'] = false; keys['E'] = false;
        activateRepulsor();
    }
    if (player.repulsorTimer > 0) player.repulsorTimer--;
    if (player.repulsorCd > 0) player.repulsorCd--;

    // ── [J] RECARGAS
    if (player.missileCd > 0) player.missileCd--;
    if (player.poundCooldown > 0) player.poundCooldown--;

    // ★ Recarga del escudo
    if (player.shieldCooldown > 0) {
        player.shieldCooldown--;
        if (player.shieldCooldown === 0 && player.hasShield) {
            player.isShielded = true;
            spawnPts(player.x + player.w / 2, player.y + player.h / 2, '#00ffff', 20);
            audioEngine.sfxCoin();
        }
    }

    // ── [K] LIMITAR VELOCIDADES
    if (player.vx > settings.maxVx) player.vx = settings.maxVx;
    if (player.vx < -settings.maxVx) player.vx = -settings.maxVx;
    if (player.vy > settings.maxVy) player.vy = settings.maxVy;
    if (player.vy < -settings.maxVy) player.vy = -settings.maxVy;

    // ── [L] GRAVEDAD
    if (!player.isPounding) {
        player.vy += settings.gravity;
    }

    // ── [M] ZONAS DE VIENTO
    for (const wz of windZones) {
        if (rc(player.x, player.y, player.w, player.h, wz.x, wz.y, wz.w, wz.h)) {
            player.vx += wz.force * 0.3;
            spawnPts(player.x + 11, player.y + 14, 'rgba(135, 206, 235, 0.5)', 2);
        }
    }

    // ═══ FÍSICAS POR EJES SEPARADOS ═══
    // ── [N] MOVER EN X + COLISIONES X
    player.x += player.vx;
    const allPlats = platforms.concat(movPlatsV);
    for (const p of allPlats) {
        if (!rc(player.x, player.y, player.w, player.h, p.x, p.y, p.w, p.h)) continue;
        if (player.vx > 0) player.x = p.x - player.w;
        else if (player.vx < 0) player.x = p.x + p.w;
        player.vx = 0;
    }

    // ── [O] MOVER EN Y + COLISIONES Y
    const wasOnGround = player.onGround;
    player.y += player.vy;
    player.onGround = false;

    if (player.dropTimer === 0) {
        for (const p of allPlats) {
            if (!rc(player.x, player.y, player.w, player.h, p.x, p.y, p.w, p.h)) continue;
            if (player.vy > 0) {
                player.y = p.y - player.h;
                player.vy = 0;
                player.onGround = true;
                if (player.isPounding) {
                    triggerPoundShockwave();
                    player.isPounding = false;
                }
            } else if (player.vy < 0) {
                player.y = p.y + p.h;
                player.vy = 0;
                player.isPounding = false;
            }
        }
    }

    if (!wasOnGround && player.onGround) {
        player.coyoteTimer = 7;
    }

    // ── [P] PLATAFORMAS TRAMPA (Fase 3)
    for (const tp of trapPlats) {
        if (tp.triggered) {
            tp.timer++;
            tp.alpha = Math.max(0, 1 - tp.timer / 30);
            if (tp.timer > 60) tp.alpha = 0;
            continue;
        }
        if (player.onGround &&
            player.x + player.w > tp.x && player.x < tp.x + tp.w &&
            Math.abs((player.y + player.h) - tp.y) < 5) {
            tp.triggered = true;
        }
    }

    // ── [Q] ACTUALIZAR DISTANCIA Y FASES
    systemState.distance = Math.max(0, player.x / 10);
    const newPhase = Math.min(3, Math.floor(systemState.distance / settings.phaseDistance) + 1);
    if (newPhase > systemState.phase) {
        systemState.phase = newPhase;
        phaseTransitionTimer = 180;
        phaseTransitionText = 'FASE ' + newPhase + ' INITIATED';
        dangerSpeed += settings.dangerAccelPerPhase;
        audioEngine.setPhase(newPhase);
        audioEngine.sfxPurchase();
    }
    if (phaseTransitionTimer > 0) phaseTransitionTimer--;

    // ── [R] LÓGICA DE ZONA SEGURA (Congelar amenaza)
    const currentSafeZone = getSafeZoneAt(player.x);
    systemState.threatFrozen = currentSafeZone !== null;

    // ── [S] VERIFICAR VICTORIA
    if (systemState.distance >= settings.goalDistance && !systemState.portalSpawned) {
        systemState.portalSpawned = true;
        phaseTransitionTimer = 180;
        phaseTransitionText = '★ PORTAL DETECTADO ★';
    }

    if (systemState.portalSpawned) {
        const portalDist = Math.abs(player.x - systemState.portalX);
        if (portalDist < 50) {
            triggerVictory();
            return;
        }
    }

    // ── [T] ZONA DE PELIGRO (Mainframe 5x)
    if (!systemState.threatFrozen) {
        dangerX += dangerSpeed;
    }

    if (player.x + player.w < dangerX) {
        killPlayer('¡El mainframe te alcanzó!');
        return;
    }

    // ── [U] CÁMARA
    camera.update();

    // ── [V] GHOSTING
    player.history.push({ x: player.x, y: player.y });
    if (player.history.length > player.maxHistory) {
        player.history.shift();
    }

    if (player.inv > 0) player.inv--;
    player.frame = (player.frame + 0.2) % 4;

    // ── [W] PLATAFORMAS MÓVILES
    for (const mp of movPlatsV) {
        mp.phase += mp.speed;
        mp.y = mp.baseY + Math.sin(mp.phase) * mp.amplitude;
    }

    // ── [X] TIENDA: verificar interacción
    shop.checkInteraction();

    // ── [Y] ENEMIGOS (IA modular)
    updateEnemies();

    // ── [Z] PROYECTILES
    updateProjectiles();

    // ── [AA] MISILES DEL JUGADOR
    for (const m of missiles) {
        m.x += m.vx;
        m.y += m.vy;
        m.life--;
        const d = dist(m.x, m.y, m.targetX, m.targetY);
        if (d < 10 || m.life <= 0) {
            explodeMissile(m);
            m.life = 0;
        }
    }
    missiles = missiles.filter(function(m) { return m.life > 0; });

    // ── [AB] MONEDAS
    if (comboTimer > 0) comboTimer--;
    if (comboTimer === 0) comboCount = 0;

    for (const c of coins) {
        if (c.collected) continue;
        const d = dist(player.x + player.w / 2, player.y + player.h / 2, c.x, c.y);
        if (d < 20) {
            c.collected = true;
            comboCount++;
            comboTimer = 90;
            systemState.coins++;
            updateHUD();
            spawnPts(c.x, c.y, settings.colors.neonYellow, 10);
            audioEngine.sfxCoin();
        }
    }

    // ── [AC] CAÍDA AL VACÍO
    if (player.y > settings.H + 100) {
        killPlayer('¡Caíste al vacío digital!');
        return;
    }

    // ═══ GARBAGE COLLECTION ═══
    const behindCam = camera.x - 200;
    platforms = platforms.filter(function(p) { return p.x + p.w > behindCam; });
    movPlatsV = movPlatsV.filter(function(p) { return p.x + p.w > behindCam; });
    coins = coins.filter(function(c) { return c.x > behindCam; });
    enemies = enemies.filter(function(e) { return e.x > behindCam && e.alive; });
    windZones = windZones.filter(function(w) { return w.x + w.w > behindCam; });
    projectiles = projectiles.filter(function(p) { return p.life > 0; });
    trapPlats = trapPlats.filter(function(t) { return t.x + t.w > behindCam && t.alpha > 0; });

    checkAndGenerateSafeZones();

    let generationAttempts = 0;
    const maxAttempts = 10;
    while (camera.x + settings.W + 600 > nextChunkX && generationAttempts < maxAttempts) {
        generationAttempts++;
        checkAndGenerateSafeZones();
        const safeZone = getSafeZoneAt(nextChunkX);
        if (safeZone) {
            nextChunkX = safeZone.end;
            continue;
        }
        const generated = generateNormalChunk(nextChunkX);
        if (!generated) {
            nextChunkX += 400;
        }
    }
    if (generationAttempts >= maxAttempts) {
        nextChunkX = Math.max(nextChunkX, camera.x + settings.W + 800);
    }

    // Partículas
    parts = parts.filter(function(p) { return p.life > 0; });
    for (const p of parts) {
        p.x += p.vx; p.y += p.vy;
        p.vy += 0.1; p.life -= 0.04;
    }

    // Ondas expansivas
    shockwaves = shockwaves.filter(function(s) { return s.life > 0; });
    for (const s of shockwaves) {
        s.radius += (s.maxRadius - s.radius) * 0.2;
        s.life -= 0.06;
    }

    if (shopFeedback) {
        shopFeedback.timer--;
        if (shopFeedback.timer <= 0) shopFeedback = null;
    }

    updateSkillHud();
}

// ═══════════════════════════════════════════════════════
//  [MÓDULO 8] IA DE ENEMIGOS (9 tipos acumulativos)
// ═══════════════════════════════════════════════════════
function updateEnemies() {
    for (const e of enemies) {
        if (!e.alive) continue;

        if (e.type === 'patrol') {
            e.x += e.vx;
            if (e.x < e.platLeft || e.x > e.platRight) e.vx *= -1;
        }
        else if (e.type === 'chase') {
            const d = player.x - e.x;
            if (Math.abs(d) < 220) e.x += Math.sign(d) * 2.2;
            else {
                e.x += e.vx;
                if (e.x < e.platLeft || e.x > e.platRight) e.vx *= -1;
            }
        }
        else if (e.type === 'fly') {
            e.x += e.vx;
            if (e.x < e.platLeft || e.x > e.platRight) e.vx *= -1;
            e.phase += 0.05;
            e.y = e.baseY + Math.sin(e.phase) * 25;
        }
        else if (e.type === 'jumper') {
            e.x += e.vx;
            if (e.x < e.platLeft || e.x > e.platRight) e.vx *= -1;

            e.jumpTimer--;
            if (e.jumpTimer <= 0) {
                e.vy = -10;
                e.jumpTimer = 80 + Math.floor(Math.random() * 40);
            }
            e.vy += 0.5;
            e.y += e.vy;
            // ★ FIX: usar groundY (Y de la plataforma) en lugar de platLeft (X)
            if (e.y + e.h > e.groundY) {
                e.y = e.groundY - e.h;
                if (e.vy > 0) e.vy = 0;
            }
        }
        else if (e.type === 'shooter') {
            e.shootTimer--;
            if (e.shootTimer <= 0) {
                e.shootTimer = 70 + Math.floor(Math.random() * 50);
                const dx = player.x - e.x;
                const dy = player.y - e.y;
                const d = Math.sqrt(dx * dx + dy * dy) || 1;
                projectiles.push({
                    x: e.x + e.w / 2, y: e.y + e.h / 2,
                    vx: (dx / d) * 3.6, vy: (dy / d) * 3.6,
                    life: 180, homing: false, mine: false, deflected: false
                });
            }
        }
        else if (e.type === 'splitter') {
            e.x += e.vx;
            if (e.x < e.platLeft || e.x > e.platRight) e.vx *= -1;
        }
        else if (e.type === 'phantom') {
            const d = dist(e.x + e.w / 2, e.y + e.h / 2,
                          player.x + player.w / 2, player.y + player.h / 2);
            if (e.state === 'hidden') {
                e.y = e.baseY + Math.sin(frameCount * 0.03 + e.baseX) * 15;
                if (d < 200) {
                    e.state = 'ambushing';
                    e.ambushTimer = 60;
                }
            } else if (e.state === 'ambushing') {
                const dx = player.x - e.x;
                const dy = player.y - e.y;
                const nd = Math.sqrt(dx * dx + dy * dy) || 1;
                e.x += (dx / nd) * 4.2;
                e.y += (dy / nd) * 4.2;
                e.ambushTimer--;
                if (e.ambushTimer <= 0) {
                    e.state = 'hidden';
                    e.baseX = e.x;
                    e.baseY = e.y;
                }
            }
        }
        else if (e.type === 'diagonalShooter') {
            e.burstTimer--;
            if (e.burstTimer <= 0) {
                e.burstTimer = 100 + Math.floor(Math.random() * 40);
                for (let i = 0; i < 5; i++) {
                    const angle = (Math.PI / 4) + (i * Math.PI / 16);
                    const dir = player.x > e.x ? 1 : -1;
                    projectiles.push({
                        x: e.x + e.w / 2, y: e.y + e.h / 2,
                        vx: Math.cos(angle) * 3.6 * dir,
                        vy: Math.sin(angle) * 3.6,
                        life: 150, homing: false, mine: false, deflected: false
                    });
                }
            }
        }
        else if (e.type === 'smartMine') {
            e.phase += 0.03;
            e.y = e.baseY + Math.sin(e.phase) * 20;
            const dx = player.x - e.x;
            if (Math.abs(dx) < 400) {
                e.x += Math.sign(dx) * 1.0;
            }
        }
        else if (e.type === 'dasher') {
            const dtp = player.x - e.x;
            const ad = Math.abs(dtp);
            if (e.dashState === 'idle') {
                if (ad < 320 && Math.abs(player.y - e.y) < 90) {
                    e.dashState = 'charging';
                    e.dashTimer = 45;
                }
            } else if (e.dashState === 'charging') {
                e.dashTimer--;
                e.x = e.homeX + (Math.random() - 0.5) * 4;
                if (e.dashTimer <= 0) {
                    e.dashState = 'dashing';
                    e.dashVx = Math.sign(dtp) * 13;
                    e.dashTimer = 22;
                }
            } else if (e.dashState === 'dashing') {
                e.x += e.dashVx;
                e.dashTimer--;
                if (e.dashTimer <= 0) {
                    e.dashState = 'recovering';
                    e.dashTimer = 70;
                }
            } else if (e.dashState === 'recovering') {
                const diff = e.homeX - e.x;
                e.x += Math.sign(diff) * 0.8;
                e.dashTimer--;
                if (e.dashTimer <= 0) {
                    e.dashState = 'idle';
                    e.x = e.homeX;
                }
            }
        }

        // Colisión jugador-enemigo
        if (rc(player.x, player.y, player.w, player.h, e.x, e.y, e.w, e.h)) {
            if (player.vy > 0 && player.y + player.h < e.y + e.h / 2 + 6) {
                killEnemy(e);
                player.vy = settings.jumpForce * 0.7;
            } else if (player.dashTimer > 0) {
                killEnemy(e);
            } else {
                if (player.hasShield && player.isShielded) {
                    player.isShielded = false;
                    player.shieldCooldown = settings.shieldCooldownMax;
                    player.inv = 60;
                    audioEngine.sfxHit();
                    for (let i = 0; i < 30; i++) {
                        const a = (Math.PI * 2 / 30) * i;
                        const r = 30 + Math.random() * 20;
                        parts.push({
                            x: player.x + player.w / 2 + Math.cos(a) * r,
                            y: player.y + player.h / 2 + Math.sin(a) * r,
                            vx: Math.cos(a) * 2,
                            vy: Math.sin(a) * 2,
                            life: 1,
                            col: '#00ffff'
                        });
                    }
                    shopFeedback = { text: '🛡 ESCUDO ABSORBIÓ', color: '#00ffff', timer: 60 };
                } else {
                    player.knockbackTimer = settings.knockbackMaxFrames;
                    player.knockbackVx = Math.sign(player.x - e.x) * 4.5;
                    player.knockbackVy = -2;
                    spawnPts(player.x + 11, player.y + 14, settings.colors.neonRed, 15);
                    audioEngine.sfxHit();
                }
                return;
            }
        }
    }
}

function updateProjectiles() {
    for (const p of projectiles) {
        if (p.life <= 0) continue;

        if (p.mine) {
            if (p.minePhase === 'travel') {
                p.x += p.vx; p.y += p.vy;
                p.hoverTimer++;
                if (p.hoverTimer > 60) {
                    p.minePhase = 'hover';
                    p.vx = 0; p.vy = 0;
                    p.hoverTimer = 0;
                }
            } else if (p.minePhase === 'hover') {
                p.hoverTimer++;
                if (p.hoverTimer > 90) p.minePhase = 'chase';
            } else if (p.minePhase === 'chase') {
                const dx = (player.x + player.w / 2) - p.x;
                const dy = (player.y + player.h / 2) - p.y;
                const d = Math.sqrt(dx * dx + dy * dy) || 1;
                p.vx += (dx / d) * 0.1;
                p.vy += (dy / d) * 0.1;
                const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
                if (speed > 2) {
                    p.vx = (p.vx / speed) * 2;
                    p.vy = (p.vy / speed) * 2;
                }
                p.x += p.vx; p.y += p.vy;
                p.explodeTimer--;
                if (p.explodeTimer <= 0) {
                    p.life = 0;
                    killPlayer('¡Una mina explotó!');
                    return;
                }
            }
            if (rc(player.x, player.y, player.w, player.h, p.x - 6, p.y - 6, 12, 12)) {
                p.life = 0;
                killPlayer('¡Una mina te alcanzó!');
                return;
            }
        }
        else if (p.homing) {
            const dx = (player.x + player.w / 2) - p.x;
            const dy = (player.y + player.h / 2) - p.y;
            const d = Math.sqrt(dx * dx + dy * dy) || 1;
            p.vx += (dx / d) * p.turnRate;
            p.vy += (dy / d) * p.turnRate;
            const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
            if (speed > p.maxSpeed) {
                p.vx = (p.vx / speed) * p.maxSpeed;
                p.vy = (p.vy / speed) * p.maxSpeed;
            }
            p.x += p.vx; p.y += p.vy;
        }
        else {
            p.x += p.vx; p.y += p.vy;
        }

        p.life--;

        if (!p.deflected && !p.mine &&
            rc(player.x, player.y, player.w, player.h, p.x - 4, p.y - 4, 8, 8)) {
            if (player.hasShield && player.isShielded) {
                player.isShielded = false;
                player.shieldCooldown = settings.shieldCooldownMax;
                player.inv = 60;
                audioEngine.sfxHit();
                for (let i = 0; i < 20; i++) {
                    const a = (Math.PI * 2 / 20) * i;
                    parts.push({
                        x: p.x, y: p.y,
                        vx: Math.cos(a) * (3 + Math.random() * 3),
                        vy: Math.sin(a) * (3 + Math.random() * 3),
                        life: 1,
                        col: '#00ffff'
                    });
                }
                shopFeedback = { text: '🛡 ESCUDO ABSORBIÓ', color: '#00ffff', timer: 60 };
            } else {
                player.knockbackTimer = settings.knockbackMaxFrames;
                player.knockbackVx = Math.sign(player.x - p.x) * 4.5;
                player.knockbackVy = -2;
                killPlayer('¡Un proyectil te dio!');
            }
            p.life = 0;
            return;
        }
    }
}

// ═══════════════════════════════════════════════════════
//  [MÓDULO 9] SISTEMA DE DIBUJO (TEXTURIZACIÓN PROCEDURAL)
//  ★ Renderizado con primitivas de Canvas para Virus/Antivirus
//  ★ Efectos visuales avanzados (gradientes, partículas)
// ═══════════════════════════════════════════════════════

// ── DIBUJO DE FONDO (selector por fase) ──────────────
function drawBackground() {
    if (systemState.phase === 1) {
        drawBackgroundMatrix();
    } else if (systemState.phase === 2) {
        drawBackgroundSynthwave();
    } else {
        drawBackgroundAlarm();
    }
}

function drawBackgroundMatrix() {
    ctx.fillStyle = '#020205';
    ctx.fillRect(0, 0, settings.W, settings.H);

    // ★ Cascadas de caracteres verdes (Matrix digital rain)
    ctx.font = '12px monospace';
    const chars = '01アイウエオカキクケコサシスセソタチツテトナニヌネノ';
    for (let i = 0; i < 40; i++) {
        const x = (i * 23) % settings.W;
        const speed = 1 + (i % 3);
        const yOffset = (frameCount * speed + i * 50) % (settings.H + 200);
        for (let j = 0; j < 15; j++) {
            const y = yOffset - j * 15;
            if (y < 0 || y > settings.H) continue;
            const alpha = Math.max(0, 1 - j * 0.08);
            ctx.fillStyle = 'rgba(0, 255, 102, ' + (alpha * 0.6) + ')';
            const charIdx = (frameCount + i + j) % chars.length;
            ctx.fillText(chars[charIdx], x, y);
        }
    }
}

function drawBackgroundSynthwave() {
    const grad = ctx.createLinearGradient(0, 0, 0, settings.H);
    grad.addColorStop(0, '#1a0033');
    grad.addColorStop(0.5, '#4a0066');
    grad.addColorStop(1, '#ff6600');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, settings.W, settings.H);

    // ★ Rejilla digital en perspectiva
    ctx.strokeStyle = '#ff6600';
    ctx.lineWidth = 1;

    // Líneas verticales
    for (let i = 0; i < 20; i++) {
        const x = (i * 50) % settings.W;
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.moveTo(x, settings.H / 2);
        ctx.lineTo(x, settings.H);
        ctx.stroke();
    }

    // Líneas horizontales móviles
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 10; i++) {
        const y = settings.H / 2 + i * 30 + (frameCount * 2) % 30;
        if (y > settings.H) continue;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(settings.W, y);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

function drawBackgroundAlarm() {
    // ★ Ciclo parpadeante rojo sangre
    const pulse = Math.sin(frameCount * 0.05);
    const r = pulse > 0 ? '#1f0000' : '#4a0000';
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, settings.W, settings.H);

    // ★ Ráfagas de ruido digital (glitch)
    if (Math.random() < 0.3) {
        for (let i = 0; i < 50; i++) {
            const x = Math.random() * settings.W;
            const y = Math.random() * settings.H;
            const w = Math.random() * 100 + 20;
            const noiseColor = Math.random() < 0.5
                ? 'rgba(255, 255, 255, 0.1)'
                : 'rgba(255, 0, 127, 0.1)';
            ctx.fillStyle = noiseColor;
            ctx.fillRect(x, y, w, 2);
        }
    }

    // Líneas de escaneo
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.3)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
        const y = (frameCount * 3 + i * 100) % settings.H;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(settings.W, y);
        ctx.stroke();
    }
}

function drawPlatform(p) {
    if (p.isSafeZone) {
        ctx.fillStyle = '#1a2e1a';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = settings.colors.neonGreen;
        ctx.fillRect(p.x, p.y, p.w, 3);
        return;
    }
    ctx.fillStyle = settings.colors.platform;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = settings.colors.neonCyan;
    ctx.fillRect(p.x, p.y, p.w, 3);
    ctx.fillStyle = 'rgba(0, 255, 255, 0.15)';
    ctx.fillRect(p.x + 2, p.y + 4, p.w - 4, 2);
}

function drawMovPlatV(mp) {
    ctx.fillStyle = '#141426';
    ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
    ctx.fillStyle = settings.colors.neonGreen;
    ctx.fillRect(mp.x, mp.y, mp.w, 3);
}

function drawTrapPlat(tp) {
    if (tp.alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = tp.alpha;
    ctx.fillStyle = tp.triggered ? '#ff003c' : '#8b0000';
    ctx.fillRect(tp.x, tp.y, tp.w, tp.h);
    ctx.fillStyle = '#ff003c';
    ctx.fillRect(tp.x, tp.y, tp.w, 3);
    ctx.restore();
}

function drawEnemy(e) {
    if (!e.alive) return;

    let alpha = 1;
    if (e.type === 'phantom') {
        const d = dist(e.x + e.w / 2, e.y + e.h / 2,
                      player.x + player.w / 2, player.y + player.h / 2);
        alpha = Math.max(0.05, Math.min(1, 1 - (d - 200) / 200));
    }

    ctx.save();
    ctx.globalAlpha = alpha;

    if (e.type === 'patrol') {
        // ★ Virus Espinoso: Forma aguda con pinchos
        ctx.fillStyle = settings.colors.virusRed;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y + e.h);
        ctx.lineTo(e.x + e.w / 2, e.y);
        ctx.lineTo(e.x + e.w, e.y + e.h);
        ctx.closePath();
        ctx.fill();

        // ★ Pinchos orbitales (simulan auto-replicación)
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI * 2 / 6) * i + frameCount * 0.1;
            const px = e.x + e.w / 2 + Math.cos(angle) * 20;
            const py = e.y + e.h / 2 + Math.sin(angle) * 20;
            ctx.strokeStyle = settings.colors.virusRed;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(angle) * 5, py + Math.sin(angle) * 5);
            ctx.stroke();
        }

        ctx.fillStyle = '#000';
        const eyeOff = e.vx > 0 ? 12 : 4;
        ctx.fillRect(e.x + eyeOff, e.y + 6, 3, 3);
        ctx.fillRect(e.x + eyeOff + 5, e.y + 6, 3, 3);
    }
    else if (e.type === 'chase') {
        // ★ Malware Rastreador: Forma orgánica fracturada
        ctx.fillStyle = settings.colors.virusPurple;
        ctx.beginPath();
        ctx.arc(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, 0, Math.PI * 2);
        ctx.fill();

        // ★ Rastro de pixels corruptos
        if (Math.random() < 0.1) {
            ctx.fillStyle = 'rgba(170, 0, 255, 0.4)';
            ctx.fillRect(e.x + Math.random() * e.w, e.y + e.h + 5, 2, 2);
        }

        ctx.fillStyle = '#000';
        ctx.fillRect(e.x + 5, e.y + 8, 4, 4);
        ctx.fillRect(e.x + e.w - 9, e.y + 8, 4, 4);
    }
    else if (e.type === 'fly') {
        // ★ Trojan Volador: Contenedor blindado con núcleo parpadeante
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(e.x, e.y, e.w, e.h);
        const wingFlap = Math.sin(frameCount * 0.4) * 3;
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(e.x - 6, e.y + 4 + wingFlap, 6, 8);
        ctx.fillRect(e.x + e.w, e.y + 4 - wingFlap, 6, 8);

        const pulse = 0.5 + Math.sin(frameCount * 0.2) * 0.5;
        ctx.fillStyle = 'rgba(255, 255, 0, ' + pulse + ')';
        ctx.beginPath();
        ctx.arc(e.x + e.w / 2, e.y + e.h / 2, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    else if (e.type === 'jumper') {
        ctx.fillStyle = settings.colors.virusGreen;
        ctx.fillRect(e.x, e.y, e.w, e.h);
        ctx.fillStyle = '#000';
        ctx.fillRect(e.x + 6, e.y + 6, 3, 3);
        ctx.fillRect(e.x + e.w - 9, e.y + 6, 3, 3);
    }
    else if (e.type === 'shooter') {
        ctx.fillStyle = settings.colors.neonGreen;
        ctx.fillRect(e.x, e.y, e.w, e.h);
        ctx.fillStyle = '#003300';
        ctx.fillRect(e.x + 8, e.y - 6, 8, 6);
    }
    else if (e.type === 'splitter') {
        ctx.fillStyle = settings.colors.neonOrange;
        ctx.fillRect(e.x, e.y, e.w, e.h);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x + e.w / 2, e.y);
        ctx.lineTo(e.x + e.w / 2, e.y + e.h);
        ctx.stroke();
    }
    else if (e.type === 'phantom') {
        ctx.fillStyle = settings.colors.virusPurple;
        ctx.beginPath();
        ctx.arc(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(e.x + 6, e.y + 8, 4, 4);
        ctx.fillRect(e.x + e.w - 10, e.y + 8, 4, 4);
    }
    else if (e.type === 'diagonalShooter') {
        ctx.fillStyle = '#ff4500';
        ctx.fillRect(e.x, e.y, e.w, e.h);
        ctx.fillStyle = '#ff8c00';
        ctx.fillRect(e.x + 4, e.y + 4, e.w - 8, 4);
        ctx.fillRect(e.x + 4, e.y + e.h - 8, e.w - 8, 4);
    }
    else if (e.type === 'smartMine') {
        ctx.fillStyle = settings.colors.virusDark;
        ctx.beginPath();
        ctx.arc(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = settings.colors.virusRed;
        ctx.beginPath();
        ctx.arc(e.x + e.w / 2, e.y + e.h / 2, e.w / 4, 0, Math.PI * 2);
        ctx.fill();
    }
    else if (e.type === 'dasher') {
        const isCharging = e.dashState === 'charging';
        const isDashing = e.dashState === 'dashing';
        let col = settings.colors.virusRed;
        if (isCharging) col = '#fef08a';
        if (isDashing) col = '#ffffff';
        ctx.fillStyle = col;
        ctx.fillRect(e.x, e.y, e.w, e.h);
        if (isDashing) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.fillRect(e.x - e.dashVx * 2, e.y, Math.abs(e.dashVx * 2), e.h);
        }
    }

    ctx.restore();
}

// ── DIBUJO DE TIENDA (ESTÉTICA CYBERPUNK) ───────────
function drawShop() {
    for (const npc of shop.npcs) {
        if (!npc.active) continue;
        if (npc.zoneEndX < camera.x || npc.zoneStartX > camera.x + settings.W) continue;

        // ★ Mesa con patrón de circuito
        ctx.fillStyle = settings.colors.shopTable;
        ctx.fillRect(npc.tableX, npc.tableY, 650, 20);
        ctx.fillStyle = '#654321';
        ctx.fillRect(npc.tableX, npc.tableY, 650, 4);

        // ★ Líneas de circuito internas
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.5;
        for (let i = 0; i < 30; i++) {
            const x = (i * 22) % 650;
            ctx.beginPath();
            ctx.moveTo(npc.tableX + x, npc.tableY + 5);
            ctx.lineTo(npc.tableX + x + 10, npc.tableY + 5);
            ctx.lineTo(npc.tableX + x + 10, npc.tableY + 15);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // ★ NPC con animación idle de respiración y glitch
        const breathOffset = Math.sin(frameCount * 0.1) * 3;
        const glitchOffset = Math.random() < 0.05 ? (Math.random() - 0.5) * 4 : 0;

        ctx.fillStyle = settings.colors.shopNpc;
        ctx.fillRect(npc.x + glitchOffset, npc.y + breathOffset, npc.w, npc.h);
        ctx.fillStyle = 'rgba(57, 255, 20, 0.2)';
        ctx.fillRect(npc.x + glitchOffset, npc.y + breathOffset, npc.w, npc.h);

        ctx.fillStyle = '#f0e68c';
        ctx.fillRect(npc.x + 4 + glitchOffset, npc.y - 14 + breathOffset, npc.w - 8, 14);
        ctx.fillStyle = '#000';
        ctx.fillRect(npc.x + 8 + glitchOffset, npc.y - 10 + breathOffset, 3, 3);
        ctx.fillRect(npc.x + 14 + glitchOffset, npc.y - 10 + breathOffset, 3, 3);
        ctx.fillRect(npc.x + 8 + glitchOffset, npc.y - 5 + breathOffset, 8, 2);

        const isExhausted = shop.isShopExhausted(npc.zonePosition);
        if (isExhausted) {
            ctx.fillStyle = '#ff003c';
            ctx.font = 'bold 14px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('SISTEMA AGOTADO', npc.x + npc.w / 2, npc.y - 40);
        } else {
            const t = Date.now() / 500;
            for (let i = 0; i < shop.products.length; i++) {
                const product = shop.products[i];
                const prodX = npc.tableX + 50 + i * settings.shopItemSpacing;
                const prodY = npc.tableY - 25 + Math.sin(t + i) * 3;
                const price = shop.getFrozenPrice(npc.zonePosition, i);

                // ★ Burbuja translúcida parpadeante
                ctx.save();
                ctx.globalAlpha = 0.3 + Math.sin(frameCount * 0.15 + i) * 0.2;
                ctx.fillStyle = product.color;
                ctx.beginPath();
                ctx.arc(prodX, prodY, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                // ★ Ícono del producto
                ctx.fillStyle = product.color;
                if (product.icon === 'shield') {
                    ctx.beginPath();
                    ctx.arc(prodX, prodY, 8, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#000';
                    ctx.fillRect(prodX - 3, prodY - 3, 6, 6);
                } else if (product.icon === 'rocket') {
                    ctx.beginPath();
                    ctx.moveTo(prodX, prodY - 8);
                    ctx.lineTo(prodX + 6, prodY + 6);
                    ctx.lineTo(prodX - 6, prodY + 6);
                    ctx.closePath();
                    ctx.fill();
                } else if (product.icon === 'bolt') {
                    ctx.beginPath();
                    ctx.moveTo(prodX - 2, prodY - 8);
                    ctx.lineTo(prodX + 4, prodY);
                    ctx.lineTo(prodX, prodY);
                    ctx.lineTo(prodX + 2, prodY + 8);
                    ctx.lineTo(prodX - 4, prodY);
                    ctx.lineTo(prodX, prodY);
                    ctx.closePath();
                    ctx.fill();
                } else if (product.icon === 'triple') {
                    ctx.fillStyle = '#a855f7';
                    for (let j = 0; j < 3; j++) {
                        ctx.beginPath();
                        ctx.moveTo(prodX - 4, prodY + 4 - j * 4);
                        ctx.lineTo(prodX, prodY - 4 - j * 4);
                        ctx.lineTo(prodX + 4, prodY + 4 - j * 4);
                        ctx.closePath();
                        ctx.fill();
                    }
                }

                // ★ Recuadro de descripción translúcido
                ctx.save();
                ctx.globalAlpha = 0.7;
                ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
                ctx.fillRect(prodX - 60, prodY + 20, 120, 45);
                ctx.restore();

                ctx.fillStyle = product.color;
                ctx.font = 'bold 9px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(product.name, prodX, prodY + 32);

                ctx.fillStyle = '#c8c8e8';
                ctx.font = '7px monospace';
                ctx.fillText(product.desc, prodX, prodY + 42);

                ctx.fillStyle = '#fac775';
                ctx.font = 'bold 9px monospace';
                ctx.fillText(price + '💰', prodX, prodY + 55);
            }

            ctx.fillStyle = settings.colors.neonGreen;
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('COMERCIANTE', npc.x + npc.w / 2, npc.y - 22);

            if (systemState.coins === 0) {
                ctx.fillStyle = '#ff003c';
                ctx.font = 'bold 10px monospace';
                ctx.fillText('SIN DATOS', npc.x + npc.w / 2, npc.y - 35);
            } else {
                ctx.fillStyle = '#39ff14';
                ctx.font = 'bold 10px monospace';
                ctx.fillText('↑/E = COMPRAR', npc.x + npc.w / 2, npc.y - 35);
            }
        }
    }

    if (shopFeedback) {
        ctx.save();
        ctx.globalAlpha = shopFeedback.timer / 90;
        ctx.fillStyle = shopFeedback.color;
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(shopFeedback.text, settings.W / 2, settings.H / 2 - 50);
        ctx.restore();
    }
}

// ── DIBUJO DEL JUGADOR (ANTIVIRUS CORE) ─────────────
function drawPlayer() {
    if (player.inv > 0 && Math.floor(player.inv / 4) % 2 === 0) return;

    // ★ GHOSTING: dibujar historial de posiciones con opacidad decreciente
    for (let i = 0; i < player.history.length; i++) {
        const h = player.history[i];
        const alpha = (i + 1) / (player.history.length + 1) * 0.4;
        ctx.fillStyle = 'rgba(255, 0, 127, ' + alpha + ')';
        ctx.fillRect(h.x, h.y, player.w, player.h);

        // ★ Partículas binarias en la estela (código limpio)
        if (Math.random() < 0.1) {
            ctx.fillStyle = 'rgba(0, 255, 255, ' + (alpha * 0.8) + ')';
            ctx.font = '8px monospace';
            const ch = Math.random() < 0.5 ? '0' : '1';
            ctx.fillText(ch, h.x + Math.random() * player.w, h.y + Math.random() * player.h);
        }
    }

    ctx.save();
    ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
    ctx.scale(player.facing, 1);

    // ★ Estela del dash
    if (player.dashTimer > 0) {
        ctx.fillStyle = 'rgba(255, 0, 127, 0.5)';
        ctx.fillRect(-30, -14, 20, 28);
        ctx.fillStyle = 'rgba(255, 0, 127, 0.25)';
        ctx.fillRect(-50, -14, 20, 28);
    }

    // ★ Renderizado procedural del Núcleo Antivirus
    // ★ Forma hexagonal con escudo y anillos orbitales
    const hexSize = 12;
    const hexPoints = [];
    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i;
        hexPoints.push({ x: Math.cos(angle) * hexSize, y: Math.sin(angle) * hexSize });
    }

    // ★ Gradiente radial para el núcleo
    const hexGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, hexSize);
    hexGrad.addColorStop(0, settings.colors.playerCyan);
    hexGrad.addColorStop(0.5, settings.colors.player);
    hexGrad.addColorStop(1, '#aa0055');

    ctx.fillStyle = hexGrad;
    ctx.beginPath();
    ctx.moveTo(hexPoints[0].x, hexPoints[0].y);
    for (let i = 1; i < 6; i++) {
        ctx.lineTo(hexPoints[i].x, hexPoints[i].y);
    }
    ctx.closePath();
    ctx.fill();

    // ★ Borde brillante del núcleo
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // ★ Ojos del núcleo
    ctx.fillStyle = '#00ffff';
    ctx.fillRect(2, -8, 3, 3);
    ctx.fillRect(7, -8, 3, 3);

    // ★ Anillo orbital de "debugger" (partículas que giran)
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.6)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
        const angle = (frameCount * 0.05) + (i * Math.PI / 4);
        const orbitX = Math.cos(angle) * 20;
        const orbitY = Math.sin(angle) * 20;
        ctx.beginPath();
        ctx.arc(orbitX, orbitY, 2, 0, Math.PI * 2);
        ctx.stroke();
    }

    // ★ Escudo recargable visual
    if (player.hasShield && player.isShielded) {
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 25, 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < 12; i++) {
            const a = (Math.PI * 2 / 12) * i + frameCount * 0.1;
            const rx = Math.cos(a) * 28;
            const ry = Math.sin(a) * 28;
            ctx.fillStyle = 'rgba(0, 255, 255, 0.4)';
            ctx.beginPath();
            ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // ★ Barra de recarga del escudo
    if (player.hasShield && player.shieldCooldown > 0) {
        const pct = 1 - (player.shieldCooldown / settings.shieldCooldownMax);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(-15, -20, 30, 4);
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(-15, -20, 30 * pct, 4);
    }

    ctx.restore();

    if (player.repulsorTimer > 0) {
        const r = settings.repulsorRadius * (player.repulsorTimer / settings.repulsorDuration);
        ctx.save();
        const grad = ctx.createRadialGradient(
            player.x + player.w / 2, player.y + player.h / 2, 0,
            player.x + player.w / 2, player.y + player.h / 2, r
        );
        grad.addColorStop(0, 'rgba(0, 255, 255, 0.6)');
        grad.addColorStop(0.5, 'rgba(255, 0, 127, 0.3)');
        grad.addColorStop(1, 'rgba(0, 255, 255, 0)');

        ctx.globalAlpha = 0.4;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(player.x + player.w / 2, player.y + player.h / 2, r, 0, Math.PI * 2);
        ctx.fill();

        // ★ Partículas binarias orbitando
        ctx.fillStyle = '#00ffff';
        ctx.font = 'bold 10px monospace';
        for (let i = 0; i < 16; i++) {
            const angle = (frameCount * 0.05) + (i * Math.PI / 8);
            const px = player.x + player.w / 2 + Math.cos(angle) * r * 0.8;
            const py = player.y + player.h / 2 + Math.sin(angle) * r * 0.8;
            const ch = Math.random() < 0.5 ? '0' : '1';
            ctx.fillText(ch, px, py);
        }
        ctx.restore();
    }
}

function drawPortal() {
    if (!systemState.portalSpawned) return;
    const t = Date.now() / 200;
    const pulse = 1 + Math.sin(t) * 0.1;

    ctx.save();
    ctx.translate(systemState.portalX, 300);
    ctx.scale(pulse, pulse);

    for (let i = 4; i >= 0; i--) {
        const alpha = 0.2 + i * 0.15;
        ctx.fillStyle = 'rgba(57, 255, 20, ' + alpha + ')';
        ctx.beginPath();
        ctx.arc(0, 0, 40 - i * 8, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', 0, 5);

    ctx.restore();
}

function drawDangerZone() {
    const grad = ctx.createLinearGradient(dangerX - 120, 0, dangerX, 0);
    grad.addColorStop(0, 'rgba(255, 0, 60, 0.0)');
    grad.addColorStop(1, 'rgba(255, 0, 60, 0.6)');
    ctx.fillStyle = grad;
    ctx.fillRect(dangerX - 120, 0, 120, settings.H);
    ctx.fillStyle = settings.colors.neonRed;
    ctx.fillRect(dangerX - 2, 0, 4, settings.H);
}

function drawStartScreen() {
    const t = Date.now() / 1000;

    ctx.fillStyle = settings.colors.neonCyan;
    ctx.font = 'bold 44px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ESCAPE DEL MAINFRAME', settings.W / 2, settings.H / 2 - 140);

    ctx.fillStyle = '#c8c8e8';
    ctx.font = '14px monospace';
    ctx.fillText('Sistema vFINAL — ISSI Project', settings.W / 2, settings.H / 2 - 105);

    ctx.fillStyle = settings.colors.neonMagenta;
    ctx.font = 'bold 18px monospace';
    ctx.fillText('META: 3,000 METROS · 3 FASES', settings.W / 2, settings.H / 2 - 60);

    ctx.fillStyle = settings.colors.neonGreen;
    ctx.font = 'bold 13px monospace';
    ctx.fillText('★ TIENDA CON 4 MEJORAS ★', settings.W / 2, settings.H / 2 - 30);

    ctx.fillStyle = '#c8c8e8';
    ctx.font = '12px monospace';
    ctx.fillText('← → = Mover  |  ↑ / Espacio = Saltar (x2/x3)  |  Shift = Dash', settings.W / 2, settings.H / 2 + 10);
    ctx.fillText('S (aire) = Ground Pound  |  E = Repulsor  |  Click = Misil', settings.W / 2, settings.H / 2 + 30);
    ctx.fillText('S (suelo) = Bajar plataforma  |  ↑/E en tienda = Comprar', settings.W / 2, settings.H / 2 + 50);

    ctx.fillStyle = settings.colors.neonYellow;
    ctx.font = '11px monospace';
    ctx.fillText('FASE 1: 3 enemigos · FASE 2: 6 enemigos · FASE 3: 9 enemigos', settings.W / 2, settings.H / 2 + 80);

    const alpha = 0.5 + Math.sin(t * 3) * 0.5;
    ctx.fillStyle = 'rgba(57, 255, 20, ' + alpha + ')';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('▶ CLICK EN INICIAR ◀', settings.W / 2, settings.H / 2 + 140);
}

// ═══════════════════════════════════════════════════════
//  DIBUJO DE LA CINEMÁTICA DE VICTORIA (4 FASES)
// ═══════════════════════════════════════════════════════
function drawCinematic() {
    // ── FASE 0: ASCENSO CONTROLADO ──
    if (systemState.cinematicPhase === 0) {
        drawBackground();
        ctx.save();
        ctx.translate(-camera.x, 0);
        for (const p of platforms) drawPlatform(p);
        for (const mp of movPlatsV) drawMovPlatV(mp);
        for (const tp of trapPlats) drawTrapPlat(tp);
        for (const c of coins) {
            if (c.collected) continue;
            ctx.fillStyle = settings.colors.neonYellow;
            ctx.beginPath();
            ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
            ctx.fill();
        }
        for (const e of enemies) drawEnemy(e);
        // Ondas expansivas cinemáticas
        for (const s of shockwaves) {
            ctx.save();
            ctx.globalAlpha = s.life;
            ctx.strokeStyle = s.col;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        // Partículas
        for (const p of parts) {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.col;
            ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
        ctx.globalAlpha = 1;
        drawPlayer();
        ctx.restore();

        // Mensaje superior
        ctx.fillStyle = '#00ffff';
        ctx.font = 'bold 32px monospace';
        ctx.textAlign = 'center';
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 12;
        ctx.fillText('★ ASCENSO INICIADO ★', settings.W / 2, 60);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#c8c8e8';
        ctx.font = '14px monospace';
        ctx.fillText('PURGA DEL MAINFRAME EN PROGRESO...', settings.W / 2, 90);
    }
    // ── FASE 1: COLAPSO DEL MAINFRAME ──
    else if (systemState.cinematicPhase === 1) {
        drawBackground();
        ctx.save();
        ctx.translate(-camera.x, 0);

        // Partículas glitch corruptas cayendo
        for (const gp of cinematicGlitchParticles) {
            ctx.save();
            ctx.globalAlpha = gp.life;
            ctx.translate(gp.x, gp.y);
            ctx.rotate(gp.rot);
            ctx.fillStyle = gp.col;
            ctx.fillRect(-gp.size / 2, -gp.size / 2, gp.size, gp.size);
            // Pixel glitch adicional
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.fillRect(-gp.size / 2, -gp.size / 2, gp.size / 3, gp.size / 3);
            ctx.restore();
        }

        // Barra roja devoradora (parpadea violentamente)
        const blink = Math.floor(systemState.cinematicTimer / 4) % 2 === 0;
        const grad = ctx.createLinearGradient(dangerX - 200, 0, dangerX, 0);
        grad.addColorStop(0, 'rgba(255, 0, 60, 0.0)');
        grad.addColorStop(0.5, 'rgba(255, 0, 60, 0.4)');
        grad.addColorStop(1, blink ? 'rgba(255, 0, 60, 0.95)' : 'rgba(255, 255, 0, 0.85)');
        ctx.fillStyle = grad;
        ctx.fillRect(dangerX - 200, 0, 200, settings.H);
        ctx.fillStyle = blink ? '#ff003c' : '#ffff00';
        ctx.fillRect(dangerX - 4, 0, 8, settings.H);

        ctx.restore();

        // Mensaje
        ctx.fillStyle = '#ff003c';
        ctx.font = 'bold 36px monospace';
        ctx.textAlign = 'center';
        ctx.shadowColor = '#ff003c';
        ctx.shadowBlur = 14;
        ctx.fillText('★ COLAPSO DEL MAINFRAME ★', settings.W / 2, 60);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ff6b00';
        ctx.font = '14px monospace';
        ctx.fillText('CÓDIGO MALICIOSO DESINTEGRÁNDOSE...', settings.W / 2, 90);
    }
    // ── FASE 2: TERMINAL MATRIX (teletipo verde) ──
    else if (systemState.cinematicPhase === 2) {
        // Fondo negro absoluto
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, settings.W, settings.H);

        // Líneas de escaneo sutiles
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.05)';
        ctx.lineWidth = 1;
        for (let y = 0; y < settings.H; y += 4) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(settings.W, y);
            ctx.stroke();
        }

        // Texto terminal con efecto neón verde
        ctx.fillStyle = '#00ff00';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = 8;

        const lines = cinematicTypedText.split('\n');
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText('> ' + lines[i], 80, 80 + i * 28);
        }

        // Cursor parpadeante
        if (Math.floor(systemState.cinematicTimer / 15) % 2 === 0 &&
            cinematicCurrentLine < VICTORY_LINES.length) {
            const lastLine = lines[lines.length - 1] || '';
            const w = ctx.measureText('> ' + lastLine).width;
            ctx.fillRect(80 + w + 2, 80 + (lines.length - 1) * 28 + 2, 10, 16);
        }
        ctx.shadowBlur = 0;

        // Marco terminal
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.4)';
        ctx.lineWidth = 2;
        ctx.strokeRect(40, 40, settings.W - 80, settings.H - 80);
        ctx.fillStyle = '#00ff00';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'left';
        ctx.fillText('FIREWALL_TERMINAL v3.0 — ISSI_SECURE_SHELL', 50, 22);
    }
    // ── FASE 3: CRÉDITOS Y REINICIO ──
    else if (systemState.cinematicPhase === 3) {
        // Fondo negro absoluto
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, settings.W, settings.H);

        // Estrellas de fondo
        ctx.fillStyle = 'rgba(0, 255, 255, 0.3)';
        for (let i = 0; i < 50; i++) {
            const sx = (i * 137) % settings.W;
            const sy = (i * 73 + frameCount * 0.3) % settings.H;
            ctx.fillRect(sx, sy, 1, 1);
        }

        // Scroll de créditos ascendente
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const startY = settings.H - cinematicCreditsOffset;
        for (let i = 0; i < CREDITS_LINES.length; i++) {
            const y = startY + i * 26;
            if (y > -30 && y < settings.H + 30) {
                const line = CREDITS_LINES[i];
                if (line.indexOf('***') === 0) {
                    ctx.fillStyle = '#ff007f';
                    ctx.font = 'bold 18px monospace';
                    ctx.shadowColor = '#ff007f';
                    ctx.shadowBlur = 8;
                } else if (line.indexOf('---') === 0) {
                    ctx.fillStyle = '#00ffff';
                    ctx.font = 'bold 13px monospace';
                    ctx.shadowColor = '#00ffff';
                    ctx.shadowBlur = 6;
                } else if (line === '') {
                    continue;
                } else {
                    ctx.fillStyle = '#c8c8e8';
                    ctx.font = '13px monospace';
                    ctx.shadowBlur = 0;
                }
                ctx.fillText(line, settings.W / 2, y);
            }
        }
        ctx.shadowBlur = 0;

        // Botón "REINICIAR NÚCLEO" (clickeable)
        const btnX = settings.W / 2;
        const btnY = settings.H - 50;
        const btnW = 260, btnH = 44;
        const hover = lastMouseX >= btnX - btnW / 2 && lastMouseX <= btnX + btnW / 2 &&
                      lastMouseY >= btnY - btnH / 2 && lastMouseY <= btnY + btnH / 2;

        ctx.save();
        if (hover) {
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 15;
        }
        ctx.fillStyle = hover ? 'rgba(0, 255, 255, 0.25)' : 'rgba(255, 0, 127, 0.15)';
        ctx.fillRect(btnX - btnW / 2, btnY - btnH / 2, btnW, btnH);
        ctx.strokeStyle = hover ? '#00ffff' : '#ff007f';
        ctx.lineWidth = 2;
        ctx.strokeRect(btnX - btnW / 2, btnY - btnH / 2, btnW, btnH);
        ctx.restore();

        ctx.fillStyle = hover ? '#00ffff' : '#ff007f';
        ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('▶ REINICIAR NÚCLEO ◀', btnX, btnY);
    }
}

// ═══════════════════════════════════════════════════════
//  DRAW PRINCIPAL (dispatcher por estado FSM)
// ═══════════════════════════════════════════════════════
function draw() {
    // ★ En VICTORY delegamos al renderer cinemático
    if (systemState.current === 'VICTORY') {
        drawCinematic();
        return;
    }

    drawBackground();

    if (systemState.current === 'START') {
        drawStartScreen();
        return;
    }

    ctx.save();
    ctx.translate(-camera.x, 0);

    for (const p of platforms) drawPlatform(p);
    for (const mp of movPlatsV) drawMovPlatV(mp);
    for (const tp of trapPlats) drawTrapPlat(tp);

    const t = Date.now() / 600;
    for (const c of coins) {
        if (c.collected) continue;
        const bob = Math.sin(t + c.x * 0.05) * 3;
        ctx.fillStyle = settings.colors.neonYellow;
        ctx.beginPath();
        ctx.arc(c.x, c.y + bob, 8, 0, Math.PI * 2);
        ctx.fill();
    }

    for (const e of enemies) drawEnemy(e);

    for (const p of projectiles) {
        if (p.deflected) ctx.fillStyle = settings.colors.neonCyan;
        else if (p.mine) ctx.fillStyle = settings.colors.neonRed;
        else ctx.fillStyle = settings.colors.neonGreen;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    for (const m of missiles) {
        ctx.fillStyle = settings.colors.neonOrange;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 5, 0, Math.PI * 2);
        ctx.fill();
    }

    for (const s of shockwaves) {
        ctx.save();
        ctx.globalAlpha = s.life;
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    for (const p of parts) {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.col;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    drawPlayer();
    drawShop();
    drawPortal();
    drawDangerZone();

    ctx.restore();

    // HUD superpuesto
    const barW = 300, barH = 8;
    const barX = settings.W / 2 - barW / 2;
    const barY = 20;
    const progress = Math.min(1, systemState.distance / settings.goalDistance);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
    ctx.fillStyle = settings.colors.neonMagenta;
    ctx.fillRect(barX, barY, barW * progress, barH);

    for (let i = 1; i <= 3; i++) {
        const mx = barX + (barW * i / 3);
        ctx.fillStyle = '#fff';
        ctx.fillRect(mx - 1, barY - 4, 2, barH + 8);
    }

    if (systemState.threatFrozen) {
        ctx.fillStyle = settings.colors.neonGreen;
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('★ ZONA SEGURA ★', settings.W / 2, 50);
    }

    if (phaseTransitionTimer > 0) {
        const alpha = Math.min(1, phaseTransitionTimer / 30);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = settings.colors.neonCyan;
        ctx.font = 'bold 32px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(phaseTransitionText, settings.W / 2, settings.H / 2);
        ctx.restore();
    }

    if (comboCount > 1) {
        ctx.fillStyle = settings.colors.neonYellow;
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('COMBO x' + comboCount, settings.W / 2, 80);
    }

    if (!player.onGround) {
        ctx.fillStyle = 'rgba(0, 255, 255, 0.8)';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Saltos: ' + player.jumpsLeft + '/' + player.maxJumps, settings.W / 2, settings.H - 40);
    }
}

// ═══════════════════════════════════════════════════════
//  GAME LOOP
//  ★ Dispatcher por estado FSM:
//    PLAYING → update + draw
//    VICTORY → updateCinematic + drawCinematic
//    START/GAMEOVER → solo draw (overlay HTML maneja input)
// ═══════════════════════════════════════════════════════
function loop() {
    if (systemState.current === 'VICTORY') {
        updateCinematic();
        drawCinematic();
    } else if (systemState.current === 'PLAYING') {
        update();
        draw();
    } else {
        // START o GAMEOVER: dibujar el frame pero no actualizar
        draw();
    }
    requestAnimationFrame(loop);
}

// ═══════════════════════════════════════════════════════
//  CANVAS RESPONSIVO
// ═══════════════════════════════════════════════════════
function resizeCanvas() {
    const container = document.getElementById('gameWrap');
    if (!container || !canvas) return;
    const windowW = window.innerWidth;
    const windowH = window.innerHeight;
    const aspectRatio = settings.W / settings.H;
    let newW = windowW;
    let newH = windowW / aspectRatio;
    if (newH > windowH) {
        newH = windowH;
        newW = windowH * aspectRatio;
    }
    container.style.width = newW + 'px';
    container.style.height = 'auto';
    canvas.style.width = newW + 'px';
    canvas.style.height = newH + 'px';
}

// ═══════════════════════════════════════════════════════
//  [MÓDULO 14] ARRANQUE SEGURO DEL SISTEMA
//  ★ FIX CRÍTICO: TODO el registro de event listeners y el
//    arranque del loop se envuelve en window.addEventListener
//    ('load', ...) para garantizar que el DOM esté completamente
//    parseado. Esto elimina el TypeError "Cannot read properties
//    of null (reading 'addEventListener')" que era la causa raíz
//    de la pantalla negra al iniciar.
//  ★ FIX CRÍTICO: El handler del botón #msgBtn se registra
//    aquí (faltaba en la versión original), activando el
//    audio contextualmente al primer clic.
// ═══════════════════════════════════════════════════════
window.addEventListener('load', function() {
    console.log('[BOOT] window.load disparado — iniciando sistema...');

    // ★ 1. Inicializar DOM y contexto CANVAS
    if (!initDOM()) {
        console.error('[ERROR FATAL] No se pudo inicializar el canvas. Abortando arranque.');
        return;
    }

    // ★ 2. Inicializar estado del juego (genera mapa inicial)
    initGame();

    // ★ 3. Arrancar FSM en estado START
    systemState.transition('START');

    // ★ 4. Mostrar overlay de inicio con instrucciones
    const startHtml = '<b class="key-cyan">Proyecto final ISSI</b><br>' +
        'Cinemática de Victoria Automatizada · Audio Procedural Web API<br>' +
        ' · 9 Enemigos Progresivos<br><br>' +
        '<b class="key-magenta">Controles:</b><br>' +
        '← → / A D = Mover · ↑ / W / Espacio = Saltar (x2/x3)<br>' +
        'Shift = Impulso · S (aire) = Pisotón<br>' +
        'E = Repulsor · Click = Misil · ↑/E en tienda = Comprar<br><br>' +
        '<b class="key-green">Meta: 3,000 Metros · 3 Fases</b>';
    showMsg('ESCAPE DEL MAINFRAME', startHtml, 'INICIAR');

    // ★ 5. Registrar TODOS los event listeners (canvas ya está listo)

    // ── Teclado anti-sticky con timestamps ──
    document.addEventListener('keydown', function(e) {
        keys[e.key] = true;
        keyTimestamps[e.key] = Date.now();
        if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) !== -1) {
            e.preventDefault();
        }
    });

    document.addEventListener('keyup', function(e) {
        keys[e.key] = false;
        delete keyTimestamps[e.key];
    });

    // ── Mouse: click para misil + tracking para botón de reinicio ──
    canvas.addEventListener('mousemove', function(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = settings.W / rect.width;
        const scaleY = settings.H / rect.height;
        lastMouseX = (e.clientX - rect.left) * scaleX;
        lastMouseY = (e.clientY - rect.top) * scaleY;
    });

    canvas.addEventListener('click', function(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = settings.W / rect.width;
        const scaleY = settings.H / rect.height;
        const mx = (e.clientX - rect.left) * scaleX;
        const my = (e.clientY - rect.top) * scaleY;

        // ★ En VICTORY fase 3: detectar clic en botón REINICIAR NÚCLEO
        if (systemState.current === 'VICTORY' && systemState.cinematicPhase === 3) {
            const btnX = settings.W / 2;
            const btnY = settings.H - 50;
            const btnW = 260, btnH = 44;
            if (mx >= btnX - btnW / 2 && mx <= btnX + btnW / 2 &&
                my >= btnY - btnH / 2 && my <= btnY + btnH / 2) {
                console.log('[RESTART] Reiniciando núcleo desde créditos...');
                audioEngine.stopMusic();
                startGame();
            }
            return;
        }

        // ★ En PLAYING: lanzar misil hacia el punto clickeado
        if (systemState.current === 'PLAYING') {
            const worldX = mx + camera.x;
            const worldY = my;
            launchMissile(worldX, worldY);
        }
    });

    // ── Botón #msgBtn: arranque / reinicio universal ──
    // ★ FIX CRÍTICO: En la versión original este handler NO existía,
    //   por lo que el botón INICIAR no respondía al clic.
    const msgBtn = document.getElementById('msgBtn');
    if (msgBtn) {
        msgBtn.addEventListener('click', function() {
            console.log('[UI] Botón #msgBtn clickeado — estado:', systemState.current);

            // ★ Inicializar AudioContext EXCLUSIVAMENTE tras interacción
            //   del usuario (política autoplay de Chrome/Firefox)
            audioEngine.init();

            if (systemState.current === 'START') {
                startGame();
            } else if (systemState.current === 'GAMEOVER') {
                startGame();
            } else if (systemState.current === 'VICTORY') {
                // Si la cinemática terminó, reiniciar; si no, saltar a fase 3
                if (systemState.cinematicPhase < 3) {
                    systemState.cinematicPhase = 3;
                    systemState.cinematicTimer = 0;
                    cinematicCreditsOffset = 0;
                } else {
                    audioEngine.stopMusic();
                    startGame();
                }
            } else {
                // En PLAYING el botón no debería estar visible
                hideMsg();
            }
        });
    } else {
        console.warn('[WARN] No se encontró el botón #msgBtn');
    }

    // ── Limpieza de buffers al perder foco (anti-sticky) ──
    window.addEventListener('blur', function() {
        keys = {};
        keyTimestamps = {};
    });

    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            keys = {};
            keyTimestamps = {};
        }
    });

    // ── Canvas responsivo ──
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // ★ 6. Arrancar el game loop
    loop();

    console.log('[BOOT] Sistema iniciado correctamente — Esperando input del usuario');
});
// ═══════════════════════════════════════════════════════
//  El arranque se envuelve en window.load para evitar el
//  TypeError de null.addEventListener que causaba el boot crash.
// ═══════════════════════════════════════════════════════
