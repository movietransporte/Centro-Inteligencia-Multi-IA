const IA = [
{ id: "chatgpt", nombre: "ChatGPT", url: "https://chatgpt.com/" },
{ id: "gemini", nombre: "Gemini", url: "https://gemini.google.com/" },
{ id: "deepseek", nombre: "DeepSeek", url: "https://chat.deepseek.com/" }
];
const KEY_PROYECTOS = "mesa_proyectos_v1";
const KEY_CONSULTAS = "mesa_consultas_rapidas_v1";
const ROLES = ["Investigador", "Especialista técnico", "Arquitecto", "Auditor crítico", "Analista", "Redactor", "Coordinador"];

let proyectos = leer(KEY_PROYECTOS, []);
let consultas = leer(KEY_CONSULTAS, []);
let proyectoActual = null;
let consultaActual = null;

function leer(clave, defecto) {
try { return JSON.parse(localStorage.getItem(clave)) ?? defecto; }
catch (_) { return defecto; }
}
function guardarProyectos() {
  try {
    if (proyectoActual) {
      const indice = proyectos.findIndex(p => p.id === proyectoActual.id);

      if (indice !== -1) {
        proyectos[indice] = proyectoActual;
      }
    }

    localStorage.setItem(KEY_PROYECTOS, JSON.stringify(proyectos));
    return true;

  } catch (error) {
    console.error("Error al guardar proyectos:", error);

    if (!window.avisoErrorGuardado) {
      window.avisoErrorGuardado = true;
      alert("No se pudo guardar el proyecto. El navegador puede haber alcanzado el límite de almacenamiento.");
    }

    return false;
  }
}
function guardarConsultas() {
localStorage.setItem(KEY_CONSULTAS, JSON.stringify(consultas));
}
function idNuevo() {
return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function escapar(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}
function abrirUrl(url) { window.open(url, "blank", "noopener"); }
async function copiar(texto) {
try {
await navigator.clipboard.writeText(texto);
alert("Instrucción copiada. Ahora puedes pegarla en la IA.");
} catch (error) {
alert("No se pudo copiar automáticamente. Mantén pulsado el texto y cópialo.");
}
}
function crearBoton(texto, accion, clase = "") {
const b = document.createElement("button");
b.type = "button"; b.textContent = texto;
if (clase) b.className = clase;
b.addEventListener("click", accion);
return b;
}
function mostrarModo(modo) {
const proyectosModo = modo === "proyectos";
document.getElementById("vistaProyectos").classList.toggle("oculto", !proyectosModo);
document.getElementById("vistaConsulta").classList.toggle("oculto", proyectosModo);
document.getElementById("modoProyectos").classList.toggle("activo", proyectosModo);
document.getElementById("modoConsulta").classList.toggle("activo", !proyectosModo);
}
document.getElementById("modoProyectos").onclick = () => mostrarModo("proyectos");
document.getElementById("modoConsulta").onclick = () => {
mostrarModo("consulta");
renderEquipoConsulta();
renderHistorialConsultas();
};

function participantesSeleccionados(contenedor) {
return [...contenedor.querySelectorAll('input[type="checkbox"]:checked')].map(x => x.value);
}
function construirOpcionesEquipo(contenedor, seleccionados, roles = {}) {
contenedor.replaceChildren();
IA.forEach(ia => {
const fila = document.createElement("div");
fila.className = "ia-opcion";
const check = document.createElement("input");
check.type = "checkbox"; check.value = ia.id; check.id = contenedor.id + "_" + ia.id;
check.checked = seleccionados.includes(ia.id);
const etiqueta = document.createElement("label");
etiqueta.htmlFor = check.id; etiqueta.textContent = ia.nombre;
fila.append(check, etiqueta);
const selector = document.createElement("select");
selector.id = contenedor.id + "rol" + ia.id;
ROLES.forEach(rol => {
const op = document.createElement("option"); op.value = rol; op.textContent = rol;
selector.appendChild(op);
});
selector.value = roles[ia.id] || "Investigador";
selector.classList.add("rol-selector");
selector.setAttribute("aria-label", "Rol de " + ia.nombre);
fila.appendChild(selector);
contenedor.appendChild(fila);
});
}
function obtenerRoles(contenedor) {
const resultado = {};
IA.forEach(ia => {
const selector = document.getElementById(contenedor.id + "rol" + ia.id);
if (selector) resultado[ia.id] = selector.value;
});
return resultado;
}
function llenarCoordinadores(select, seleccionados, valor = "") {
select.replaceChildren();
const ninguno = document.createElement("option");
ninguno.value = ""; ninguno.textContent = "Sin coordinador";
select.appendChild(ninguno);
seleccionados.forEach(id => {
const ia = IA.find(x => x.id === id);
if (!ia) return;
const op = document.createElement("option"); op.value = id; op.textContent = ia.nombre;
select.appendChild(op);
});
select.value = valor && seleccionados.includes(valor) ? valor : "";
}
function renderListaProyectos() {
const lista = document.getElementById("listaProyectos");
lista.replaceChildren();
if (!proyectos.length) {
const p = document.createElement("p");
p.textContent = "Todavía no tienes proyectos. Pulsa «Nuevo proyecto» para comenzar.";
lista.appendChild(p); return;
}
[...proyectos].sort((a,b) => b.actualizado - a.actualizado).forEach(p => {
const tarjeta = document.createElement("div"); tarjeta.className = "proyecto-tarjeta";
const h = document.createElement("h3"); h.textContent = p.nombre || "Proyecto sin nombre";
const estado = document.createElement("div"); estado.className = "estado"; estado.textContent = p.estado;
const desc = document.createElement("p"); desc.textContent = p.descripcion || "Sin descripción";
const abrir = crearBoton("Abrir proyecto", () => abrirProyecto(p.id));
tarjeta.append(h, estado, desc, abrir); lista.appendChild(tarjeta);
});
}
function nuevoProyecto() {
const nombre = prompt("¿Cómo se llamará el proyecto?");
if (!nombre || !nombre.trim()) return;
const p = {
id: idNuevo(), nombre: nombre.trim(), descripcion: "", estado: "En desarrollo",
instruccion: "", participantes: IA.map(x => x.id), roles: {}, coordinador: "",
respuestas: {}, rondas: [], actualizado: Date.now()
};
proyectos.push(p); guardarProyectos(); renderListaProyectos(); abrirProyecto(p.id);
}
document.getElementById("crearProyecto").onclick = nuevoProyecto;

function abrirProyecto(id) {
proyectoActual = proyectos.find(p => p.id === id);
if (!proyectoActual) return;
document.getElementById("listaProyectos").classList.add("oculto");
document.getElementById("crearProyecto").classList.add("oculto");
document.getElementById("areaProyecto").classList.remove("oculto");
document.getElementById("nombreProyecto").value = proyectoActual.nombre;
document.getElementById("tituloProyecto").textContent = proyectoActual.nombre;
document.getElementById("descripcionProyecto").value = proyectoActual.descripcion || "";
document.getElementById("estadoProyecto").value = proyectoActual.estado || "En desarrollo";
document.getElementById("instruccionProyecto").value = proyectoActual.instruccion || "";
construirOpcionesEquipo(document.getElementById("equipoProyecto"),
proyectoActual.participantes || IA.map(x => x.id), proyectoActual.roles || {});
llenarCoordinadores(document.getElementById("coordinadorProyecto"),
proyectoActual.participantes || IA.map(x => x.id), proyectoActual.coordinador || "");
renderRespuestasProyecto();
renderHistorialProyecto();
}
function cerrarProyecto() {
sincronizarProyecto();
proyectoActual = null;
document.getElementById("areaProyecto").classList.add("oculto");
document.getElementById("listaProyectos").classList.remove("oculto");
document.getElementById("crearProyecto").classList.remove("oculto");
renderListaProyectos();
}
document.getElementById("cerrarProyecto").onclick = cerrarProyecto;

function sincronizarProyecto() {
if (!proyectoActual) return;
proyectoActual.nombre = document.getElementById("nombreProyecto").value.trim() || "Proyecto sin nombre";
proyectoActual.descripcion = document.getElementById("descripcionProyecto").value;
proyectoActual.estado = document.getElementById("estadoProyecto").value;
proyectoActual.instruccion = document.getElementById("instruccionProyecto").value;
proyectoActual.participantes = participantesSeleccionados(document.getElementById("equipoProyecto"));
proyectoActual.roles = obtenerRoles(document.getElementById("equipoProyecto"));
proyectoActual.coordinador = document.getElementById("coordinadorProyecto").value;
proyectoActual.actualizado = Date.now();
guardarProyectos();
document.getElementById("tituloProyecto").textContent = proyectoActual.nombre;
}
["nombreProyecto","descripcionProyecto","estadoProyecto","instruccionProyecto"].forEach(id => {
document.getElementById(id).addEventListener("input", sincronizarProyecto);
document.getElementById(id).addEventListener("change", sincronizarProyecto);
});
document.getElementById("equipoProyecto").addEventListener("change", () => {
const ids = participantesSeleccionados(document.getElementById("equipoProyecto"));
llenarCoordinadores(document.getElementById("coordinadorProyecto"), ids);
sincronizarProyecto();
});
document.getElementById("coordinadorProyecto").addEventListener("change", sincronizarProyecto);
document.getElementById("estadoProyecto").addEventListener("change", sincronizarProyecto);

function promptBase(pregunta, rol, tipo) {
let instruccionRol = "Responde directamente a la pregunta con claridad, profundidad y fundamentos.";
if (tipo === "analisis") instruccionRol = "Analiza críticamente la pregunta desde tu especialidad. Identifica supuestos, riesgos, alternativas y conclusiones.";
if (tipo === "mixto" && /auditor|crítico/i.test(rol)) instruccionRol = "No repitas una respuesta general: audita el planteamiento, detecta errores, riesgos y contradicciones, y propone mejoras.";
else if (tipo === "mixto" && /investigador|especialista|arquitecto/i.test(rol)) instruccionRol = "Investiga y desarrolla una respuesta sustancial desde tu especialidad, con ejemplos y fundamentos.";
return "Trabajas como integrante de una mesa de inteligencias artificiales.\n\nPREGUNTA / TAREA:\n" +
pregunta + "\n\nTU ROL: " + rol + "\n\n" + instruccionRol +
"\n\nDistingue hechos, supuestos y recomendaciones. No inventes fuentes ni datos.";
}

function renderRespuestasProyecto() {
const cont = document.getElementById("resultadosProyecto");
cont.replaceChildren();

if (!proyectoActual) return;

const ids = proyectoActual.participantes || [];
proyectoActual.respuestas = proyectoActual.respuestas || {};

ids.forEach(id => {
  const ia = IA.find(x => x.id === id);
  if (!ia) return;

  const rol = proyectoActual.roles?.[id] || "Investigador";
  const sinCoordinador = !proyectoActual.coordinador;

  let prompt;

  if (sinCoordinador) {
    const rolClave = rol.toLowerCase();

    let funcionRol = "Desarrolla tu aporte desde tu especialidad y explica cómo complementa el trabajo del equipo.";

    if (rolClave.includes("auditor")) {
      funcionRol = "Audita la propuesta. Identifica riesgos, errores, contradicciones, problemas de seguridad y posibles mejoras. No asumas la coordinación.";
    } else if (rolClave.includes("arquitecto")) {
      funcionRol = "Diseña la estructura y arquitectura de la solución. Define componentes, funcionamiento, relaciones entre partes y requisitos técnicos. No asumas la coordinación.";
    } else if (rolClave.includes("investigador")) {
      funcionRol = "Investiga el problema, identifica información necesaria, verifica hechos y presenta fundamentos. Distingue hechos de supuestos.";
    } else if (rolClave.includes("especialista")) {
      funcionRol = "Desarrolla la solución desde tu especialidad técnica. Explica requisitos, procedimientos y alternativas.";
    } else if (rolClave.includes("analista")) {
      funcionRol = "Analiza el problema, compara alternativas, identifica ventajas, limitaciones y riesgos.";
    } else if (rolClave.includes("redactor")) {
      funcionRol = "Organiza y redacta la información con claridad, coherencia y estructura.";
    }

    const equipo = ids.map(participanteId => {
      const participante = IA.find(x => x.id === participanteId);
      return (participante ? participante.nombre : participanteId) +
        " — Rol: " + (proyectoActual.roles?.[participanteId] || "Investigador");
    }).join("\n");

    prompt =
      "Trabaja exclusivamente desde tu rol de " + rol +
      ". No asumas autoridad de coordinador.\n\n" +
      "PROYECTO: " + proyectoActual.nombre + "\n\n" +
      "TAREA ORIGINAL:\n" + proyectoActual.instruccion + "\n\n" +
      "EQUIPO Y ROLES:\n" + equipo + "\n\n" +
      "TU RESPONSABILIDAD:\n" + funcionRol + "\n\n" +
      "Entrega tu aporte de forma clara, concreta y verificable. " +
      "Indica qué información necesitas de los demás participantes. " +
      "No inventes datos ni fuentes.";
  } else {
    prompt = promptBase(proyectoActual.instruccion, rol, "todos");
  }

  const bloque = document.createElement("div");
  bloque.className = "ia";

  const h = document.createElement("h3");
  h.textContent = ia.nombre;

  const p = document.createElement("p");
  p.textContent = "Rol: " + rol;

  const instruccion = document.createElement("textarea");
  instruccion.value = prompt;
  instruccion.readOnly = true;

  const texto = document.createElement("textarea");
  texto.value = proyectoActual.respuestas[id] || "";
  texto.placeholder = "Pega aquí la respuesta de " + ia.nombre;

  texto.addEventListener("input", () => {
    proyectoActual.respuestas[id] = texto.value;
    proyectoActual.actualizado = Date.now();
    guardarProyectos();
  });

  bloque.append(
    h,
    p,
    instruccion,
    crearBoton("Copiar instrucción para " + ia.nombre, () => copiar(prompt)),
    crearBoton("Abrir " + ia.nombre, () => abrirUrl(ia.url), "secundario"),
    texto
  );

  cont.appendChild(bloque);
});
}

document.getElementById("planificarProyecto").onclick = () => {
if (!proyectoActual) return;
sincronizarProyecto();

const ids = proyectoActual.participantes || [];
if (!ids.length) return alert("Selecciona al menos una IA.");
if (!proyectoActual.instruccion.trim())
return alert("Escribe primero la tarea del proyecto.");

const equipo = ids.map(id => {
const ia = IA.find(x => x.id === id);
return (ia ? ia.nombre : id) + " — Rol: " +
(proyectoActual.roles?.[id] || "Investigador");
}).join("\n");

const coordinador = IA.find(x => x.id === proyectoActual.coordinador);
const sinCoordinador = !proyectoActual.coordinador;


const cont = document.getElementById("resultadoPlan");
cont.replaceChildren();

const aviso = document.createElement("p");
aviso.textContent = sinCoordinador
  ? "Cada IA recibirá una instrucción según su rol. Ninguna actuará como coordinadora."
  : "Envía la instrucción al coordinador y pega aquí su propuesta.";

cont.appendChild(aviso);

if (sinCoordinador) {
  ids.forEach(id => {
    const ia = IA.find(x => x.id === id);
    if (!ia) return;

    const rol = proyectoActual.roles?.[id] || "Investigador";
    const rolClave = rol.toLowerCase();

    let funcionRol = "Desarrolla tu aporte desde tu especialidad y explica cómo complementa el trabajo del equipo.";

    if (rolClave.includes("auditor")) {
      funcionRol = "Audita la propuesta. Identifica riesgos, errores, contradicciones, problemas de seguridad y posibles mejoras. No asumas la coordinación.";
    } else if (rolClave.includes("arquitecto")) {
      funcionRol = "Diseña la estructura y arquitectura de la solución. Define componentes, funcionamiento, relaciones entre partes y requisitos técnicos. No asumas la coordinación.";
    } else if (rolClave.includes("investigador")) {
      funcionRol = "Investiga el problema, identifica información necesaria, verifica hechos y presenta fundamentos. Distingue hechos de supuestos.";
    } else if (rolClave.includes("especialista")) {
      funcionRol = "Desarrolla la solución desde tu especialidad técnica. Explica requisitos, procedimientos y alternativas.";
    } else if (rolClave.includes("analista")) {
      funcionRol = "Analiza el problema, compara alternativas, identifica ventajas, limitaciones y riesgos.";
    } else if (rolClave.includes("redactor")) {
      funcionRol = "Organiza y redacta la información con claridad, coherencia y estructura.";
    }

    const prompt =
      "Trabaja exclusivamente desde tu rol de " + rol + ". No asumas autoridad de coordinador.\n\n" +
      "PROYECTO: " + proyectoActual.nombre + "\n\n" +
      "TAREA ORIGINAL:\n" + proyectoActual.instruccion + "\n\n" +
      "EQUIPO Y ROLES:\n" + equipo + "\n\n" +
      "TU RESPONSABILIDAD:\n" + funcionRol + "\n\n" +
      "Entrega tu aporte de forma clara, concreta y verificable. " +
      "Indica qué información necesitas de los demás participantes. " +
      "No inventes datos ni fuentes.";

    const bloque = document.createElement("div");
    bloque.className = "ia";

    const titulo = document.createElement("h3");
    titulo.textContent = ia.nombre + " — " + rol;

    const area = document.createElement("textarea");
    area.value = prompt;
    area.readOnly = true;

    bloque.append(
      titulo,
      area,
      crearBoton("Copiar instrucción para " + ia.nombre, () => copiar(prompt)),
      crearBoton("Abrir " + ia.nombre, () => abrirUrl(ia.url), "secundario")
    );

    cont.appendChild(bloque);
  });
} else {
  const prompt =
    "Actúa como coordinador de una mesa de inteligencias artificiales.\n\n" +
    "PROYECTO: " + proyectoActual.nombre + "\n\n" +
    "TAREA ORIGINAL:\n" + proyectoActual.instruccion + "\n\n" +
    "EQUIPO Y ROLES:\n" + equipo + "\n\n" +
    "TU FUNCIÓN: organiza el trabajo. Divide la tarea en actividades complementarias, asigna una actividad concreta a cada participante según su rol, establece el resultado esperado y señala cómo se integrarán los resultados.\n\n" +
    "Entrega un plan numerado, claro y verificable. No inventes datos ni fuentes. No ejecutes las tareas: presenta primero el plan para su revisión y aprobación.";

  const area = document.createElement("textarea");
  area.value = prompt;
  area.readOnly = true;

  cont.append(
    area,
    crearBoton("Copiar instrucción para el coordinador", () => copiar(prompt)),
    crearBoton("Abrir " + coordinador.nombre, () => abrirUrl(coordinador.url), "secundario")
  );
}

const respuesta = document.createElement("textarea");
respuesta.id = "respuestaCoordinador";
respuesta.placeholder = sinCoordinador
  ? "Pega aquí las contribuciones de las IA para integrarlas..."
  : "Pega aquí el plan propuesto por el coordinador...";

cont.appendChild(respuesta);


document.getElementById("aprobarPlan").classList.remove("oculto");
};

document.getElementById("aprobarPlan").onclick = () => {
if (!proyectoActual) return;
const respuesta = document.getElementById("respuestaCoordinador");
if (!respuesta || !respuesta.value.trim())
return alert("Pega primero la propuesta del coordinador.");

proyectoActual.planTrabajo = respuesta.value.trim();
proyectoActual.planAprobado = true;
guardarProyectos();

alert("Plan de trabajo guardado y aprobado.");
};
document.getElementById("prepararProyecto").onclick = () => {
sincronizarProyecto();
if (!proyectoActual.instruccion.trim()) return alert("Escribe una instrucción para esta ronda.");
if (!proyectoActual.participantes.length) return alert("Selecciona al menos una IA.");
renderRespuestasProyecto();
alert("Trabajo preparado. Copia la instrucción y pega cada respuesta en su espacio.");
};
document.getElementById("guardarRonda").onclick = () => {
if (!proyectoActual) return;
sincronizarProyecto();
const respuestas = {};
(proyectoActual.participantes || []).forEach(id => respuestas[id] = proyectoActual.respuestas?.[id] || "");
proyectoActual.rondas.push({
fecha: new Date().toISOString(), instruccion: proyectoActual.instruccion,
participantes: [...proyectoActual.participantes], roles: {...proyectoActual.roles},
coordinador: proyectoActual.coordinador, respuestas
});
guardarProyectos(); renderHistorialProyecto();
alert("Ronda guardada en este proyecto.");
};
document.getElementById("debateProyecto").onclick = () => {
if (!proyectoActual) return;
const ids = proyectoActual.participantes || [];
const partes = ids.map(id => {
const ia = IA.find(x => x.id === id);
const respuesta = proyectoActual.respuestas?.[id] || "";
return (ia ? ia.nombre : id) + ":\n" + (respuesta || "Sin respuesta");
});
if (ids.filter(id => (proyectoActual.respuestas?.[id] || "").trim()).length < 2)
return alert("Necesitamos al menos dos respuestas para preparar un debate.");
const prompt = "Actúa como coordinador de un equipo de inteligencias artificiales.\n\nPROYECTO: " +
proyectoActual.nombre + "\n\nINSTRUCCIÓN ORIGINAL:\n" + proyectoActual.instruccion +
"\n\nRESPUESTAS:\n" + partes.join("\n\n") +
"\n\nCompara las propuestas, identifica coincidencias y contradicciones, cuestiona errores y presenta una síntesis fundamentada.";
const panel = document.createElement("div"); panel.className = "ia";
const h = document.createElement("h3"); h.textContent = "Instrucción para el debate conjunto";
const area = document.createElement("textarea"); area.value = prompt;
panel.append(h, area, crearBoton("Copiar instrucción del debate", () => copiar(prompt)));
const coord = IA.find(x => x.id === proyectoActual.coordinador);
if (coord) panel.appendChild(crearBoton("Abrir coordinador: " + coord.nombre, () => abrirUrl(coord.url), "secundario"));
document.getElementById("resultadosProyecto").appendChild(panel);
panel.scrollIntoView({behavior:"smooth"});
};


function renderHistorialProyecto() {
  const cont = document.getElementById("historialProyecto");
  cont.replaceChildren();

  if (!proyectoActual || !proyectoActual.rondas.length) return;

  const h = document.createElement("h3");
  h.textContent = "Historial de rondas (" + proyectoActual.rondas.length + ")";
  cont.appendChild(h);

  proyectoActual.rondas.slice().reverse().forEach((r, i) => {
    const d = document.createElement("div");
    d.className = "consulta-tarjeta";

    const titulo = document.createElement("strong");
    titulo.textContent = "Ronda " + (proyectoActual.rondas.length - i);

    const fecha = document.createElement("p");
    fecha.textContent = new Date(r.fecha).toLocaleString();

    const tarea = document.createElement("p");
    tarea.textContent = r.instruccion;

    const boton = crearBoton("Ver respuestas de esta ronda", () => {
      const detalle = d.querySelector(".detalle-ronda");
      const oculto = detalle.classList.toggle("oculto");
      boton.textContent = oculto
        ? "Ver respuestas de esta ronda"
        : "Ocultar respuestas";
    }, "secundario");

    const recuperar = crearBoton("Recuperar esta ronda", () => {
      if (!confirm("¿Recuperar esta ronda? El trabajo actual de los cuadros será reemplazado, pero la ronda guardada permanecerá intacta.")) return;

      proyectoActual.instruccion = r.instruccion || "";
      proyectoActual.participantes = [...(r.participantes || Object.keys(r.respuestas || {}))];
      proyectoActual.roles = {...(r.roles || {})};
      proyectoActual.coordinador = r.coordinador || "";
      proyectoActual.respuestas = {...(r.respuestas || {})};

      document.getElementById("instruccionProyecto").value = proyectoActual.instruccion;

      construirOpcionesEquipo(
        document.getElementById("equipoProyecto"),
        proyectoActual.participantes,
        proyectoActual.roles
      );

      llenarCoordinadores(
        document.getElementById("coordinadorProyecto"),
        proyectoActual.participantes,
        proyectoActual.coordinador
      );

      proyectoActual.actualizado = Date.now();
      guardarProyectos();

      renderRespuestasProyecto();
      renderHistorialProyecto();

      alert("Ronda recuperada. Sus respuestas ya están en los cuadros de trabajo.");
    }, "secundario");

    const detalle = document.createElement("div");
    detalle.className = "detalle-ronda oculto";

    const respuestas = r.respuestas || {};

    Object.keys(respuestas).forEach(id => {
      const ia = IA.find(x => x.id === id);

      const nombre = document.createElement("h4");
      nombre.textContent = ia ? ia.nombre : id;

      const texto = document.createElement("textarea");
      texto.value = respuestas[id] || "";
      texto.readOnly = true;
      texto.rows = 8;

      detalle.append(nombre, texto);
    });

    d.append(titulo, fecha, tarea, boton, recuperar, detalle);
    cont.appendChild(d);
  });
}

    const detalle = document.createElement("div");
    detalle.className = "detalle-ronda oculto";

    const respuestas = r.respuestas || {};

    Object.keys(respuestas).forEach(id => {
      const ia = IA.find(x => x.id === id);

      const nombre = document.createElement("h4");
      nombre.textContent = ia ? ia.nombre : id;

      const texto = document.createElement("textarea");
      texto.value = respuestas[id] || "";
      texto.readOnly = true;
      texto.rows = 8;

      detalle.append(nombre, texto);
    });

    d.append(titulo, fecha, tarea, boton, detalle);
    cont.appendChild(d);
  });
}

