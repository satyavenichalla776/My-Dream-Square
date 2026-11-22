const $ = (sel) => document.querySelector(sel);

function show(view) {
  $("#login-view").hidden = view !== "login";
  $("#dashboard-view").hidden = view !== "dashboard";
  if (view === "dashboard") loadProperties();
}

async function checkLogin() {
  const res = await fetch("/api/admin/me");
  show(res.ok ? "dashboard" : "login");
}

$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#login-error").textContent = "";

  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: $("#password").value })
  });

  if (res.ok) {
    $("#password").value = "";
    show("dashboard");
  } else {
    const data = await res.json();
    $("#login-error").textContent = data.error || "Login failed";
  }
});

$("#logout-btn").addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST" });
  show("login");
});

const STATUS_TEXT = { available: "Available", booked: "Booked", sold_out: "Sold out" };

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

async function loadProperties() {
  $("#list-error").textContent = "";
  const res = await fetch("/api/admin/properties");
  if (res.status === 401) return show("login");
  if (!res.ok) {
    $("#list-error").textContent = "Could not load properties.";
    return;
  }
  const rows = await res.json();
  allRows = rows;
  $("#property-list").innerHTML = rows.map((p) => `
    <li>
      <div>
        <strong>${escapeHtml(p.title)}</strong>
        <div class="meta">${escapeHtml(p.location)} | ${escapeHtml(p.price_label)} | ${STATUS_TEXT[p.status]}${p.is_active ? "" : " | Hidden"}</div>
      </div>
      <span>
        <button class="btn btn-small" data-edit="${p.id}">Edit</button>
        <button class="btn btn-ghost btn-small" data-delete="${p.id}">Delete</button>
      </span>
    </li>`).join("");
}

$("#property-list").addEventListener("click", async (e) => {
  const id = e.target.dataset.delete;
  if (!id) return;
  if (!confirm("Delete this property? This cannot be undone.")) return;

  const res = await fetch(`/api/admin/properties/${id}`, { method: "DELETE" });
  if (res.ok) loadProperties();
  else $("#list-error").textContent = "Could not delete. Try again.";
});

let allRows = [];

function resetForm() {
  $("#property-form").reset();
  $("#p-id").value = "";
  $("#form-title").textContent = "Add a property";
  $("#save-btn").textContent = "Add property";
  $("#cancel-edit").hidden = true;
  $("#form-error").textContent = "";
  currentPhotos = [];
  renderPhotos();
}

function fillForm(p) {
  $("#p-id").value = p.id;
  $("#p-title").value = p.title;
  $("#p-location").value = p.location;
  $("#p-type").value = p.type;
  $("#p-price-label").value = p.price_label;
  $("#p-price-value").value = p.price_value;
  $("#p-size").value = p.size_label;
  $("#p-status").value = p.status;
  $("#p-approval").value = p.approval || "";
  $("#p-rera").value = p.rera_no || "";
  $("#p-amenities").value = (p.amenities || []).join(", ");
  $("#p-map").value = p.map_query || "";
  $("#p-active").checked = p.is_active;
  $("#form-title").textContent = "Edit: " + p.title;
  $("#save-btn").textContent = "Save changes";
  $("#cancel-edit").hidden = false;
  $("#form-error").textContent = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
  currentPhotos = [...(p.photo_paths || [])];
  renderPhotos();
}

$("#property-list").addEventListener("click", (e) => {
  const id = e.target.dataset.edit;
  if (!id) return;
  const p = allRows.find((row) => row.id === id);
  if (p) fillForm(p);
});

$("#cancel-edit").addEventListener("click", resetForm);

$("#property-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = $("#p-id").value;
  const body = {
    title: $("#p-title").value,
    location: $("#p-location").value,
    type: $("#p-type").value,
    price_label: $("#p-price-label").value,
    price_value: Number($("#p-price-value").value),
    size_label: $("#p-size").value,
    status: $("#p-status").value,
    approval: $("#p-approval").value,
    rera_no: $("#p-rera").value,
    amenities: $("#p-amenities").value.split(",").map((a) => a.trim()).filter(Boolean),
    map_query: $("#p-map").value,
    is_active: $("#p-active").checked,
    photo_paths: currentPhotos
  };

  const res = await fetch(id ? `/api/admin/properties/${id}` : "/api/admin/properties", {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (res.ok) {
    resetForm();
    loadProperties();
  } else if (res.status === 401) {
    show("login");
  } else {
    const data = await res.json();
    $("#form-error").textContent = data.error || "Could not save.";
  }
});

let currentPhotos = [];

function renderPhotos() {
  $("#photo-list").innerHTML = currentPhotos.map((url, i) => `
    <figure>
      <img src="${escapeHtml(url)}" alt="Photo ${i + 1}">
      <button type="button" data-remove-photo="${i}" aria-label="Remove photo">×</button>
    </figure>`).join("");
}

$("#p-photo").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  $("#photo-status").textContent = "Uploading…";

  const formData = new FormData();
  formData.append("photo", file);
  const res = await fetch("/api/admin/upload-photo", { method: "POST", body: formData });
  const data = await res.json();

  if (res.ok) {
    currentPhotos.push(data.url);
    renderPhotos();
    $("#photo-status").textContent = "Uploaded. Click Add property / Save changes to keep it.";
  } else {
    $("#photo-status").textContent = data.error || "Upload failed.";
  }
  e.target.value = "";
});

$("#photo-list").addEventListener("click", (e) => {
  const i = e.target.dataset.removePhoto;
  if (i === undefined) return;
  currentPhotos.splice(Number(i), 1);
  renderPhotos();
});

checkLogin();