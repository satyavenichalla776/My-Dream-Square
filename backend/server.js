require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");                          // NEW
const bcrypt = require("bcryptjs");                    // NEW
const jwt = require("jsonwebtoken");                   // NEW
const cookieParser = require("cookie-parser");         // NEW
const rateLimit = require("express-rate-limit");
const multer = require("multer");       // NEW
const { createClient } = require("@supabase/supabase-js");

const app = express();
app.set("trust proxy", 1);                             // NEW
const ALLOWED_ORIGINS = [
  "https://my-dream-square-frontend.vercel.app",
  "http://localhost:3000"
];
app.use(cors({ origin: ALLOWED_ORIGINS, credentials: true }));
app.use(express.json());
app.use(cookieParser());                               // NEW
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set("X-Frame-Options", "DENY");
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// NEW: on your laptop, also serve the website from this server
app.use(express.static(path.join(__dirname, "..", "frontend")));

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);

const IS_PRODUCTION = process.env.NODE_ENV === "production";  // NEW
const COOKIE_NAME = "mds_admin";                               // NEW

// ---------- Public route ----------
app.get("/api/properties", async (req, res) => {
  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  if (error) {
    console.error(error);
    return res.status(500).json({ error: "Could not load properties" });
  }
  res.json(data);
});

// ---------- NEW: Admin login ----------
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { error: "Too many login attempts. Try again in 15 minutes." }
});

app.post("/api/admin/login", loginLimiter, async (req, res) => {
  const password = (req.body && req.body.password) || "";
  const ok = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH || "");
  if (!ok) {
    return res.status(401).json({ error: "Wrong password" });
  }

  const token = jwt.sign({ role: "admin" }, process.env.JWT_SECRET, { expiresIn: "2h" });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: "strict",
    maxAge: 2 * 60 * 60 * 1000
  });
  res.json({ ok: true });
});

// NEW: the guard for admin-only routes
function requireAdmin(req, res, next) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: "Please log in" });
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }
}

app.get("/api/admin/me", requireAdmin, (req, res) => {
  res.json({ loggedIn: true });
});

app.post("/api/admin/logout", (req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

// ---------- NEW: Admin property routes ----------
const TYPES = ["open_plot", "villa"];
const STATUSES = ["available", "booked", "sold_out"];

function cleanProperty(body) {
  const p = {
    title: String(body.title || "").trim(),
    location: String(body.location || "").trim(),
    type: body.type,
    price_label: String(body.price_label || "").trim(),
    price_value: Number(body.price_value),
    size_label: String(body.size_label || "").trim(),
    status: body.status || "available",
    approval: String(body.approval || "").trim(),
    rera_no: String(body.rera_no || "").trim(),
    amenities: Array.isArray(body.amenities) ? body.amenities.map(String) : [],
    map_query: String(body.map_query || "").trim(),
        photo_paths: Array.isArray(body.photo_paths) ? body.photo_paths.map(String).slice(0, 10) : [],
    brochure_path: String(body.brochure_path || "").trim() || null,
    is_active: body.is_active !== false
  };

  if (!p.title || !p.location || !p.price_label || !p.size_label) {
    return { error: "Title, location, price and size are required." };
  }
  if (!TYPES.includes(p.type)) return { error: "Type must be open_plot or villa." };
  if (!STATUSES.includes(p.status)) return { error: "Status is not valid." };
  if (!Number.isFinite(p.price_value) || p.price_value <= 0) {
    return { error: "Price value must be a positive number." };
  }
  return { data: p };
}

app.get("/api/admin/properties", requireAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) return res.status(500).json({ error: "Could not load properties" });
  res.json(data);
});

app.post("/api/admin/properties", requireAdmin, async (req, res) => {
  const { data: p, error: invalid } = cleanProperty(req.body);
  if (invalid) return res.status(400).json({ error: invalid });

  const { data, error } = await supabase.from("properties").insert(p).select().single();
  if (error) {
    console.error(error);
    return res.status(500).json({ error: "Could not save property" });
  }
  res.status(201).json(data);
});

app.put("/api/admin/properties/:id", requireAdmin, async (req, res) => {
  const { data: p, error: invalid } = cleanProperty(req.body);
  if (invalid) return res.status(400).json({ error: invalid });

  const { data, error } = await supabase
    .from("properties")
    .update({ ...p, updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select()
    .single();
  if (error) {
    console.error(error);
    return res.status(500).json({ error: "Could not update property" });
  }
  res.json(data);
});

app.delete("/api/admin/properties/:id", requireAdmin, async (req, res) => {
  const { error } = await supabase.from("properties").delete().eq("id", req.params.id);
  if (error) {
    console.error(error);
    return res.status(500).json({ error: "Could not delete property" });
  }
  res.json({ ok: true });
});
// ---------- NEW: Admin leads list ----------
app.get("/api/admin/leads", requireAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    console.error(error);
    return res.status(500).json({ error: "Could not load leads" });
  }
  res.json(data);
});
// ---------- NEW: Photo upload ----------
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});
const PHOTO_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