document.getElementById("exportarProyecto").onclick = () => {
if (!proyectoActual) return;
sincronizarProyecto();
const blob = new Blob([JSON.stringify({formato:"mesa-multiia-proyecto-v1", proyecto:proyectoActual},null,2)], {type:"application/json"});
const url = URL.createObjectURL(blob); const a = document.createElement("a");
a.href = url; a.download = (proyectoActual.nombre || "proyecto").replace(/[^a-z0-9-]/gi,"") + ".json";
a.click(); URL.revokeObjectURL(url);
};
document.getElementById("importarProyecto").onclick = () => document.getElementById("archivoImportar").click();
document.getElementById("archivoImportar").addEventListener("change", async e => {
const file = e.target.files[0]; if (!file) return;
try {
const data = JSON.parse(await file.text());
const p = data.proyecto || data;
if (!p.nombre || !Array.isArray(p.rondas) || !p.id) throw new Error("Formato no reconocido");
const existente = proyectos.findIndex(x => x.id === p.id);
if (existente >= 0) p.id = idNuevo();
proyectos.push(p); guardarProyectos(); renderListaProyectos(); abrirProyecto(p.id);
alert("Proyecto importado correctamente.");
} catch (_) { alert("No se pudo importar. Selecciona un respaldo JSON de Mesa Multi-IA."); }
e.target.value = "";
});

