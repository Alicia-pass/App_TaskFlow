const STORAGE_KEY = "taskflow-tasks";
const find = (selector, root = document) => root.querySelector(selector);
const taskTemplate = find("#task-template");
const formTemplate = find("#task-form-template");
find("#form-host").append(formTemplate.content.cloneNode(true));

let tasks = loadTasks();
let storageAvailable = true;
let statusMessage = "";
let currentFilter = "all";

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

    if (!Array.isArray(saved)) return [];

    return saved
      .filter((task) => task && typeof task.title === "string")
      .map((task) => ({
        ...task,
        id: task.id ?? crypto.randomUUID(),
        description: typeof task.description === "string" ? task.description : "",
        completed: Boolean(task.completed),
      }));
  } catch {
    return [];
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    storageAvailable = true;
  } catch { storageAvailable = false; }
}

function renderStatistics() {
  const completed = tasks.filter((task) => task.completed).length;
  find("#total").textContent = tasks.length;
  find("#pending").textContent = tasks.length - completed;
  find("#completed").textContent = completed;
  find("#task-count").textContent = `${tasks.length} ${tasks.length === 1 ? "tarea" : "tareas"}`;
}

function renderTasks() 
{
  const fragment = document.createDocumentFragment();
  const filteredTasks = tasks.filter((task) => {
    if (currentFilter === "pending") return !task.completed;
    if (currentFilter === "completed") return task.completed;
    return true;
  });
  filteredTasks.forEach((task) => {
    const clone = taskTemplate.content.cloneNode(true);
    const item = find(".task-item", clone);
    item.dataset.id = String(task.id);
    item.classList.toggle("is-completed", task.completed);
    find(".task-title", clone).textContent = task.title;
    const description = find(".task-description", clone);
    description.textContent = task.description;
    description.hidden = !task.description;
    const checkbox = find('input[type="checkbox"]', clone);
    checkbox.checked = task.completed;
    find(".checkbox-label", clone).textContent = `${task.completed ? "Marcar como pendiente" : "Completar"}: ${task.title}`;
    find(".delete-task", clone).setAttribute("aria-label", `Eliminar: ${task.title}`);
    fragment.append(clone);
  });
  find("#tasks").replaceChildren(fragment);
  find("#empty").hidden = filteredTasks.length > 0;
  if (tasks.length > 0 && filteredTasks.length === 0) {
    find("#empty").textContent = currentFilter === "pending" ? "No hay tareas pendientes." : "No hay tareas completadas.";
  } else {
    find("#empty").textContent = "Todavía no tienes tareas.\nAñade tu primera tarea.";
  }
}

function renderStatus() {
  const status = find("#status");
  status.classList.toggle("is-warning", !storageAvailable);
  status.textContent = storageAvailable ? statusMessage
    : "No se pueden guardar los cambios en este navegador. Solo se conservarán mientras la página siga abierta.";
}

function render() {
  renderStatistics();
  renderTasks();
  renderStatus();
}

function setFormOpen(open) {
  find("#form-host").hidden = !open;
  find("#new-task").setAttribute("aria-expanded", String(open));
  (open ? find("#task-title") : find("#new-task")).focus();
}

find("#new-task").addEventListener("click", () => {
  setFormOpen(find("#form-host").hidden);
});

find("#task-form").addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    find("#task-form").reset();
  }
});

find("#task-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const fields = new FormData(form);
  const title = String(fields.get("title") || "").trim();
  const titleInput = find("#task-title");
  if (!title) {
    titleInput.setCustomValidity("Escribe un título para la tarea.");
    titleInput.reportValidity();
    return;
  }
  titleInput.setCustomValidity("");
  tasks.push({
    id: crypto.randomUUID(),
    title,
    description: String(fields.get("description") || "").trim(),
    completed: false,
  });
  persist();
  form.reset();
  statusMessage = storageAvailable ? "Tarea añadida y guardada en este navegador." : "";
  render();
  setFormOpen(false);
});

find("#task-title").addEventListener("input", (event) => event.target.setCustomValidity(""));
find("#task-form").addEventListener("reset", () => {
  find("#task-title").setCustomValidity("");
  statusMessage = "";
  renderStatus();
  setFormOpen(false);
});

find("#tasks").addEventListener("change", (event) => {
  if (!event.target.matches('input[type="checkbox"]')) return;
  const id = event.target.closest(".task-item").dataset.id;
  const task = tasks.find((item) => String(item.id) === id);
  if (!task) return;
  task.completed = event.target.checked;
  persist();
  statusMessage = task.completed ? "Tarea completada." : "Tarea marcada como pendiente.";
  const item = event.target.closest(".task-item");
  item.classList.toggle("is-completed", task.completed);
  find(".checkbox-label", item).textContent = `${task.completed ? "Marcar como pendiente" : "Completar"}: ${task.title}`;
  renderStatistics();
  renderStatus();
  renderTasks();
});

find("#tasks").addEventListener("click", (event) => {
  const button = event.target.closest(".delete-task");
  if (!button) return;
  const item = button.closest(".task-item");
  const id = item.dataset.id;
  const nextId = (item.nextElementSibling || item.previousElementSibling)?.dataset.id;
  tasks = tasks.filter((task) => String(task.id) !== id);
  persist();
  statusMessage = "Tarea eliminada.";
  render();
  const nextItem = [...find("#tasks").children].find((node) => node.dataset.id === nextId);
  (nextItem ? find('input[type="checkbox"]', nextItem) : find("#new-task")).focus();
});
document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;

    document.querySelectorAll(".filter-button").forEach((item) => {
      item.setAttribute("aria-pressed", String(item === button));
    });

    render();
  });
});