app.post("/api/admin/upload-photo", requireAdmin, (req, res) => {
  upload.single("photo")(req, res, async (err) => {
    if (err) return res.status(400).json({ error: "Photo must be under 5 MB." });
    if (!req.file) return res.status(400).json({ error: "Choose a photo first." });

    const ext = PHOTO_TYPES[req.file.mimetype];
    if (!ext) return res.status(400).json({ error: "Only JPG, PNG or WebP photos are allowed." });

    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from("property-photos")
      .upload(fileName, req.file.buffer, { contentType: req.file.mimetype });

    if (error) {
      console.error(error);
      return res.status(500).json({ error: "Could not upload photo." });
    }

    const { data } = supabase.storage.from("property-photos").getPublicUrl(fileName);
    res.status(201).json({ url: data.publicUrl });
  });
});

// ---------- NEW: Brochure upload (private bucket) ----------
const uploadPdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

app.post("/api/admin/upload-brochure", requireAdmin, (req, res) => {
  uploadPdf.single("brochure")(req, res, async (err) => {
    if (err) return res.status(400).json({ error: "Brochure must be under 10 MB." });
    if (!req.file) return res.status(400).json({ error: "Choose a PDF first." });
    if (req.file.mimetype !== "application/pdf") {
      return res.status(400).json({ error: "Only PDF files are allowed." });
    }

    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.pdf`;
    const { error } = await supabase.storage
      .from("brochures")
      .upload(fileName, req.file.buffer, { contentType: "application/pdf" });

    if (error) {
      console.error(error);
      return res.status(500).json({ error: "Could not upload brochure." });
    }
    res.status(201).json({ path: fileName });
  });
});

// ---------- NEW: Turnstile check ----------
async function verifyTurnstile(token, ip) {
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({
        secret: process.env.TURNSTILE_SECRET || "",
        response: token,
        remoteip: ip
      })
    });
    const data = await res.json();
    return data.success === true;
  } catch (err) {
    console.error("Turnstile check failed", err);
    return false;
  }
}

app.get("/api/config", (req, res) => {
  res.json({ turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || "" });
});

// ---------- NEW: Email alert for new leads ----------
const LEAD_LABELS = { site_visit: "Site visit", brochure: "Brochure request", sell: "Wants to sell" };

async function sendLeadEmail(lead) {
  if (!process.env.RESEND_API_KEY || !process.env.ADMIN_EMAIL) return;

  const s = lead.seller_details || {};
  const details = lead.lead_type === "sell"
    ? `Land: ${s.location}, ${s.size}\nExpected price: ${s.price || "not given"}\nApproval: ${s.approval}`
    : `Property: ${lead.property_title}`;

  const text = [
    `New lead from the My Dream Square website`,
    ``,
    `Type: ${LEAD_LABELS[lead.lead_type]}`,
    `Name: ${lead.name}`,
    `Phone: +91 ${lead.phone}`,
    details,
    ``,
    `Call them soon. All leads: https://my-dream-square-frontend.vercel.app/admin.html`
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: "My Dream Square <onboarding@resend.dev>",
        to: [process.env.ADMIN_EMAIL],
        subject: `New lead: ${LEAD_LABELS[lead.lead_type]} - ${lead.name}`,
        text
      })
    });
    if (!res.ok) console.error("Lead email failed", res.status, await res.text());
  } catch (err) {
    console.error("Lead email failed", err);
  }
}

// ---------- NEW: Public lead form ----------
const leadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: { error: "Too many requests. Please try again in an hour or call us." }
});

const LEAD_TYPES = ["site_visit", "brochure", "sell"];

app.post("/api/leads", leadLimiter, async (req, res) => {
  const body = req.body || {};
  const leadType = body.lead_type;
  const name = String(body.name || "").trim().slice(0, 80);
  const phone = String(body.phone || "").replace(/\D/g, "");

  if (!LEAD_TYPES.includes(leadType)) return res.status(400).json({ error: "Invalid request." });
  if (name.length < 2) return res.status(400).json({ error: "Enter your name." });
  if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ error: "Enter a valid 10-digit mobile number." });
  if (body.consent !== true) return res.status(400).json({ error: "Please tick the consent box." });
  const human = await verifyTurnstile(body.turnstile_token, req.ip);
  if (!human) return res.status(400).json({ error: "Please complete the security check and try again." });

  const lead = {
    lead_type: leadType,
    name,
    phone,
    consent_at: new Date().toISOString()
  };

  let brochurePath = null;
  if (leadType === "sell") {
    const s = body.seller_details || {};
    lead.seller_details = {
      location: String(s.location || "").slice(0, 80),
      size: String(s.size || "").slice(0, 40),
      price: String(s.price || "").slice(0, 40),
      approval: String(s.approval || "").slice(0, 40)
    };
  } else {
    const { data: property } = await supabase
      .from("properties")
      .select("id, title, brochure_path")
      .eq("id", body.property_id)
      .eq("is_active", true)
      .maybeSingle();
    if (!property) return res.status(400).json({ error: "Choose a property." });
    lead.property_id = property.id;
    lead.property_title = property.title;
    brochurePath = property.brochure_path;
  }

  const { error } = await supabase.from("leads").insert(lead);
  if (error) {
    console.error(error);
    return res.status(500).json({ error: "Could not save your request. Please call us." });
  }
  sendLeadEmail(lead);
  let brochureUrl = null;
  if (leadType === "brochure" && brochurePath) {
    const { data: signed, error: signError } = await supabase.storage
      .from("brochures")
      .createSignedUrl(brochurePath, 600);
    if (signError) console.error(signError);
    brochureUrl = signed ? signed.signedUrl : null;
  }

  res.status(201).json({ ok: true, brochureUrl });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});