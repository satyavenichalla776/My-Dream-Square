// =========================================================
// My Dream Square — storefront logic
// Week 2: works with sample data. In Week 3 we replace
// SAMPLE_PROPERTIES with data from GET /api/properties.
// =========================================================

const WHATSAPP_NUMBER = "917416318299"; // real WhatsApp number (country code, no +)
const SAMPLE_PROPERTIES = [
  {
    id: "p1", title: "Green Valley Open Plots", location: "Shamshabad", type: "open_plot",
    priceLabel: "₹48 Lakhs", priceValue: 4800000, sizeLabel: "200 sq yd", status: "available",
    approval: "HMDA & TG RERA approved (sample)", reraNo: "Sample RERA No.",
    amenities: ["Gated layout", "40 ft BT roads", "Underground drainage", "Avenue plantation", "12 km to RGI Airport"],
    mapQuery: "Shamshabad, Hyderabad", image: "", photoPaths: []
  },
  {
    id: "p2", title: "Lake View Villas", location: "Gachibowli", type: "villa",
    priceLabel: "₹2.8 Cr", priceValue: 28000000, sizeLabel: "2400 sq ft, 3 BHK", status: "available",
    approval: "TG RERA approved (sample)", reraNo: "Sample RERA No.",
    amenities: ["Clubhouse", "Swimming pool", "24/7 security", "Power backup", "Near financial district"],
    mapQuery: "Gachibowli, Hyderabad", image: "", photoPaths: []
  },
  {
    id: "p3", title: "Mokila Meadows", location: "Mokila", type: "open_plot",
    priceLabel: "₹60 Lakhs", priceValue: 6000000, sizeLabel: "250 sq yd", status: "sold_out",
    approval: "HMDA approved (sample)", reraNo: "Sample RERA No.",
    amenities: ["Gated layout", "Children's park", "Water connection", "Street lights"],
    mapQuery: "Mokila, Hyderabad", image: "", photoPaths: []
  },
  {
    id: "p4", title: "Kollur Gardens", location: "Kollur", type: "open_plot",
    priceLabel: "₹35 Lakhs", priceValue: 3500000, sizeLabel: "167 sq yd", status: "available",
    approval: "HMDA approved (sample)", reraNo: "Sample RERA No.",
    amenities: ["Close to ORR exit", "30 ft roads", "Compound wall", "Overhead tank"],
    mapQuery: "Kollur, Hyderabad", image: "", photoPaths: []
  },
  {
    id: "p5", title: "Shankarpally Courtyard Villas", location: "Shankarpally", type: "villa",
    priceLabel: "₹1.2 Cr", priceValue: 12000000, sizeLabel: "1800 sq ft, 3 BHK", status: "booked",
    approval: "TG RERA approved (sample)", reraNo: "Sample RERA No.",
    amenities: ["Private garden", "Covered parking", "Rainwater harvesting", "Gated community"],
    mapQuery: "Shankarpally, Hyderabad", image: "", photoPaths: []
  },
  {
    id: "p6", title: "Adibatla Sunrise Layout", location: "Adibatla", type: "open_plot",
    priceLabel: "₹29 Lakhs", priceValue: 2900000, sizeLabel: "150 sq yd", status: "available",
    approval: "HMDA approved (sample)", reraNo: "Sample RERA No.",
    amenities: ["Near aerospace SEZ", "Black-top roads", "Electricity lines", "Gated entrance"],
    mapQuery: "Adibatla, Hyderabad", image: "", photoPaths: []
  }
];

const STATUS_TEXT = { available: "Available", booked: "Booked", sold_out: "Sold out" };
const TYPE_TEXT = { open_plot: "Open plot", villa: "Villa" };

let properties = [];