function renderEquipoConsulta() {
construirOpcionesEquipo(document.getElementById("equipoConsulta"), IA.map(x => x.id));
actualizarCoordinadorConsulta();
}
function actualizarCoordinadorConsulta() {
llenarCoordinadores(document.getElementById("coordinadorConsulta"),
participantesSeleccionados(document.getElementById("equipoConsulta")));
}
document.getElementById("equipoConsulta").addEventListener("change", actualizarCoordinadorConsulta);
document.getElementById("prepararConsulta").onclick = () => {
const pregunta = document.getElementById("preguntaRapida").value.trim();
const cont = document.getElementById("resultadosConsulta"); cont.replaceChildren();
const ids = participantesSeleccionados(document.getElementById("equipoConsulta"));
if (!pregunta) return alert("Escribe una pregunta.");
if (!ids.length) return alert("Selecciona al menos una IA.");
const tipo = document.getElementById("modoConsultaTipo").value;
const roles = obtenerRoles(document.getElementById("equipoConsulta"));
consultaActual = {id:idNuevo(), pregunta, tipo, participantes:ids, roles, coordinador:document.getElementById("coordinadorConsulta").value, respuestas:{}};
ids.forEach(id => {
const ia = IA.find(x => x.id === id); const rol = roles[id] || "Investigador";
const prompt = promptBase(pregunta, rol, tipo);
const bloque = document.createElement("div"); bloque.className = "ia";
const h = document.createElement("h3"); h.textContent = ia.nombre + " — " + rol;
const area = document.createElement("textarea"); area.placeholder = "Pega aquí la respuesta de " + ia.nombre;
area.addEventListener("input", () => { consultaActual.respuestas[id] = area.value; });
bloque.append(h,crearBoton("Copiar instrucción", () => copiar(prompt)),crearBoton("Abrir " + ia.nombre, () => abrirUrl(ia.url),"secundario"),area);
cont.appendChild(bloque);
});
const nota = document.createElement("p"); nota.textContent = "La consulta no crea un proyecto. Puedes guardar una copia en el historial si quieres conservarla.";
cont.prepend(nota);
};
document.getElementById("guardarConsulta").onclick = () => {
if (!consultaActual) return alert("Primero prepara una consulta.");
const campos = document.querySelectorAll("#resultadosConsulta .ia textarea");
consultaActual.participantes.forEach((id,i) => {
if (campos[i]) consultaActual.respuestas[id] = campos[i].value;
});
consultas.unshift({...consultaActual, fecha:new Date().toISOString()});
guardarConsultas(); renderHistorialConsultas();
alert("Consulta guardada en el historial rápido.");
};
function renderHistorialConsultas() {
const cont = document.getElementById("historialConsultas"); cont.replaceChildren();
if (!consultas.length) return;
const h = document.createElement("h3"); h.textContent = "Historial de consultas guardadas";
cont.appendChild(h);
consultas.slice(0,20).forEach(c => {
const d = document.createElement("div"); d.className = "consulta-tarjeta";
const q = document.createElement("p"); q.textContent = c.pregunta;
const f = document.createElement("small"); f.textContent = new Date(c.fecha).toLocaleString();
const b = crearBoton("Ver respuestas guardadas", () => {
const resumen = (c.participantes || []).map(id => {
const ia = IA.find(x => x.id === id);
return (ia ? ia.nombre : id) + ":\n" + (c.respuestas?.[id] || "Sin respuesta guardada");
}).join("\n\n");
alert("Pregunta:\n" + c.pregunta + "\n\n" + resumen);
}, "secundario");
d.append(q,f,b); cont.appendChild(d);
});
}
document.getElementById("estadoProyecto").addEventListener("change", sincronizarProyecto);
renderListaProyectos();
renderEquipoConsulta();
renderHistorialConsultas();
// Las claves antiguas mesa_<proyecto><ia> y mesa_ronda<proyecto> no se borran.
// Se conservan intactas para una migración posterior y para proteger el trabajo previo.
