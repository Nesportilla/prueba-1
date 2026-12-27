/* © 2026, Rommina Dolorier todos los derechos reservados.
"Creado para OFF, Chelas y código creativo"

–––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––––
*/
// CONTROLES: cambia estos valores y vuelve a ejecutar el sketch.
// Espacio horizontal en píxeles entre letras; 0 hace que se toquen.
let espaciadoLetras = 0;
// De 0 (sin estiramiento por la mano) a 1 (dramático).
// Prueba 0.3 para un efecto sutil o 0.65 para un efecto más marcado.
let intensidadEstirado = 1.95;

let tipografia;
let limitesLetra;
const pasoReticula = 180; // Conserva la densidad de la retícula original.
const tamanoLetra = 150;
let columnas;
let filas;
const suavizadoMouseMs = 80;
let mouseSuaveX = 0.5;
let mouseSuaveY = 0.5;
let objetivoMouseX = 0.5;
let objetivoMouseY = 0.5;
let sensoresActivos = false;
let sensoresSolicitados = false;
let mensajeSensor = 'Toca la pantalla para activar el movimiento';
let anguloBaseAlpha = null;
let anguloBaseBeta = null;
let anguloBaseGamma = null;
let aceleracionBaseX = null;
let aceleracionBaseY = null;
let anguloGiroAcumuladoX = 0;
let anguloGiroAcumuladoY = 0;
let ultimoTiempoSensor = 0;
let botonSensor;
let grabadorCanvas;
let partesGrabacion = [];

function preload() {
  tipografia = loadFont('assets/Unica77LLCyr-Black.otf');
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont(tipografia);
  textSize(tamanoLetra);
  textAlign(LEFT, BASELINE);
  // Los límites visibles permiten llenar cada celda sin márgenes de la fuente.
  limitesLetra = tipografia.textBounds('a', 0, 0, tamanoLetra);
  ajustarReticula();
  botonSensor = createButton('ACTIVAR MOVIMIENTO DEL CELULAR');
  botonSensor.position(12, 12);
  botonSensor.style('z-index', '10');
  botonSensor.style('padding', '12px 16px');
  botonSensor.style('border', '1px solid white');
  botonSensor.style('border-radius', '20px');
  botonSensor.style('background', 'black');
  botonSensor.style('color', 'white');
  botonSensor.style('font-size', '12px');
  botonSensor.elt.addEventListener('click', activarSensoresMovimiento, { once: true });
  if (!esPantallaTactil()) botonSensor.hide();
  if (typeof DeviceMotionEvent === 'undefined'
      || typeof DeviceMotionEvent.requestPermission !== 'function') {
    window.addEventListener('devicemotion', actualizarAceleracion);
    window.addEventListener('deviceorientation', actualizarOrientacion);
  }
}

function mouseMoved() {
  // En pantallas táctiles el toque solo activa el permiso; nunca controla
  // la animación por su posición en la pantalla.
  if (!esPantallaTactil() && !sensoresActivos) actualizarObjetivoMouse();
}

function mouseWheel(evento) {
  if (!esPantallaTactil() && !sensoresActivos) actualizarObjetivoMouse();
  return false;
}

function esPantallaTactil() {
  return navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
}

function activarSensoresMovimiento() {
  if (sensoresSolicitados) return;
  sensoresSolicitados = true;
  const solicitudes = [];
  if (typeof DeviceMotionEvent !== 'undefined'
      && typeof DeviceMotionEvent.requestPermission === 'function') {
    solicitudes.push(DeviceMotionEvent.requestPermission().then(permiso => ({ tipo: 'motion', permiso })));
  } else {
    window.addEventListener('devicemotion', actualizarAceleracion);
  }
  if (typeof DeviceOrientationEvent !== 'undefined'
      && typeof DeviceOrientationEvent.requestPermission === 'function') {
    solicitudes.push(DeviceOrientationEvent.requestPermission().then(permiso => ({ tipo: 'orientation', permiso })));
  } else {
    window.addEventListener('deviceorientation', actualizarOrientacion);
  }

  // Solicita ambos permisos desde el mismo toque y maneja cada resultado
  // por separado, para que el rechazo de un sensor no bloquee el otro.
  Promise.allSettled(solicitudes).then(resultados => {
    let sensoresConPermiso = 0;
    for (const resultado of resultados) {
      if (resultado.status !== 'fulfilled' || resultado.value.permiso !== 'granted') continue;
      sensoresConPermiso++;
      if (resultado.value.tipo === 'motion') {
        window.addEventListener('devicemotion', actualizarAceleracion);
      } else {
        window.addEventListener('deviceorientation', actualizarOrientacion);
      }
    }
    mensajeSensor = sensoresConPermiso
      ? 'Permiso activo: mueve, sacude o gira el celular'
      : 'No llegan datos del sensor; revisa permisos del navegador';
    if (!sensoresConPermiso && botonSensor) {
      botonSensor.html('REINTENTAR PERMISO DE MOVIMIENTO');
      botonSensor.elt.addEventListener('click', () => {
        sensoresSolicitados = false;
        activarSensoresMovimiento();
      }, { once: true });
    }
  });
}