// ---------- Helpers ----------
const $ = (sel) => document.querySelector(sel);

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function shareLink(p) {
  const msg = `${p.title}, ${p.location} — ${p.priceLabel}, ${p.sizeLabel}. See it on My Dream Square: ${location.href.split("#")[0]}#listings`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

// Simple drawings shown until real photos are added (set "image" in the data)
function plotVisual() {
  let cells = "";
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 6; c++) {
      const x = 14 + c * 46, y = 22 + r * 46 + (r > 0 ? 18 : 0);
      const tint = (r * 6 + c) % 5 === 0 ? "#fbf0d4" : "#ffffff";
      cells += `<rect x="${x}" y="${y}" width="40" height="40" rx="2" fill="${tint}" stroke="#2f6b4f" stroke-width="1.2"/>`;
    }
  }
  return `<svg viewBox="0 0 300 188" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="300" height="188" fill="#e3eee6"/>
    <rect y="66" width="300" height="12" fill="#cbd6cc"/>
    ${cells}
  </svg>`;
}
function villaVisual() {
  return `<svg viewBox="0 0 300 188" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="300" height="188" fill="#e3eee6"/>
    <rect y="150" width="300" height="38" fill="#cbd6cc"/>
    <g fill="#ffffff" stroke="#2f6b4f" stroke-width="1.6">
      <rect x="40" y="70" width="100" height="80"/>
      <rect x="140" y="92" width="120" height="58"/>
      <path d="M32 72 L90 40 L148 72 Z" fill="#fbf0d4"/>
      <path d="M134 94 L200 66 L268 94 Z" fill="#fbf0d4"/>
      <rect x="78" y="112" width="24" height="38" fill="#e3eee6"/>
      <rect x="56" y="88" width="18" height="16"/><rect x="108" y="88" width="18" height="16"/>
      <rect x="160" y="108" width="28" height="18"/><rect x="212" y="108" width="28" height="18"/>
    </g>
  </svg>`;
}

// ---------- Rendering ----------
const PAGE_SIZE = 6;          // how many cards to show at a time
let visibleCount = PAGE_SIZE; // how many cards are shown right now
let lastList = [];            // the list we are showing (all, or filtered)
function renderCards(list, reset = true) {
  if (reset) visibleCount = PAGE_SIZE;
  lastList = list;
  const grid = $("#property-grid");
  grid.innerHTML = list.slice(0, visibleCount).map((p) => {
    const sold = p.status === "sold_out";
    const visual = p.image
      ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" loading="lazy">`
      : (p.type === "villa" ? villaVisual() : plotVisual());
    return `
    <article class="property${sold ? " is-sold" : ""}" data-property-id="${p.id}">
      <div class="property-visual">
        ${visual}
        <span class="status ${p.status}">${STATUS_TEXT[p.status]}</span>
      </div>
      <div class="property-body">
        <p class="property-loc">${escapeHtml(p.location)}, ${TYPE_TEXT[p.type]}</p>
        <h3>${escapeHtml(p.title)}</h3>
        <p class="property-price"><strong>${escapeHtml(p.priceLabel)}</strong><span>${escapeHtml(p.sizeLabel)}</span></p>
        <p class="approval">${escapeHtml(p.approval)}</p>
        <div class="property-actions">
          <button class="btn" data-action="book" ${sold ? "disabled" : ""}>Book visit</button>
          <button class="btn btn-ghost" data-action="brochure">Brochure</button>
        </div>
        <div class="property-links">
          <button class="link-btn" data-action="details">View details and map</button>
          <a href="${shareLink(p)}" target="_blank" rel="noopener">Share on WhatsApp</a>
        </div>
      </div>
    </article>`;
  }).join("");

  $("#empty-state").hidden = list.length > 0;
  const open = list.filter((p) => p.status !== "sold_out").length;
  const shown = Math.min(visibleCount, list.length);
  $("#result-count").textContent = list.length
    ? `Showing ${shown} of ${list.length} ${list.length === 1 ? "property" : "properties"}, ${open} open for booking`
    : "";

  const remaining = list.length - shown;
  const moreBtn = $("#show-more");
  moreBtn.hidden = remaining <= 0;
  moreBtn.textContent = `Show more properties (${remaining} more)`;
}

function fillDropdowns() {
  const locations = [...new Set(properties.map((p) => p.location))].sort();
  $("#f-location").innerHTML = `<option value="all">All locations</option>` +
    locations.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join("");

  $("#v-property").innerHTML = `<option value="">Choose a property</option>` +
    properties.filter((p) => p.status !== "sold_out")
      .map((p) => `<option value="${p.id}">${escapeHtml(p.title)}, ${escapeHtml(p.location)} (${escapeHtml(p.priceLabel)})</option>`).join("");
}

// ---------- Filters ----------
function applyFilters() {
  const loc = $("#f-location").value;
  const budget = $("#f-budget").value;
  const type = $("#f-type").value;
  const [min, max] = budget === "all" ? [0, Infinity] : budget.split("-").map(Number);

  const list = properties.filter((p) =>
    (loc === "all" || p.location === loc) &&
    (type === "all" || p.type === type) &&
    p.priceValue >= min && p.priceValue < max
  );
  renderCards(list);
}

