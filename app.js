
const instruccion = document.getElementById("instruccion");
const nombreProyecto = document.getElementById("nombreProyecto");
const respuestas = document.getElementById("respuestas");

const enviar = document.getElementById("enviar");
const seleccionarTodas = document.getElementById("seleccionarTodas");

const inteligencias = [
  { id: "chatgpt", nombre: "ChatGPT" },
  { id: "gemini", nombre: "Gemini" },
  { id: "deepseek", nombre: "DeepSeek" }
];

function obtenerEquipo() {
  return inteligencias.filter(ia =>
    document.getElementById(ia.id).checked
  );
}

function actualizarContador() {
  const cantidad = obtenerEquipo().length;
  document.getElementById("contador").textContent =
    cantidad + (cantidad === 1
      ? " inteligencia seleccionada"
      : " inteligencias seleccionadas");
}

inteligencias.forEach(ia => {
  document.getElementById(ia.id)
    .addEventListener("change", actualizarContador);
});

seleccionarTodas.addEventListener("click", function() {
  const equipo = obtenerEquipo();
  const activarTodas = equipo.length !== inteligencias.length;

  inteligencias.forEach(ia => {
    document.getElementById(ia.id).checked = activarTodas;
  });

  actualizarContador();
});

enviar.addEventListener("click", function() {
  const texto = instruccion.value.trim();
  const proyecto = nombreProyecto.value.trim();
  const equipo = obtenerEquipo();

  if (!texto) {
    alert("Escribe una instrucción.");
    return;
  }

  if (equipo.length === 0) {
    alert("Selecciona al menos una inteligencia.");
    return;
  }

  respuestas.innerHTML = "";

  const titulo = document.createElement("h3");
  titulo.textContent = proyecto || "Proyecto sin nombre";
  respuestas.appendChild(titulo);

  const detalle = document.createElement("p");
  detalle.textContent = texto;
  respuestas.appendChild(detalle);

  equipo.forEach(ia => {
    const bloque = document.createElement("div");
    bloque.className = "ia";
    bloque.textContent = ia.nombre + " | Participante seleccionado";
    respuestas.appendChild(bloque);
  });

  const aviso = document.createElement("p");
  aviso.textContent =
    "Equipo preparado. La conexión con las IA será el siguiente paso.";
  respuestas.appendChild(aviso);

  actualizarContador();
});

actualizarContador();