function actualizarOrientacion(evento) {
  if (evento.beta === null || evento.gamma === null) return;
  if (anguloBaseBeta === null || anguloBaseGamma === null) {
    anguloBaseAlpha = evento.alpha;
    anguloBaseBeta = evento.beta;
    anguloBaseGamma = evento.gamma;
  }
  sensoresActivos = true;
  mensajeSensor = 'Movimiento del celular activo';
  if (botonSensor) botonSensor.hide();
  // alpha detecta el giro horizontal; gamma detecta inclinarlo a los lados.
  const giroHorizontal = evento.alpha == null || anguloBaseAlpha == null
    ? 0
    : diferenciaAngular(evento.alpha, anguloBaseAlpha);
  const inclinacionLateral = diferenciaAngular(evento.gamma, anguloBaseGamma);
  objetivoMouseX = constrain(0.5 + (giroHorizontal + inclinacionLateral) / 45, 0, 1);
  objetivoMouseY = constrain(0.5 + (evento.beta - anguloBaseBeta) / 35, 0, 1);
}

function diferenciaAngular(actual, base) {
  return ((actual - base + 540) % 360) - 180;
}

function actualizarAceleracion(evento) {
  const aceleracion = evento.acceleration;
  const gravedad = evento.accelerationIncludingGravity;
  const tieneGravedad = gravedad?.x != null && gravedad?.y != null;
  const tieneAceleracion = aceleracion?.x != null && aceleracion?.y != null;
  const giroX = (evento.rotationRate?.alpha ?? 0) + (evento.rotationRate?.gamma ?? 0);
  const giroY = evento.rotationRate?.beta ?? 0;
  if (!tieneGravedad && !tieneAceleracion && giroX === 0 && giroY === 0) return;

  const ahora = performance.now();
  const deltaSegundos = ultimoTiempoSensor
    ? constrain((ahora - ultimoTiempoSensor) / 1000, 0, 0.1)
    : 0;
  ultimoTiempoSensor = ahora;
  // Integra la velocidad angular para que un giro siga colocado al detener
  // el teléfono, igual que el cursor conserva su posición al dejar de moverlo.
  anguloGiroAcumuladoX = constrain(anguloGiroAcumuladoX + giroX * deltaSegundos, -45, 45);
  anguloGiroAcumuladoY = constrain(anguloGiroAcumuladoY + giroY * deltaSegundos, -45, 45);

  if (tieneGravedad && aceleracionBaseX === null) {
    aceleracionBaseX = gravedad.x;
    aceleracionBaseY = gravedad.y;
  }
  // La aceleración lineal detecta sacudidas; el cambio de gravedad detecta
  // giros e inclinaciones. Combinarlas permite ambos gestos.
  const linealX = tieneAceleracion ? aceleracion.x : 0;
  const linealY = tieneAceleracion ? aceleracion.y : 0;
  const cambioGravedadX = tieneGravedad ? gravedad.x - aceleracionBaseX : 0;
  const cambioGravedadY = tieneGravedad ? gravedad.y - aceleracionBaseY : 0;
  const x = linealX + cambioGravedadX * 0.8 + giroX / 12;
  const y = linealY + cambioGravedadY * 0.8 + giroY / 12;
  if (Math.abs(x) < 0.35 && Math.abs(y) < 0.35) return;

  sensoresActivos = true;
  mensajeSensor = 'Acelerómetro activo: mueve o sacude el celular';
  if (botonSensor) botonSensor.hide();
  // La aceleración desplaza el punto como el cursor; el suavizado del draw
  // mantiene una respuesta fluida entre las lecturas del sensor.
  objetivoMouseX = constrain(0.5 + anguloGiroAcumuladoX / 45 + x / 14, 0, 1);
  objetivoMouseY = constrain(0.5 - anguloGiroAcumuladoY / 45 - y / 14, 0, 1);
}

