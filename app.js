
const instruccion = document.getElementById("instruccion");
const nombreProyecto = document.getElementById("nombreProyecto");
const respuestas = document.getElementById("respuestas");
const enviar = document.getElementById("enviar");
const seleccionarTodas = document.getElementById("seleccionarTodas");
const contador = document.getElementById("contador");

const inteligencias = [
  { id: "chatgpt", nombre: "ChatGPT", url: "https://chatgpt.com/" },
  { id: "gemini", nombre: "Gemini", url: "https://gemini.google.com/" },
  { id: "deepseek", nombre: "DeepSeek", url: "https://chat.deepseek.com/" }
];

function obtenerEquipo() {
  return inteligencias.filter(ia =>
    document.getElementById(ia.id).checked
  );
}

function actualizarContador() {
  contador.textContent =
    obtenerEquipo().length + " inteligencias seleccionadas";
}

inteligencias.forEach(ia => {
  document.getElementById(ia.id)
    .addEventListener("change", actualizarContador);
});

seleccionarTodas.addEventListener("click", () => {
  const activar = obtenerEquipo().length !== inteligencias.length;
  inteligencias.forEach(ia => {
    document.getElementById(ia.id).checked = activar;
  });
  actualizarContador();
});

enviar.addEventListener("click", () => {
  const texto = instruccion.value.trim();
  const proyecto = nombreProyecto.value.trim();
  const equipo = obtenerEquipo();

  if (!texto) return alert("Escribe una instrucción.");
  if (!equipo.length) return alert("Selecciona al menos una IA.");

  respuestas.replaceChildren();

  const prompt = `PROYECTO: ${proyecto || "Sin nombre"}

INSTRUCCIÓN:
${texto}

Trabaja sobre esta instrucción y entrega una respuesta clara y fundamentada.`;

  const titulo = document.createElement("h3");
  titulo.textContent = "Equipo participante: " + equipo.length;
  respuestas.appendChild(titulo);

  equipo.forEach(ia => {
    const bloque = document.createElement("div");
    bloque.className = "ia";

    const nombre = document.createElement("h3");
    nombre.textContent = ia.nombre;

    const copiar = document.createElement("button");
    copiar.textContent = "Copiar instrucción";

    copiar.onclick = async () => {
      await navigator.clipboard.writeText(prompt);
      copiar.textContent = "¡Copiada!";
    };

    const abrir = document.createElement("button");
    abrir.textContent = "Abrir " + ia.nombre;
    abrir.style.marginTop = "8px";
    abrir.onclick = () => window.open(ia.url, "_blank");

    const etiqueta = document.createElement("p");
    etiqueta.textContent = "Respuesta de " + ia.nombre + ":";

    const campo = document.createElement("textarea");
    campo.placeholder = "Pega aquí la respuesta de " + ia.nombre;

    const clave = "mesa_" +
      encodeURIComponent(proyecto || "sin_nombre") + "_" + ia.id;

    campo.value = localStorage.getItem(clave) || "";

    campo.addEventListener("input", () => {
      localStorage.setItem(clave, campo.value);
    });

    bloque.append(nombre, copiar, abrir, etiqueta, campo);
    respuestas.appendChild(bloque);
  });

  const guardar = document.createElement("button");
  guardar.textContent = "Guardar ronda";
  guardar.style.marginTop = "15px";

  guardar.onclick = () => {
    const datos = equipo.map(ia => ({
      inteligencia: ia.nombre,
      respuesta: respuestas.querySelectorAll("textarea")[
        equipo.indexOf(ia)
      ].value
    }));

    localStorage.setItem(
      "mesa_ronda_" + encodeURIComponent(proyecto || "sin_nombre"),
      JSON.stringify(datos)
    );

    alert("Ronda guardada correctamente.");
  };

  const debate = document.createElement("button");
  debate.textContent = "Iniciar debate conjunto";
  debate.style.marginTop = "10px";

  debate.onclick = async () => {
    const campos = respuestas.querySelectorAll("textarea");

    const datos = equipo.map((ia, i) => ({
      nombre: ia.nombre,
      respuesta: campos[i].value.trim()
    }));

    if (datos.filter(d => d.respuesta).length < 2) {
      alert("Necesitamos al menos dos respuestas para debatir.");
      return;
    }

    const contenido = datos.map(d =>
      d.nombre + ":\n" + (d.respuesta || "Sin respuesta")
    ).join("\n\n");

    const promptDebate = `Actúa como coordinador de un equipo de inteligencias artificiales.

PROYECTO: ${proyecto || "Sin nombre"}

INSTRUCCIÓN ORIGINAL:
${texto}

RESPUESTAS DEL EQUIPO:
${contenido}

Analiza las respuestas:
1. Identifica coincidencias.
2. Detecta contradicciones.
3. Señala errores o puntos débiles.
4. Explica qué aportes son mejores.
5. Propón una solución conjunta fundamentada.

No aceptes automáticamente ninguna respuesta. Razona y cuestiona.`;

    const panel = document.createElement("div");
    panel.className = "ia";

    const tituloDebate = document.createElement("h3");
    tituloDebate.textContent = "Debate del equipo";

    const campoDebate = document.createElement("textarea");
    campoDebate.value = promptDebate;

    const copiarDebate = document.createElement("button");
    copiarDebate.textContent = "Copiar instrucción del debate";
    copiarDebate.onclick = async () => {
      await navigator.clipboard.writeText(promptDebate);
      copiarDebate.textContent = "¡Debate copiado!";
    };

    const abrirCoordinador = document.createElement("button");
    abrirCoordinador.textContent =
      "Abrir coordinador: " + equipo[0].nombre;
    abrirCoordinador.style.marginTop = "8px";
    abrirCoordinador.onclick = () =>
      window.open(equipo[0].url, "_blank");

    panel.append(tituloDebate, campoDebate, copiarDebate, abrirCoordinador);
    respuestas.appendChild(panel);
    panel.scrollIntoView({ behavior: "smooth" });
  };

  respuestas.append(guardar, debate);
  actualizarContador();
});

actualizarContador();