// ---------- Details dialog ----------
let currentDetail = null;
let galleryIndex = 0;
let galleryPhotos = [];

function renderGallery(photos, type) {
  galleryPhotos = photos;
  galleryIndex = 0;
  const main = $("#g-main");
  const thumbs = $("#g-thumbs");
  const counter = $("#g-counter");

  if (photos.length === 0) {
    main.innerHTML = type === "villa" ? villaVisual() : plotVisual();
    thumbs.innerHTML = "";
    counter.textContent = "";
    $("#g-prev").hidden = true;
    $("#g-next").hidden = true;
    return;
  }

  $("#g-prev").hidden = photos.length <= 1;
  $("#g-next").hidden = photos.length <= 1;

  function showSlide(i) {
    galleryIndex = i;
    main.innerHTML = `<img src="${escapeHtml(photos[i])}" alt="Photo ${i + 1}">`;
    counter.textContent = `${i + 1} / ${photos.length}`;
    $("#g-prev").disabled = i === 0;
    $("#g-next").disabled = i === photos.length - 1;
    thumbs.querySelectorAll("img").forEach((t, ti) => t.classList.toggle("active", ti === i));
  }

  thumbs.innerHTML = photos.map((url, i) =>
    `<img src="${escapeHtml(url)}" alt="Thumbnail ${i + 1}" data-slide="${i}">`
  ).join("");
  showSlide(0);

  thumbs.onclick = (e) => {
    if (e.target.dataset.slide !== undefined) showSlide(Number(e.target.dataset.slide));
  };
}

function galleryNav(dir) {
  const next = galleryIndex + dir;
  if (next >= 0 && next < galleryPhotos.length) {
    renderGallerySlide(next);
  }
}

function renderGallerySlide(i) {
  galleryIndex = i;
  $("#g-main").innerHTML = `<img src="${escapeHtml(galleryPhotos[i])}" alt="Photo ${i + 1}">`;
  $("#g-counter").textContent = `${i + 1} / ${galleryPhotos.length}`;
  $("#g-prev").disabled = i === 0;
  $("#g-next").disabled = i === galleryPhotos.length - 1;
  $("#g-thumbs").querySelectorAll("img").forEach((t, ti) => t.classList.toggle("active", ti === i));
}

function openDetails(p) {
  currentDetail = p;
  const photos = p.photoPaths || [];
  renderGallery(photos, p.type);
  $("#d-loc").textContent = `${p.location}, ${TYPE_TEXT[p.type]}`;
  $("#d-title").textContent = p.title;
  $("#d-price").textContent = p.priceLabel;
  const facts = [["Size", p.sizeLabel], ["Status", STATUS_TEXT[p.status]], ["Approval", p.approval], ["RERA number", p.reraNo]];
  $("#d-facts").innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join("");
  $("#d-amenities").innerHTML = p.amenities.map((a) => `<li>${escapeHtml(a)}</li>`).join("");
  $("#d-map").src = `https://maps.google.com/maps?q=${encodeURIComponent(p.mapQuery)}&z=13&output=embed`;
  $("#d-book").disabled = p.status === "sold_out";
  $("#details").showModal();
}

// ---------- Booking (site visit / brochure) ----------
let intent = "site_visit"; // or "brochure"

function startBooking(propertyId, action) {
  intent = action === "brochure" ? "brochure" : "site_visit";
  showStep("details");
  $("#v-property").value = propertyId;
  // Sold-out properties are not in the visit list, but brochures can still be requested
  if ($("#v-property").value !== propertyId) {
    const p = properties.find((x) => x.id === propertyId);
    const opt = new Option(`${p.title}, ${p.location} (brochure only)`, p.id);
    $("#v-property").add(opt);
    $("#v-property").value = propertyId;
  }
  $("#v-send").textContent = intent === "brochure" ? "Get brochure" : "Book my visit";
  $("#visit").scrollIntoView({ behavior: "smooth" });
  setTimeout(() => $("#v-name").focus({ preventScroll: true }), 500);
}

function showStep(name) {
  ["details", "done"].forEach((s) => { $(`#step-${s}`).hidden = s !== name; });
}

function updateSendButton() {
  $("#v-send").disabled = !$("#v-consent").checked;
}