function actualizarObjetivoMouse() {
  objetivoMouseX = constrain(mouseX / width, 0, 1);
  objetivoMouseY = constrain(mouseY / height, 0, 1);
}

function draw() {
  background('#000000');
  fill('#FFFFFF');
  noStroke();

  // Suavizado independiente de la velocidad de fotogramas.
  const suavizado = 1 - Math.exp(-deltaTime / suavizadoMouseMs);
  mouseSuaveX = lerp(mouseSuaveX, objetivoMouseX, suavizado);
  mouseSuaveY = lerp(mouseSuaveY, objetivoMouseY, suavizado);

  const intensidad = constrain(intensidadEstirado, 0, 1);
  // Limita espacios excesivos para que las letras siempre quepan en el canvas.
  const espacio = columnas > 1
    ? constrain(espaciadoLetras, 0, width / (2 * (columnas - 1)))
    : 0;
  const anchos = repartirEspacio(
    columnas, width - espacio * (columnas - 1), mouseSuaveX, intensidad
  );
  const altos = repartirEspacio(filas, height, mouseSuaveY, intensidad);

  let y = 0;
  for (let fila = 0; fila < filas; fila++) {
    let x = 0;
    for (let columna = 0; columna < columnas; columna++) {
      push();
      translate(x, y);
      // Dibujo vectorial para conservar la nitidez original.
      scale(anchos[columna] / limitesLetra.w, altos[fila] / limitesLetra.h);
      text('a', -limitesLetra.x, -limitesLetra.y);
      pop();
      x += anchos[columna] + espacio;
    }
    y += altos[fila];
  }

  if (sensoresSolicitados && !sensoresActivos) {
    push();
    resetMatrix();
    textFont('sans-serif');
    textSize(14);
    textAlign(LEFT, BASELINE);
    fill('#FFFFFF');
    noStroke();
    text(mensajeSensor, 16, height - 20);
    pop();
  }
}

function keyPressed() {
  if (key.toLowerCase() !== 'm') return;

  if (grabadorCanvas?.state === 'recording') {
    grabadorCanvas.stop();
    return false;
  }

  // Capturar directamente el canvas evita copiar fotogramas desde draw().
  const lienzo = document.querySelector('canvas');
  if (!lienzo?.captureStream || !window.MediaRecorder) {
    console.warn('Este navegador no permite grabar el canvas.');
    return false;
  }

  const flujo = lienzo.captureStream(30);
  // VP8 suele exigir menos al equipo durante la codificación en tiempo real.
  const tipo = ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm']
    .find(tipo => MediaRecorder.isTypeSupported(tipo));
  try {
    grabadorCanvas = new MediaRecorder(flujo, tipo
      ? { mimeType: tipo, videoBitsPerSecond: 4_000_000 }
      : { videoBitsPerSecond: 4_000_000 });
  } catch (error) {
    flujo.getTracks().forEach(pista => pista.stop());
    console.warn('No se pudo iniciar la grabación del canvas.', error);
    return false;
  }

  partesGrabacion = [];
  grabadorCanvas.addEventListener('dataavailable', evento => {
    if (evento.data.size > 0) partesGrabacion.push(evento.data);
  });
  grabadorCanvas.addEventListener('stop', () => {
    flujo.getTracks().forEach(pista => pista.stop());
    if (!partesGrabacion.length) return;

    const mimeType = grabadorCanvas.mimeType || 'video/webm';
    const archivo = new Blob(partesGrabacion, { type: mimeType });
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `canvas-${new Date().toISOString().replace(/[:.]/g, '-')}.webm`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    partesGrabacion = [];
  }, { once: true });
  // Fragmentos pequeños reducen picos de memoria y pausas al grabar.
  grabadorCanvas.start(1000);
  return false;
}

function repartirEspacio(cantidad, total, posicionPalma, intensidad) {
  const pesos = [];
  let suma = 0;
  for (let i = 0; i < cantidad; i++) {
    const centro = (i + 0.5) / cantidad;
    const distancia = (centro - posicionPalma) / 0.22;
    // Cerca de la palma las celdas crecen; las lejanas ceden espacio.
    const peso = lerp(1, 0.12 + 4 * Math.exp(-0.5 * distancia * distancia), intensidad);
    pesos.push(peso);
    suma += peso;
  }
  // Normalizar mantiene la retícula ajustada exactamente al canvas.
  return pesos.map(peso => total * peso / suma);
}

function ajustarReticula() {
  columnas = Math.max(1, Math.ceil(width / pasoReticula));
  filas = Math.max(1, Math.ceil(height / pasoReticula));
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  ajustarReticula();
}
