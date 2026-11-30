
const instruccion = document.getElementById("instruccion");
const nombreProyecto = document.getElementById("nombreProyecto");
const respuestas = document.getElementById("respuestas");
const enviar = document.getElementById("enviar");

const inteligencias = [
  { id: "chatgpt", nombre: "ChatGPT", url: "https://chatgpt.com/" },
  { id: "gemini", nombre: "Gemini", url: "https://gemini.google.com/" },
  { id: "deepseek", nombre: "DeepSeek", url: "https://chat.deepseek.com/" }
];

const seleccionarTodas = document.getElementById("seleccionarTodas");
const contador = document.getElementById("contador");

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

Trabaja sobre esta instrucción y entrega una respuesta clara, técnica y fundamentada.`;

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

    copiar.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(prompt);
        copiar.textContent = "¡Instrucción copiada!";
      } catch {
        alert("No se pudo copiar automáticamente. Intenta nuevamente.");
      }
    });

    const abrir = document.createElement("button");
    abrir.textContent = "Abrir " + ia.nombre;
    abrir.style.marginTop = "8px";

    abrir.addEventListener("click", () => {
      window.open(ia.url, "_blank");
    });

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

  actualizarContador();
});

actualizarContador();
