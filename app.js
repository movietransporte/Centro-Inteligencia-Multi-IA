
const instruccion = document.getElementById("instruccion");
const nombreProyecto = document.getElementById("nombreProyecto");
const respuestas = document.getElementById("respuestas");
const enviar = document.getElementById("enviar");

enviar.addEventListener("click", function () {
  const texto = instruccion.value.trim();
  const proyecto = nombreProyecto.value.trim();

  if (!texto) {
    alert("Escribe primero una instrucción.");
    return;
  }

  const contenido = `
    <h3>${proyecto || "Proyecto sin nombre"}</h3>
    <p>${texto}</p>
    <p>Instrucción preparada para distribuir al equipo.</p>
  `;

  respuestas.innerHTML = contenido;
  instruccion.value = "";
});