async function handleSendOtp(e) {
  e.preventDefault();
  const name = $("#v-name").value.trim();
  const phone = $("#v-phone").value.trim();
  const prop = $("#v-property").value;
  const err = $("#v-error");

  if (name.length < 2) return (err.textContent = "Enter your name.");
  if (!/^[6-9]\d{9}$/.test(phone)) return (err.textContent = "Enter a valid 10-digit Indian mobile number.");
  if (!prop) return (err.textContent = "Choose a property.");
  if (!$("#v-consent").checked) return (err.textContent = "Tick the consent box to continue.");
  err.textContent = "";

  const btn = $("#v-send");
  btn.disabled = true;
  btn.textContent = "Sending…";

  try {
    const res = await fetch(API_BASE + "/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lead_type: intent,
        name,
        phone,
        property_id: prop,
        consent: true,
        turnstile_token: turnstileToken("visit")
      })
    });
    const data = await res.json();
    if (!res.ok) {
      err.textContent = data.error || "Could not send. Please try again.";
      return;
    }

    const p = properties.find((x) => x.id === prop);
    const first = name.split(" ")[0];
    $("#step-done h3").textContent = intent === "brochure" ? "Request received" : "Visit request received";
    $("#done-text").textContent = intent === "brochure"
      ? `Thanks, ${first}. We'll send the ${p.title} brochure to you on WhatsApp shortly.`
      : `Thanks, ${first}. Our team will call you today to fix a time to visit ${p.title}, ${p.location}.`;
    const waMsg = intent === "brochure"
      ? `Hi, I requested the brochure for ${p.title}, ${p.location}. Name: ${name}.`
      : `Hi, I booked a site visit for ${p.title}, ${p.location}. Name: ${name}.`;
    $("#wa-confirm").href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waMsg)}`;
    const link = $("#brochure-link");
    if (intent === "brochure" && data.brochureUrl) {
      link.href = data.brochureUrl;
      link.hidden = false;
      $("#done-text").textContent = `Thanks, ${first}. Your ${p.title} brochure is ready. The link works for 10 minutes.`;
    } else {
      link.hidden = true;
    }
    showStep("done");
  } catch {
    err.textContent = "Network problem. Check your internet and try again.";
  } finally {
    resetTurnstile("visit");
    btn.disabled = !$("#v-consent").checked;
    btn.textContent = intent === "brochure" ? "Get brochure" : "Book my visit";
  }
}

async function handleSell(e) {
  e.preventDefault();
  const err = $("#s-error");
  const form = e.target;
  const required = ["#s-name", "#s-phone", "#s-location", "#s-size"];
  if (required.some((id) => !$(id).value.trim())) return (err.textContent = "Fill in your name, mobile, location and size.");
  if (!/^[6-9]\d{9}$/.test($("#s-phone").value.trim())) return (err.textContent = "Enter a valid 10-digit Indian mobile number.");
  if (!$("#s-consent").checked) return (err.textContent = "Tick the consent box to continue.");
  err.textContent = "";

  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  btn.textContent = "Sending…";

  try {
    const res = await fetch(API_BASE + "/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lead_type: "sell",
        name: $("#s-name").value,
        phone: $("#s-phone").value,
        consent: true,
        turnstile_token: turnstileToken("sell"),
        seller_details: {
          location: $("#s-location").value,
          size: $("#s-size").value,
          price: $("#s-price").value,
          approval: $("#s-approval").value
        }
      })
    });
    const data = await res.json();
    if (!res.ok) {
      err.textContent = data.error || "Could not send. Please try again.";
      return;
    }
    $("#s-success").hidden = false;
    form.reset();
  } catch {
    err.textContent = "Network problem. Check your internet and try again.";
  } finally {
    resetTurnstile("sell");
    btn.disabled = false;
    btn.textContent = "Send property details";
  }
}

// ---------- Site plan (hero) ----------
function drawSitePlan() {
  const svg = $("#site-plan");
  const ns = "http://www.w3.org/2000/svg";
  // status pattern: a = available, b = booked, s = sold
  const rows = [
    "ssaabaas",
    "sasbaaas",
    "aasssaba",
    "abaaasaa"
  ];
  let html = `<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill="#ffffff"/><rect width="3" height="6" fill="#e4e7e4"/></pattern></defs>
    <rect class="road" x="0" y="128" width="420" height="26"/>
    <line class="road-line" x1="0" y1="141" x2="420" y2="141"/>
    <text class="road-label" x="8" y="124">40 ft road</text>
    <rect class="road" x="0" y="0" width="420" height="10"/>
    <rect class="road" x="0" y="290" width="420" height="10"/>`;

  const plotW = 46, plotH = 52, gap = 4, x0 = 8;
  let n = 1, available = 0;
  rows.forEach((row, r) => {
    const y = r < 2 ? 16 + r * (plotH + gap) - (r === 1 ? 0 : 0) : 160 + (r - 2) * (plotH + gap) + 6;
    [...row].forEach((code, c) => {
      const x = x0 + c * (plotW + gap);
      const status = code === "a" ? "available" : code === "b" ? "booked" : "sold";
      if (status === "available") available++;
      html += `<rect class="plot ${status}" x="${x}" y="${y}" width="${plotW}" height="${plotH}" rx="2"
                 tabindex="0" data-no="${n}" data-status="${status}" style="animation-delay:${n * 25}ms"/>
               <text class="plot-no ${status}" x="${x + plotW / 2}" y="${y + plotH / 2 + 4}">${n}</text>`;
      n++;
    });
  });
  svg.innerHTML = html;
  svg.setAttribute("viewBox", "0 0 408 300");
  $("#plan-available").textContent = available;

  const tip = $("#plan-tip");
  const sizes = [200, 200, 167, 240, 200, 250, 200, 183];
  const show = (el) => {
    svg.querySelectorAll(".plot.active").forEach((p) => p.classList.remove("active"));
    el.classList.add("active");
    const no = Number(el.dataset.no);
    const label = { available: "available", booked: "booked", sold: "sold" }[el.dataset.status];
    tip.textContent = `Plot ${no}: ${sizes[no % sizes.length]} sq yd, ${label}`;
  };
  svg.querySelectorAll(".plot").forEach((el) => {
    el.addEventListener("mouseenter", () => show(el));
    el.addEventListener("focus", () => show(el));
    el.addEventListener("click", () => show(el));
  });
}

// ---------- Events ----------
function wireEvents() {
  $("#search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    applyFilters();
    $("#listings").scrollIntoView({ behavior: "smooth" });
  });
  ["#f-location", "#f-budget", "#f-type"].forEach((id) => $(id).addEventListener("change", applyFilters));
  $("#show-more").addEventListener("click", () => {
    visibleCount += PAGE_SIZE;
    renderCards(lastList, false);
  });
  $("#reset-filters").addEventListener("click", () => {
    $("#search-form").reset();
    applyFilters();
  });

  document.querySelectorAll("[data-type-link]").forEach((a) =>
    a.addEventListener("click", () => {
      $("#f-type").value = a.dataset.typeLink;
      applyFilters();
      closeMenu();
    })
  );

  $("#property-grid").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const id = btn.closest(".property").dataset.propertyId;
    const p = properties.find((x) => x.id === id);
    if (btn.dataset.action === "details") openDetails(p);
    else startBooking(id, btn.dataset.action);
  });

  $("#g-prev").addEventListener("click", () => galleryNav(-1));
  $("#g-next").addEventListener("click", () => galleryNav(1));
  $("#d-close").addEventListener("click", () => $("#details").close());
  $("#details").addEventListener("click", (e) => { if (e.target.id === "details") $("#details").close(); });
  $("#d-book").addEventListener("click", () => { $("#details").close(); startBooking(currentDetail.id, "book"); });
  $("#d-brochure").addEventListener("click", () => { $("#details").close(); startBooking(currentDetail.id, "brochure"); });

  $("#v-consent").addEventListener("change", updateSendButton);
  $("#visit-form").addEventListener("submit", handleSendOtp);
  $("#v-phone").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, ""); });
  $("#s-phone").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, ""); });
  $("#v-again").addEventListener("click", () => {
    $("#visit-form").reset();
    intent = "site_visit";
    $("#v-send").textContent = "Book my visit";
    updateSendButton();
    showStep("details");
  });

  $("#sell-form").addEventListener("submit", handleSell);

  // Mobile menu
  const toggle = $(".menu-toggle");
  toggle.addEventListener("click", () => {
    const open = $("#main-nav").classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });
  $("#main-nav").addEventListener("click", (e) => { if (e.target.tagName === "A") closeMenu(); });

  const waText = encodeURIComponent("Hi, I'm interested in a property on My Dream Square.");
  $("#wa-float").href = `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`;
}

function closeMenu() {
  $("#main-nav").classList.remove("open");
  $(".menu-toggle").setAttribute("aria-expanded", "false");
}

// ---------- Start ----------
const IS_LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const API_URL = IS_LOCAL
  ? "http://localhost:3000/api/properties"
  : "/api/properties";

const API_BASE = IS_LOCAL ? "http://localhost:3000" : "";

const turnstileIds = {};

window.onTurnstileLoad = async function () {
  try {
    const res = await fetch(API_BASE + "/api/config");
    const { turnstileSiteKey } = await res.json();
    turnstileIds.visit = turnstile.render("#v-turnstile", { sitekey: turnstileSiteKey });
    turnstileIds.sell = turnstile.render("#s-turnstile", { sitekey: turnstileSiteKey });
  } catch (err) {
    console.warn("Security check could not load", err);
  }
};

function turnstileToken(form) {
  return window.turnstile ? turnstile.getResponse(turnstileIds[form]) : "";
}
function resetTurnstile(form) {
  if (window.turnstile && turnstileIds[form] !== undefined) turnstile.reset(turnstileIds[form]);
}

function fromDatabase(row) {
  return {
    id: row.id,
    title: row.title,
    location: row.location,
    type: row.type,
    priceLabel: row.price_label,
    priceValue: row.price_value,
    sizeLabel: row.size_label,
    status: row.status,
    approval: row.approval || "",
    reraNo: row.rera_no || "",
    amenities: row.amenities || [],
    mapQuery: row.map_query || row.location,
    image: (row.photo_paths && row.photo_paths[0]) || "",
    photoPaths: row.photo_paths || []
  };
}

async function loadProperties() {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error("Server error " + response.status);
    const rows = await response.json();
    return rows.map(fromDatabase);
  } catch (err) {
    console.warn("Could not reach the server, showing sample data.", err);
    return SAMPLE_PROPERTIES;
  }
}

// ---------- Sticky mobile CTA ----------
function wireMobileCTA() {
  const bar = $("#mobile-cta");
  if (!bar) return;
  const hero = $(".hero");
  const observer = new IntersectionObserver(([entry]) => {
    const show = !entry.isIntersecting;
    bar.hidden = !show;
    bar.setAttribute("aria-hidden", show ? "false" : "true");
  }, { threshold: 0 });
  observer.observe(hero);
}

// ---------- Stats counter animation ----------
function animateCounters() {
  const stats = document.querySelectorAll(".stat[data-count]");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      observer.unobserve(el);
      const target = Number(el.dataset.count);
      const numEl = el.querySelector(".stat-number");
      const suffix = target >= 100 ? "+" : "";
      const duration = 1200;
      const start = performance.now();
      function tick(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(target * eased);
        numEl.textContent = current + suffix;
        if (progress < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.3 });
  stats.forEach((s) => observer.observe(s));
}

// ---------- EMI calculator ----------
function formatINR(n) {
  const s = Math.round(n).toString();
  if (s.length <= 3) return "₹" + s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return "₹" + rest + "," + last3;
}

function calculateEMI() {
  const price = Number($("#emi-price").value.replace(/[^0-9]/g, "")) || 0;
  const downPct = Number($("#emi-down").value);
  const years = Number($("#emi-tenure").value);
  const rate = Number($("#emi-rate").value);

  $("#emi-down-val").textContent = downPct + "%";
  $("#emi-tenure-val").textContent = years + (years === 1 ? " year" : " years");
  $("#emi-rate-val").textContent = rate + "%";

  const loan = price * (1 - downPct / 100);
  const months = years * 12;
  const r = rate / 100 / 12;

  let emi = 0;
  if (r > 0 && months > 0 && loan > 0) {
    emi = loan * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
  }

  const totalPayable = emi * months;
  const totalInterest = totalPayable - loan;

  $("#emi-amount").textContent = formatINR(emi);
  $("#emi-loan").textContent = formatINR(loan);
  $("#emi-interest").textContent = formatINR(totalInterest);
  $("#emi-total").textContent = formatINR(totalPayable);
}

function wireEMI() {
  ["#emi-price", "#emi-down", "#emi-tenure", "#emi-rate"].forEach((id) => {
    $(id).addEventListener("input", calculateEMI);
  });
  calculateEMI();
}

async function init() {
  $("#result-count").textContent = "Loading properties…";
  const skeletonCard = `
    <article class="property skeleton" aria-hidden="true">
      <div class="sk sk-img"></div>
      <div class="sk sk-line short"></div>
      <div class="sk sk-line title"></div>
      <div class="sk sk-line"></div>
      <div class="sk sk-line short"></div>
    </article>`;
  $("#property-grid").innerHTML = skeletonCard.repeat(3);
  properties = await loadProperties();
  fillDropdowns();
  renderCards(properties);
  drawSitePlan();
  wireEvents();
  wireEMI();
  animateCounters();
  wireMobileCTA();
}
init();
