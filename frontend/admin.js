const $ = (sel) => document.querySelector(sel);

const STATUS_TEXT = { available: "Available", booked: "Booked", sold_out: "Sold out" };
const LEAD_TEXT = { site_visit: "Site visit", brochure: "Brochure", sell: "Wants to sell" };

let allRows = [];
let currentPhotos = [];
let currentBrochure = null;

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

// ---------- Views and tabs ----------
function show(view) {
  $("#login-view").hidden = view !== "login";
  $("#dashboard-view").hidden = view !== "dashboard";
  if (view === "dashboard") {
    loadLeads();
    loadProperties();
  }
}

function showTab(name) {
  document.querySelectorAll(".tab").forEach((t) => {
    t.setAttribute("aria-selected", t.dataset.tab === name ? "true" : "false");
  });
  $("#tab-leads").hidden = name !== "leads";
  $("#tab-properties").hidden = name !== "properties";
  $("#tab-add").hidden = name !== "add";
}

document.querySelector(".tabs").addEventListener("click", (e) => {
  const tab = e.target.closest(".tab");
  if (!tab) return;
  if (tab.dataset.tab === "add") resetForm();
  showTab(tab.dataset.tab);
});

// ---------- Login ----------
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

// ---------- Leads ----------
async function loadLeads() {
  $("#leads-error").textContent = "";
  const res = await fetch("/api/admin/leads");
  if (res.status === 401) return show("login");
  if (!res.ok) {
    $("#leads-error").textContent = "Could not load leads.";
    return;
  }
  const leads = await res.json();
  $("#leads-count").textContent = `(${leads.length})`;
  if (leads.length === 0) {
    $("#lead-list").innerHTML = "<li>No leads yet. New enquiries from the website will appear here.</li>";
    return;
  }
  $("#lead-list").innerHTML = leads.map((l) => {
    const what = l.lead_type === "sell"
      ? `${escapeHtml(l.seller_details?.location)} ${escapeHtml(l.seller_details?.size)} ${l.seller_details?.price ? "| " + escapeHtml(l.seller_details.price) : ""}`
      : escapeHtml(l.property_title || "Property removed");
    const when = new Date(l.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
    return `
    <li>
      <div>
        <div class="lead-top">
          <strong>${escapeHtml(l.name)}</strong>
          <span class="tag ${l.lead_type}">${LEAD_TEXT[l.lead_type]}</span>
        </div>
        <div class="meta">${what} | ${when}</div>
      </div>
      <a class="btn btn-ghost btn-small" href="tel:+91${escapeHtml(l.phone)}">Call +91 ${escapeHtml(l.phone)}</a>
    </li>`;
  }).join("");
}

// ---------- Properties ----------
async function loadProperties() {
  $("#list-error").textContent = "";
  const res = await fetch("/api/admin/properties");
  if (res.status === 401) return show("login");
  if (!res.ok) {
    $("#list-error").textContent = "Could not load properties.";
    return;
  }
  allRows = await res.json();
  $("#props-count").textContent = `(${allRows.length})`;
  $("#property-list").innerHTML = allRows.map((p) => `
    <li>
      <div>
        <strong>${escapeHtml(p.title)}</strong>
        <div class="meta">${escapeHtml(p.location)} | ${escapeHtml(p.price_label)} | ${STATUS_TEXT[p.status]}${p.is_active ? "" : " | Hidden"}</div>
      </div>
      <span class="list-actions">
        <button class="btn btn-small" data-edit="${p.id}">Edit</button>
        <button class="btn btn-ghost btn-small" data-delete="${p.id}">Delete</button>
      </span>
    </li>`).join("");
}

$("#property-list").addEventListener("click", async (e) => {
  const editId = e.target.dataset.edit;
  const deleteId = e.target.dataset.delete;

  if (editId) {
    const p = allRows.find((row) => row.id === editId);
    if (p) {
      fillForm(p);
      showTab("add");
    }
    return;
  }

  if (deleteId) {
    if (!confirm("Delete this property? This cannot be undone.")) return;
    const res = await fetch(`/api/admin/properties/${deleteId}`, { method: "DELETE" });
    if (res.ok) loadProperties();
    else $("#list-error").textContent = "Could not delete. Try again.";
  }
});

// ---------- Add / edit form ----------
function resetForm() {
  $("#property-form").reset();
  $("#p-id").value = "";
  $("#form-title").textContent = "Add a property";
  $("#save-btn").textContent = "Add property";
  $("#add-tab").textContent = "Add property";
  $("#cancel-edit").hidden = true;
  $("#form-error").textContent = "";
  $("#photo-status").textContent = "";
  currentPhotos = [];
  currentBrochure = null;
  $("#brochure-status").textContent = "";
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
  $("#add-tab").textContent = "Editing";
  $("#cancel-edit").hidden = false;
  $("#form-error").textContent = "";
  $("#photo-status").textContent = "";
  currentPhotos = [...(p.photo_paths || [])];
  currentBrochure = p.brochure_path || null;
  $("#brochure-status").textContent = currentBrochure ? "Brochure attached ✓" : "No brochure yet.";
  renderPhotos();
}

$("#cancel-edit").addEventListener("click", () => {
  resetForm();
  showTab("properties");
});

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
    photo_paths: currentPhotos,
    brochure_path: currentBrochure
  };

  const res = await fetch(id ? `/api/admin/properties/${id}` : "/api/admin/properties", {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (res.ok) {
    resetForm();
    await loadProperties();
    showTab("properties");
  } else if (res.status === 401) {
    show("login");
  } else {
    const data = await res.json();
    $("#form-error").textContent = data.error || "Could not save.";
  }
});

// ---------- Photos ----------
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
 
// ---------- Brochure ----------
$("#p-brochure").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  $("#brochure-status").textContent = "Uploading…";
  const formData = new FormData();
  formData.append("brochure", file);
  const res = await fetch("/api/admin/upload-brochure", { method: "POST", body: formData });
  const data = await res.json();
  if (res.ok) {
    currentBrochure = data.path;
    $("#brochure-status").textContent = "Uploaded. Click Add property / Save changes to keep it.";
  } else {
    $("#brochure-status").textContent = data.error || "Upload failed.";
  }
  e.target.value = "";
});

checkLogin();