const $ = (selector, parent = document) => parent.querySelector(selector);
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const pad = (number) => String(number).padStart(2, "0");
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parseDate = (value) => new Date(`${value}T12:00:00`);
const offsetDate = (days) => {
  const date = new Date(); date.setDate(date.getDate() + days); return dateKey(date);
};
const format = (date, options) => new Intl.DateTimeFormat("es-ES", options).format(date);
const shortDate = (value) => value === offsetDate(0) ? "Hoy" : value === offsetDate(1) ? "Mañana" : format(parseDate(value), { day: "numeric", month: "short" });
const categories = ["Trabajo", "Personal", "Familia", "Ocio"];
const views = ["Todas", "Hoy", "Próximas", "Completadas"];
const categoryClass = (value) => categories.includes(value) ? value.toLowerCase() : "trabajo";
const paths = {
  check: '<path d="m6 12 4 4 8-9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  calendar: '<path d="M7 3v3M17 3v3M4 9h16"/><rect x="4" y="5" width="16" height="16" rx="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
document.querySelectorAll("[data-icon]").forEach((element) => { element.innerHTML = icon(element.dataset.icon); });
// Replace the search placeholder with a direct icon for consistent positioning.
$(".search-symbol").outerHTML = icon("search");

function initialTasks() {
  return [
    { id: 1, title: "Preparar presentación del proyecto", description: "Revisar las métricas y preparar las diapositivas finales.", category: "Trabajo", date: offsetDate(0), time: "10:00", completed: false },
    { id: 2, title: "Comprar ingredientes para la cena", description: "Verduras, pasta fresca y algo para el postre.", category: "Familia", date: offsetDate(0), time: "18:30", completed: false },
    { id: 3, title: "Reservar entradas para el concierto", description: "", category: "Ocio", date: offsetDate(1), time: "12:00", completed: false },
    { id: 4, title: "Enviar informe mensual", description: "Informe de rendimiento del equipo.", category: "Trabajo", date: offsetDate(-1), time: "16:00", completed: true },
    { id: 5, title: "Llamar a mamá", description: "", category: "Familia", date: offsetDate(-2), time: "19:00", completed: true },
  ];
}
function loadTasks() {
  try {
    const saved = localStorage.getItem("taskflow-tasks");
    const tasks = saved ? JSON.parse(saved) : initialTasks();
    return Array.isArray(tasks) ? tasks : initialTasks();
  } catch { return initialTasks(); }
}
const state = { tasks: loadTasks(), filter: "Todas", category: null, selectedDate: null, search: "", month: new Date(), menu: null };
let form = null;
let picker = null;
let draft = "";
let pickerMonth = new Date();
let returnFocus = null;
function persist() {
  try {
    localStorage.setItem("taskflow-tasks", JSON.stringify(state.tasks));
    $("#storage-notice").hidden = true;
  } catch { $("#storage-notice").hidden = false; }
}
function matchesView(task, view) {
  if (view === "Hoy") return task.date === offsetDate(0);
  if (view === "Próximas") return task.date > offsetDate(0) && task.date <= offsetDate(2) && !task.completed;
  if (view === "Completadas") return task.completed;
  return true;
}
function statsHTML() {
  const completed = state.tasks.filter((task) => task.completed).length;
  const progress = state.tasks.length ? Math.round(completed / state.tasks.length * 100) : 0;
  return `<div class="stats"><div class="stats-heading"><h2>Ttu actividad</h2><p class="muted">Resumen de tareas</p></div>
    <div class="row between"><p class="muted">Completado</p><strong class="progress-number">${progress}%</strong></div>
    <div class="progress-track" role="progressbar" aria-label="Tareas completadas" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100"><div class="progress-fill" style="width:${progress}%"></div></div>
    <div class="stat-list">${[["Completadas", completed, "#6c4ab6"], ["Pendientes", state.tasks.length - completed, "#b38ad5"], ["Total", state.tasks.length, "#d9dae4"]].map(([label, count, color]) =>
      `<div class="row between"><span class="row muted"><span class="stat-dot" style="--dot:${color}"></span>${label}</span><strong>${count}</strong></div>`).join("")}</div></div>`;
}
function calendarHTML(month, selected, isPicker = false) {
  const year = month.getFullYear(), index = month.getMonth();
  const first = (new Date(year, index, 1).getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const monthLabel = format(month, { month: "long", year: "numeric" }).replace(" de ", " ");
  return `<div class="calendar-heading"><${isPicker ? "strong" : "h2"} class="month-title">${monthLabel}</${isPicker ? "strong" : "h2"}>
    <div class="row"><button type="button" class="icon-button" aria-label="Mes anterior" data-action="${isPicker ? "picker-month" : "month"}" data-value="-1">${icon("left")}</button><button type="button" class="icon-button" aria-label="Mes siguiente" data-action="${isPicker ? "picker-month" : "month"}" data-value="1">${icon("right")}</button></div></div>
    <div class="calendar-grid">${["L", "M", "X", "J", "V", "S", "D"].map((day) => `<span class="weekday">${day}</span>`).join("")}
    ${"<span></span>".repeat(first)}${Array.from({ length: days }, (_, i) => {
      const date = dateKey(new Date(year, index, i + 1));
      const hasTasks = !isPicker && state.tasks.some((task) => task.date === date);
      return `<button type="button" class="day ${date === selected ? "selected" : date === offsetDate(0) ? "today" : ""}" aria-pressed="${date === selected}" aria-label="${format(parseDate(date), { day: "numeric", month: "long", year: "numeric" })}${hasTasks ? ", con tareas" : ""}" data-action="${isPicker ? "pick-date" : "date"}" data-value="${date}">${i + 1}${hasTasks ? '<span class="task-indicator"></span>' : ""}</button>`;
    }).join("")}</div>${isPicker ? "" : '<p class="calendar-help">Selecciona un día para ver sus tareas. Doble clic para añadir una tarea.</p>'}`;
}
function taskHTML(task) {
  const id = escape(task.id);
  return `<article class="task ${task.completed ? "completed" : ""}">
    <button class="icon-button check-button" data-action="toggle" data-id="${id}" aria-pressed="${task.completed}" aria-label="${task.completed ? "Marcar como pendiente" : "Completar tarea"}"><span class="check-box">${icon("check")}</span></button>
    <div class="task-body"><div class="task-title"><h3>${escape(task.title)}</h3><button class="icon-button" data-action="menu" data-id="${id}" aria-label="Opciones de ${escape(task.title)}" aria-expanded="${state.menu === task.id}">${icon("more")}</button></div>
    ${task.description ? `<p class="task-description">${escape(task.description)}</p>` : ""}
    <div class="metadata"><span class="category ${categoryClass(task.category)}"><span class="dot"></span>${escape(task.category)}</span><span>${icon("calendar")}${escape(shortDate(task.date))}</span><span>${icon("clock")}${escape(task.time)}</span></div></div>
    ${state.menu === task.id ? `<div class="task-menu"><button data-action="edit" data-id="${id}">${icon("edit")}Editar</button><button class="danger" data-action="delete" data-id="${id}">${icon("trash")}Eliminar</button></div>` : ""}</article>`;
}
function render(keepCalendar = false) {
  const filtered = state.tasks.filter((task) => matchesView(task, state.filter)
    && (!state.category || task.category === state.category)
    && (!state.selectedDate || task.date === state.selectedDate)
    && task.title.toLowerCase().includes(state.search.toLowerCase()))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  $("#today-label").textContent = format(new Date(), { weekday: "long", day: "numeric", month: "long" });
  $("#desktop-stats").innerHTML = $("#mobile-stats").innerHTML = statsHTML();
  $("#views").innerHTML = views.map((view, index) => `<button class="nav-item ${state.filter === view && !state.category && !state.selectedDate ? "active" : ""}" data-action="view" data-value="${view}">${icon(["grid", "calendar", "clock", "check"][index])}<span>${view}</span><span class="count">${state.tasks.filter((task) => matchesView(task, view)).length}</span></button>`).join("");
  $("#categories").innerHTML = categories.map((category) => `<button class="nav-item ${categoryClass(category)} ${state.category === category ? "active" : ""}" data-action="category" data-value="${category}"><span class="dot"></span><span>${category}</span><span class="count">${state.tasks.filter((task) => task.category === category).length}</span></button>`).join("");
  $("#tasks-title").textContent = state.selectedDate ? `Tareas del ${shortDate(state.selectedDate)}` : state.filter === "Todas" ? "Mis tareas" : state.filter;
  $("#task-count").textContent = `${filtered.length} ${filtered.length === 1 ? "tarea" : "tareas"}`;
  $("#clear-filter").hidden = !state.selectedDate && !state.category;
  $("#clear-search").hidden = !state.search;
  $("#tasks").innerHTML = filtered.map(taskHTML).join("") || `<div class="empty"><div class="empty-icon">${icon("check")}</div><h3>Todo despejado</h3><p class="muted">No hay tareas para esta selección.</p></div>`;
  if (!keepCalendar) $("#calendar").innerHTML = calendarHTML(state.month, state.selectedDate);
  else $("#calendar").querySelectorAll('[data-action="date"]').forEach((button) => {
    const selected = button.dataset.value === state.selectedDate;
    button.classList.toggle("selected", selected);
    button.classList.toggle("today", !selected && button.dataset.value === offsetDate(0));
    button.setAttribute("aria-pressed", String(selected));
  });
}
function openModal(task, date) {
  returnFocus = document.activeElement;
  form = task ? { ...task } : { id: 0, title: "", description: "", category: "Trabajo", date: date || state.selectedDate || offsetDate(0), time: "09:00", completed: false };
  picker = null;
  $("#modal-root").innerHTML = `<div class="overlay"><form class="modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
    <div class="row between modal-heading"><div><h2 id="task-modal-title">${form.id ? "Editar tarea" : "Nueva tarea"}</h2><p class="muted">Añade los detalles para organizarte mejor.</p></div><button type="button" class="icon-button" data-action="close" aria-label="Cerrar formulario">${icon("close")}</button></div>
    <label class="field-label">Título<input name="title" class="field" required placeholder="¿Qué necesitas hacer?" value="${escape(form.title)}"></label>
    <label class="field-label">Descripción<textarea name="description" class="field" placeholder="Añade una nota opcional...">${escape(form.description)}</textarea></label>
    <div id="pickers"></div><div class="actions"><button type="button" class="secondary" data-action="close">Cancelar</button><button class="primary" id="save-task" type="submit">${form.id ? "Guardar cambios" : "Crear tarea"}</button></div></form></div>`;
  $("#root").inert = true;
  document.body.style.overflow = "hidden";
  renderPickers();
  $('[name="title"]').focus();
}
function closeModal() {
  $("#modal-root").innerHTML = "";
  $("#root").inert = false;
  document.body.style.overflow = "";
  form = null; picker = null;
  if (returnFocus?.isConnected) returnFocus.focus();
  else $(".mobile-create").offsetParent ? $(".mobile-create").focus() : $('.sidebar [data-action="create"]').focus();
}
function renderPickers() {
  const labels = { category: "Categoría", date: "Fecha", time: "Hora" };
  $("#pickers").innerHTML = Object.keys(labels).map((kind) => {
    const value = kind === "date" ? format(parseDate(form.date), { day: "numeric", month: "long", year: "numeric" }) : form[kind];
    return `<div class="picker"><p class="picker-label" id="${kind}-label">${labels[kind]}</p>
      <button type="button" id="${kind}-trigger" class="picker-trigger" data-action="picker" data-value="${kind}" aria-expanded="${picker === kind}" aria-controls="${kind}-panel" aria-labelledby="${kind}-label ${kind}-value">${icon({ category: "grid", date: "calendar", time: "clock" }[kind])}<span id="${kind}-value">${escape(value)}</span>${icon("right")}</button>
      ${picker === kind ? `<div class="picker-panel" id="${kind}-panel" role="group" aria-label="Elegir ${labels[kind].toLowerCase()}" tabindex="-1">${pickerContent(kind)}<div class="actions"><button type="button" class="secondary" data-action="cancel-picker">Cancelar</button><button type="button" class="primary" data-action="accept-picker">Aceptar</button></div></div>` : ""}</div>`;
  }).join("");
  $("#save-task").disabled = !!picker;
}
function pickerContent(kind) {
  if (kind === "category") return `<div class="category-options">${categories.map((category) => `<button type="button" class="category-option ${categoryClass(category)}" aria-pressed="${draft === category}" data-action="pick-category" data-value="${category}"><span class="dot"></span>${category}</button>`).join("")}</div>`;
  if (kind === "date") return calendarHTML(pickerMonth, draft, true);
  return `<div class="time-options">${["Hora", "Minutos"].map((label, index) => `<label>${label}<select size="4" aria-label="${label}" data-time-part="${index}">${Array.from({ length: index ? 60 : 24 }, (_, i) => `<option value="${pad(i)}" ${draft.split(":")[index] === pad(i) ? "selected" : ""}>${pad(i)}</option>`).join("")}</select></label>`).join("")}</div>`;
}
function finishPicker(accept) {
  const previous = picker;
  if (accept) form[picker] = draft;
  picker = null; renderPickers(); $(`#${previous}-trigger`).focus();
}
document.addEventListener("input", (event) => {
  if (event.target.id === "search") { state.search = event.target.value; render(); }
  if (form && ["title", "description"].includes(event.target.name)) form[event.target.name] = event.target.value;
});
document.addEventListener("change", (event) => {
  if (event.target.matches("[data-time-part]")) {
    const parts = draft.split(":"); parts[Number(event.target.dataset.timePart)] = event.target.value; draft = parts.join(":");
  }
});
document.addEventListener("click", (event) => {
  if (event.target.classList.contains("overlay")) { closeModal(); return; }
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const { action, value, id } = button.dataset;
  const task = state.tasks.find((item) => item.id === Number(id));
  if (action === "create" || action === "edit") { openModal(action === "edit" ? task : null); return; }
  if (action === "close") { closeModal(); return; }
  if (action === "picker") {
    picker = picker === value ? null : value;
    if (picker) { draft = form[picker]; if (picker === "date") pickerMonth = parseDate(draft); }
    renderPickers();
    $(picker ? `#${picker}-panel` : `#${value}-trigger`).focus(); return;
  }
  if (action === "accept-picker" || action === "cancel-picker") { finishPicker(action === "accept-picker"); return; }
  if (action === "pick-category" || action === "pick-date") {
    draft = value; renderPickers();
    $(`.picker-panel [data-value="${value}"]`)?.focus(); return;
  }
  if (action === "picker-month") {
    pickerMonth = new Date(pickerMonth.getFullYear(), pickerMonth.getMonth() + Number(value), 1);
    renderPickers(); $(`.picker-panel [data-value="${value}"]`).focus(); return;
  }
  if (action === "clear-search") {
    state.search = ""; $("#search").value = ""; state.filter = "Todas"; state.category = null; state.selectedDate = null;
  }
  if (action === "view") { state.filter = value; state.category = null; state.selectedDate = null; }
  if (action === "category") { state.category = state.category === value ? null : value; state.selectedDate = null; }
  if (action === "clear-filter") { state.category = null; state.selectedDate = null; }
  if (action === "month") state.month = new Date(state.month.getFullYear(), state.month.getMonth() + Number(value), 1);
  if (action === "date") { state.selectedDate = value; state.category = null; }
  if (action === "menu") state.menu = state.menu === task?.id ? null : task?.id;
  if (action === "toggle" && task) { task.completed = !task.completed; persist(); }
  if (action === "delete") { state.tasks = state.tasks.filter((item) => item.id !== Number(id)); state.menu = null; persist(); }
  render(action === "date");
  if (action === "clear-search") $("#search").focus();
  else {
    const candidate = [...document.querySelectorAll("button[data-action]")].find((item) => item.dataset.action === action && item.dataset.id === id && item.dataset.value === value);
    candidate?.focus({ preventScroll: true });
  }
});
document.addEventListener("dblclick", (event) => {
  const button = event.target.closest('[data-action="date"]');
  if (button) openModal(null, button.dataset.value);
});
document.addEventListener("submit", (event) => {
  if (!event.target.matches(".modal")) return;
  event.preventDefault();
  if (picker || !form.title.trim()) return;
  const saved = { ...form, title: form.title.trim(), id: form.id || Date.now() };
  state.tasks = form.id ? state.tasks.map((task) => task.id === form.id ? saved : task) : [...state.tasks, saved];
  persist(); render(); closeModal();
});
document.addEventListener("keydown", (event) => {
  if (!form) return;
  if (event.key === "Escape") { event.preventDefault(); picker ? finishPicker(false) : closeModal(); }
  if (event.key === "Tab") {
    const controls = [...$(".modal").querySelectorAll("button:not(:disabled), input, textarea, select")];
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});
render();
persist();
