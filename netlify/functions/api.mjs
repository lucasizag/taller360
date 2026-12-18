// API única del sistema. Guarda todo como texto (JSON) en Netlify Blobs.
// No usa bases de datos externas.
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";

export const config = { path: "/api/*" };

const store = () => getStore({ name: "taller360", consistency: "strong" });
const TOKEN_DAYS = 30;

// ---------- utilidades ----------
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
const err = (msg, status = 400) => json({ error: msg }, status);
const uid = (n = 10) => crypto.randomBytes(n).toString("base64url");
const now = () => new Date().toISOString();
const clean = (v, max = 300) => (v == null ? "" : String(v).trim().slice(0, max));
const num = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Number(String(v ?? "").replace(/[^\d.,-]/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
const userKey = (u) => `users/${u.toLowerCase()}`;
const dataKey = (t) => `t/${t}/data`;

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}
function checkPassword(password, user) {
  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(user.hash, "hex"));
}

async function secret(s) {
  let sec = await s.get("sys/secret");
  if (!sec) {
    sec = crypto.randomBytes(32).toString("hex");
    await s.set("sys/secret", sec);
  }
  return sec;
}
async function makeToken(s, user) {
  const payload = Buffer.from(
    JSON.stringify({ u: user.username, exp: Date.now() + TOKEN_DAYS * 864e5 })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", await secret(s)).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
async function auth(s, req) {
  const h = req.headers.get("authorization") || "";
  const token = h.replace(/^Bearer\s+/i, "");
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const good = crypto.createHmac("sha256", await secret(s)).update(payload).digest("base64url");
  if (good.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  let data;
  try { data = JSON.parse(Buffer.from(payload, "base64url").toString()); } catch { return null; }
  if (!data.exp || data.exp < Date.now()) return null;
  const user = await s.get(userKey(data.u), { type: "json" });
  if (!user || user.active === false) return null;
  if (user.role === "taller") {
    const t = await s.get(`talleres/${user.tallerId}`, { type: "json" });
    if (!t || t.active === false) return null;
  }
  return user;
}
const publicUser = (u) => ({ username: u.username, role: u.role, tallerId: u.tallerId || null });

// ---------- modelo ----------
const ESTADOS = ["Presupuesto", "Aprobado", "En reparación", "Esperando repuesto", "Listo para retirar", "Entregado", "Rechazado"];
const isoDate = (v, fallback = "") => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : fallback);
const todayISO = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); // hora Argentina
const shift = (days) => { const d = new Date(todayISO() + "T12:00:00"); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };

function defaultConfig(nombre = "Mi Taller") {
  return {
    nombre,
    subtitulo: "Mecánica integral • Autos y motos",
    direcciones: "",
    telefono: "",
    email: "",
    leyenda: "Trabajos garantizados",
    logo: "",
    color: "#2563eb",
    prefijoWhatsapp: "549",
    garantiaDefault: 90,
    validezPresupuesto: 7,
    msgPresupuesto: "¡Hola {nombre}! Te enviamos el presupuesto para tu {vehiculo} ({patente}) por un total de {total}. Respondenos este mensaje para aprobarlo y arrancamos.",
    msgListo: "¡Hola {nombre}! Tu {vehiculo} ({patente}) ya está listo para retirar. {saldo}Te esperamos en {taller}.",
    msgEstado: "¡Hola {nombre}! Te contamos que tu {vehiculo} ({patente}) está: {estado}. Cualquier consulta, escribinos.",
    msgOrden: "¡Hola {nombre}! Te compartimos la orden de trabajo de tu {vehiculo} ({patente}). ¡Gracias por confiar en {taller}!",
    msgRecordatorio: "¡Hola {nombre}! Te escribimos desde {taller}: a tu {vehiculo} ({patente}) ya le toca {tipo}. ¿Querés que te demos un turno?",
    msgTurno: "¡Hola {nombre}! Te recordamos tu turno en {taller} el {fecha} a las {hora} para tu {vehiculo}. ¡Te esperamos!",
  };
}
const CONFIG_TEXT = ["nombre", "subtitulo", "direcciones", "telefono", "email", "leyenda", "msgPresupuesto", "msgListo", "msgEstado", "msgOrden", "msgRecordatorio", "msgTurno"];

async function loadData(s, tid) {
  const d = (await s.get(dataKey(tid), { type: "json" })) || { config: defaultConfig(), clients: [], orders: [], turnos: [], seq: 0 };
  d.config = { ...defaultConfig(d.config?.nombre), ...d.config };
  d.turnos ||= [];
  return d;
}
const saveData = (s, tid, d) => s.setJSON(dataKey(tid), d);

function sanitizeClient(b, prev = {}) {
  const vehs = (Array.isArray(b.vehiculos) ? b.vehiculos : []).slice(0, 20).map((v) => ({
    id: clean(v.id, 20) || uid(6),
    tipo: v.tipo === "moto" ? "moto" : "auto",
    modelo: clean(v.modelo, 80),
    anio: clean(v.anio, 6),
    patente: clean(v.patente, 12).toUpperCase().replace(/\s+/g, ""),
    color: clean(v.color, 30),
  })).filter((v) => v.modelo || v.patente);
  return {
    ...prev,
    id: prev.id || uid(8),
    nombre: clean(b.nombre, 80),
    apellido: clean(b.apellido, 80),
    telefono: clean(b.telefono, 40),
    email: clean(b.email, 120),
    dni: clean(b.dni, 20),
    notas: clean(b.notas, 1000),
    vehiculos: vehs,
    createdAt: prev.createdAt || now(),
    updatedAt: now(),
  };
}

const CHECK_KEYS = ["rayones", "golpes", "auxilio", "gato", "documentacion", "llaves", "objetos"];
function sanitizeOrder(b, prev = {}) {
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 60).map((i) => ({
    tipo: i.tipo === "mo" ? "mo" : "rep",
    cant: num(i.cant) || 1,
    codigo: clean(i.codigo, 40),
    desc: clean(i.desc, 200),
    precio: num(i.precio),
  })).filter((i) => i.desc || i.codigo);
  const pagos = (Array.isArray(b.pagos) ? b.pagos : []).slice(0, 30).map((p) => ({
    id: clean(p.id, 20) || uid(5), fecha: isoDate(p.fecha, todayISO()), monto: num(p.monto), medio: clean(p.medio, 30),
  })).filter((p) => p.monto > 0);
  const recordatorios = (Array.isArray(b.recordatorios) ? b.recordatorios : []).slice(0, 10).map((r) => ({
    id: clean(r.id, 20) || uid(5), tipo: clean(r.tipo, 60), dias: Math.max(1, Math.min(1500, Math.round(num(r.dias)))) || 90, avisadoAt: r.avisadoAt || null,
  })).filter((r) => r.tipo);
  const checklist = {};
  for (const k of CHECK_KEYS) checklist[k] = !!b.checklist?.[k];
  const subtotal = items.reduce((a, i) => a + i.cant * i.precio, 0);
  const descuento = Math.max(0, num(b.descuento));
  const total = Math.max(0, subtotal - descuento);
  const pagado = pagos.reduce((a, p) => a + p.monto, 0);
  const estado = ESTADOS.includes(b.estado) ? b.estado : "Presupuesto";
  const log = Array.isArray(prev.estadoLog) ? [...prev.estadoLog] : [];
  if (!log.length || log[log.length - 1].estado !== estado) log.push({ estado, at: now() });
  return {
    ...prev,
    id: prev.id || uid(8),
    clienteId: clean(b.clienteId, 20),
    vehiculoId: clean(b.vehiculoId, 20),
    estado,
    estadoLog: log.slice(-30),
    fechaIngreso: isoDate(b.fechaIngreso, todayISO()),
    fechaEntregaEst: isoDate(b.fechaEntregaEst),
    fechaEntrega: estado === "Entregado" ? isoDate(b.fechaEntrega, prev.fechaEntrega || todayISO()) : "",
    km: num(b.km),
    combustible: clean(b.combustible, 10),
    checklist,
    recepcionObs: clean(b.recepcionObs, 1000),
    falla: clean(b.falla, 1500),
    diagnostico: clean(b.diagnostico, 2000),
    items, descuento, subtotal, total, pagos, pagado, saldo: Math.max(0, total - pagado),
    garantiaDias: Math.max(0, Math.min(1500, Math.round(num(b.garantiaDias)))),
    recordatorios,
    mecanico: clean(b.mecanico, 80),
    observaciones: clean(b.observaciones, 1500),
    createdAt: prev.createdAt || now(),
    updatedAt: now(),
  };
}

function sanitizeTurno(b, prev = {}) {
  return {
    ...prev,
    id: prev.id || uid(8),
    fecha: isoDate(b.fecha, todayISO()),
    hora: /^\d{2}:\d{2}$/.test(b.hora || "") ? b.hora : "",
    clienteId: clean(b.clienteId, 20),
    vehiculoId: clean(b.vehiculoId, 20),
    nombre: clean(b.nombre, 120),
    telefono: clean(b.telefono, 40),
    vehiculo: clean(b.vehiculo, 80),
    motivo: clean(b.motivo, 300),
    estado: ["pendiente", "recibido", "cancelado"].includes(b.estado) ? b.estado : "pendiente",
    avisadoAt: b.avisadoAt === null ? null : prev.avisadoAt || null,
    createdAt: prev.createdAt || now(),
  };
}

// ---------- datos de demostración ----------
function demoData(nombre) {
  const d = { config: defaultConfig(nombre), clients: [], orders: [], turnos: [], seq: 0 };
  d.config.direcciones = "Av. Siempre Viva 1234, Escobar";
  d.config.telefono = "11 5555-0000";
  const people = [
    ["Martín", "Gómez", "1145671234", [["auto", "Volkswagen Gol Trend", "2015", "OKJ321"]]],
    ["Laura", "Fernández", "1156782345", [["auto", "Toyota Etios", "2019", "AD456TR"]]],
    ["Diego", "Ramírez", "1167893456", [["moto", "Honda CG 150 Titan", "2021", "A123BCD"]]],
    ["Sofía", "Martínez", "1178904567", [["auto", "Fiat Cronos", "2022", "AE789KL"]]],
    ["Javier", "López", "1189015678", [["auto", "Ford Ranger XLT", "2018", "AC234PQ"], ["moto", "Yamaha FZ 2.0", "2020", "A456XYZ"]]],
    ["Carla", "Sosa", "1190126789", [["auto", "Chevrolet Onix", "2020", "AD901MN"]]],
    ["Ezequiel", "Benítez", "1123457890", [["moto", "Motomel Skua 150", "2019", "A789QRS"]]],
    ["Patricia", "Herrera", "1134568901", [["auto", "Peugeot 208", "2017", "AB567FG"]]],
  ];
  for (const [nombreC, apellido, telefono, vs] of people) {
    d.clients.push(sanitizeClient({ nombre: nombreC, apellido, telefono, vehiculos: vs.map(([tipo, modelo, anio, patente]) => ({ tipo, modelo, anio, patente })) }));
  }
  const C = d.clients;
  const mk = (ci, vi, o) => {
    const ord = sanitizeOrder({ clienteId: C[ci].id, vehiculoId: C[ci].vehiculos[vi].id, garantiaDias: 90, mecanico: "Carlos", combustible: "1/2", ...o });
    d.seq += 1; ord.numero = d.seq;
    d.orders.push(ord);
  };
  mk(0, 0, { estado: "Entregado", fechaIngreso: shift(-200), fechaEntrega: shift(-198), km: 98000, falla: "Service general", items: [{ tipo: "rep", desc: "Kit de distribución", precio: 185000 }, { tipo: "rep", desc: "Bomba de agua", precio: 62000 }, { tipo: "mo", desc: "Cambio de distribución", precio: 120000 }], pagos: [{ monto: 367000, medio: "Efectivo" }], recordatorios: [{ tipo: "Service / cambio de aceite", dias: 180 }] });
  mk(2, 0, { estado: "Entregado", fechaIngreso: shift(-75), fechaEntrega: shift(-75), km: 21000, falla: "Service", items: [{ tipo: "rep", desc: "Aceite 20W50 x 1 lt", cant: 1, precio: 14000 }, { tipo: "rep", desc: "Kit de transmisión (cadena, corona, piñón)", precio: 68000 }, { tipo: "mo", desc: "Service y cambio de kit", precio: 35000 }], pagos: [{ monto: 117000, medio: "Transferencia" }], recordatorios: [{ tipo: "Service de moto", dias: 60 }] });
  mk(7, 0, { estado: "Entregado", fechaIngreso: shift(-360), fechaEntrega: shift(-359), km: 87000, falla: "Frenos", items: [{ tipo: "rep", desc: "Pastillas de freno delanteras", precio: 48000 }, { tipo: "mo", desc: "Cambio de pastillas y rectificado", precio: 40000 }], pagos: [{ monto: 88000, medio: "Débito" }], recordatorios: [{ tipo: "VTV", dias: 365 }] });
  mk(1, 0, { estado: "En reparación", fechaIngreso: shift(-2), fechaEntregaEst: shift(1), km: 64200, falla: "Ruido al frenar y vibración en el volante", diagnostico: "Discos delanteros gastados, pastillas al límite.", items: [{ tipo: "rep", codigo: "DF-221", desc: "Discos de freno delanteros (par)", precio: 98000 }, { tipo: "rep", desc: "Pastillas de freno delanteras", precio: 52000 }, { tipo: "mo", desc: "Cambio de discos y pastillas", precio: 55000 }], pagos: [{ monto: 50000, medio: "Transferencia" }], checklist: { rayones: true, llaves: true, documentacion: true } });
  mk(3, 0, { estado: "Presupuesto", fechaIngreso: shift(-1), km: 18500, falla: "Testigo de motor encendido", diagnostico: "Sonda lambda defectuosa (código P0130).", items: [{ tipo: "rep", desc: "Sonda lambda", precio: 115000 }, { tipo: "mo", desc: "Diagnóstico con escáner", precio: 25000 }, { tipo: "mo", desc: "Reemplazo de sonda", precio: 30000 }] });
  mk(4, 0, { estado: "Esperando repuesto", fechaIngreso: shift(-4), fechaEntregaEst: shift(3), km: 142000, falla: "Pierde agua", diagnostico: "Radiador fisurado.", items: [{ tipo: "rep", desc: "Radiador", precio: 240000 }, { tipo: "rep", desc: "Refrigerante x 5 lts", precio: 28000 }, { tipo: "mo", desc: "Cambio de radiador", precio: 60000 }], pagos: [{ monto: 150000, medio: "Efectivo" }] });
  mk(4, 1, { estado: "Listo para retirar", fechaIngreso: shift(-1), km: 15400, falla: "Service", items: [{ tipo: "rep", desc: "Aceite 10W40 x 1 lt", precio: 16000 }, { tipo: "rep", desc: "Filtro de aceite", precio: 9000 }, { tipo: "mo", desc: "Service completo", precio: 25000 }], recordatorios: [{ tipo: "Service de moto", dias: 60 }] });
  mk(5, 0, { estado: "Aprobado", fechaIngreso: shift(0), fechaEntregaEst: shift(2), km: 52000, falla: "Embrague patina", items: [{ tipo: "rep", desc: "Kit de embrague", precio: 210000 }, { tipo: "mo", desc: "Cambio de embrague", precio: 110000 }], pagos: [{ monto: 100000, medio: "Mercado Pago" }] });
  mk(6, 0, { estado: "Entregado", fechaIngreso: shift(-20), fechaEntrega: shift(-19), km: 30500, falla: "No arranca", items: [{ tipo: "rep", desc: "Batería 12V 7Ah", precio: 45000 }, { tipo: "mo", desc: "Revisión eléctrica", precio: 15000 }], pagos: [{ monto: 30000, medio: "Efectivo" }] });
  d.turnos.push(sanitizeTurno({ fecha: shift(0), hora: "10:00", clienteId: C[7].id, vehiculoId: C[7].vehiculos[0].id, nombre: "Patricia Herrera", telefono: C[7].telefono, vehiculo: "Peugeot 208", motivo: "Service de 90.000 km" }));
  d.turnos.push(sanitizeTurno({ fecha: shift(0), hora: "15:30", nombre: "Roberto Díaz", telefono: "1145559999", vehiculo: "Renault Kangoo", motivo: "Revisar tren delantero" }));
  d.turnos.push(sanitizeTurno({ fecha: shift(1), hora: "09:00", clienteId: C[0].id, vehiculoId: C[0].vehiculos[0].id, nombre: "Martín Gómez", telefono: C[0].telefono, vehiculo: "Volkswagen Gol Trend", motivo: "Cambio de aceite y filtros" }));
  return d;
}

// ---------- router ----------
export default async (req) => {
  const s = store();
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
  const method = req.method;
  let body = {};
  if (method !== "GET" && method !== "DELETE") {
    try { body = await req.json(); } catch { body = {}; }
  }

  try {
    if (parts[0] === "status" && method === "GET") return json({ needsSetup: !(await s.get("sys/admin")) });

    if (parts[0] === "setup" && method === "POST") {
      if (await s.get("sys/admin")) return err("El sistema ya está configurado", 403);
      const username = clean(body.username, 40).toLowerCase();
      const password = String(body.password || "");
      if (!/^[a-z0-9._-]{3,40}$/.test(username)) return err("Usuario inválido (letras, números, . _ -)");
      if (password.length < 6) return err("La contraseña debe tener al menos 6 caracteres");
      const user = { username, role: "admin", active: true, ...hashPassword(password), createdAt: now() };
      await s.setJSON(userKey(username), user);
      await s.set("sys/admin", username);
      return json({ token: await makeToken(s, user), user: publicUser(user) });
    }

    if (parts[0] === "login" && method === "POST") {
      const username = clean(body.username, 40).toLowerCase();
      const user = username && (await s.get(userKey(username), { type: "json" }));
      await new Promise((r) => setTimeout(r, 300));
      if (!user || !checkPassword(String(body.password || ""), user)) return err("Usuario o contraseña incorrectos", 401);
      if (user.active === false) return err("Cuenta deshabilitada. Contactá al administrador.", 403);
      if (user.role === "taller") {
        const t = await s.get(`talleres/${user.tallerId}`, { type: "json" });
        if (!t || t.active === false) return err("Cuenta suspendida. Contactá al administrador.", 403);
      }
      return json({ token: await makeToken(s, user), user: publicUser(user) });
    }

    const user = await auth(s, req);
    if (!user) return err("Sesión vencida. Volvé a ingresar.", 401);
    if (parts[0] === "me") return json({ user: publicUser(user) });

    if (parts[0] === "password" && method === "POST") {
      if (!checkPassword(String(body.actual || ""), user)) return err("La contraseña actual no es correcta");
      if (String(body.nueva || "").length < 6) return err("La nueva contraseña debe tener al menos 6 caracteres");
      Object.assign(user, hashPassword(String(body.nueva)));
      await s.setJSON(userKey(user.username), user);
      return json({ ok: true });
    }

    // --- administrador ---
    if (parts[0] === "admin") {
      if (user.role !== "admin") return err("No autorizado", 403);
      const [, res, id, action] = parts;
      if (res === "talleres" && !id && method === "GET") {
        const { blobs } = await s.list({ prefix: "talleres/" });
        const list = (await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })))).filter(Boolean);
        const out = await Promise.all(list.map(async (t) => {
          const d = await s.get(dataKey(t.id), { type: "json" });
          return { ...t, clientes: d?.clients?.length || 0, ordenes: d?.orders?.length || 0 };
        }));
        return json(out.sort((a, b) => a.nombre.localeCompare(b.nombre)));
      }
      if (res === "talleres" && !id && method === "POST") {
        const nombre = clean(body.nombre, 80);
        const username = clean(body.username, 40).toLowerCase();
        const password = String(body.password || "");
        if (!nombre) return err("Falta el nombre del taller");
        if (!/^[a-z0-9._-]{3,40}$/.test(username)) return err("Usuario inválido (letras, números, . _ -)");
        if (password.length < 6) return err("La contraseña debe tener al menos 6 caracteres");
        if (await s.get(userKey(username))) return err("Ese usuario ya existe");
        const t = { id: uid(6), nombre, username, contacto: clean(body.contacto, 120), active: true, createdAt: now() };
        await s.setJSON(`talleres/${t.id}`, t);
        await s.setJSON(userKey(username), { username, role: "taller", tallerId: t.id, active: true, ...hashPassword(password), createdAt: now() });
        await saveData(s, t.id, body.demo ? demoData(nombre) : { config: defaultConfig(nombre), clients: [], orders: [], turnos: [], seq: 0 });
        return json(t);
      }
      const t = id && (await s.get(`talleres/${id}`, { type: "json" }));
      if (res === "talleres" && id && !t) return err("No existe", 404);
      if (res === "talleres" && action === "demo" && method === "POST") {
        const d = await loadData(s, t.id);
        const demo = demoData(d.config.nombre || t.nombre);
        demo.config = { ...demo.config, ...d.config };
        await saveData(s, t.id, demo);
        return json({ ok: true });
      }
      if (res === "talleres" && action === "vaciar" && method === "POST") {
        const d = await loadData(s, t.id);
        await saveData(s, t.id, { config: d.config, clients: [], orders: [], turnos: [], seq: 0 });
        return json({ ok: true });
      }
      if (res === "talleres" && method === "PATCH") {
        if (typeof body.active === "boolean") t.active = body.active;
        if (body.contacto != null) t.contacto = clean(body.contacto, 120);
        await s.setJSON(`talleres/${t.id}`, t);
        if (body.password) {
          if (String(body.password).length < 6) return err("La contraseña debe tener al menos 6 caracteres");
          const u = await s.get(userKey(t.username), { type: "json" });
          Object.assign(u, hashPassword(String(body.password)));
          await s.setJSON(userKey(t.username), u);
        }
        return json(t);
      }
      if (res === "talleres" && method === "DELETE") {
        await s.delete(dataKey(t.id));
        await s.delete(userKey(t.username));
        await s.delete(`talleres/${t.id}`);
        return json({ ok: true });
      }
      return err("Ruta no encontrada", 404);
    }

    // --- taller ---
    if (user.role !== "taller") return err("Esta sección es para cuentas de taller", 403);
    const tid = user.tallerId;
    const d = await loadData(s, tid);
    const [res, id, sub, subId] = parts;

    if (res === "data" && method === "GET") return json(d);

    if (res === "config" && method === "PUT") {
      const c = d.config;
      for (const k of CONFIG_TEXT) if (body[k] != null) c[k] = clean(body[k], k.startsWith("msg") ? 1000 : 300);
      if (/^#[0-9a-fA-F]{6}$/.test(body.color || "")) c.color = body.color;
      if (body.prefijoWhatsapp != null) c.prefijoWhatsapp = String(body.prefijoWhatsapp).replace(/\D/g, "").slice(0, 5);
      if (body.garantiaDefault != null) c.garantiaDefault = Math.max(0, Math.round(num(body.garantiaDefault)));
      if (body.validezPresupuesto != null) c.validezPresupuesto = Math.max(0, Math.round(num(body.validezPresupuesto)));
      if (body.logo != null) {
        const logo = String(body.logo);
        if (logo && (!logo.startsWith("data:image/") || logo.length > 300000)) return err("Logo inválido o muy pesado");
        c.logo = logo;
      }
      await saveData(s, tid, d);
      return json(c);
    }

    if (res === "clients") {
      if (method === "POST") {
        if (!clean(body.nombre)) return err("Falta el nombre");
        const i = body.id ? d.clients.findIndex((c) => c.id === body.id) : -1;
        const c = sanitizeClient(body, i >= 0 ? d.clients[i] : {});
        if (i >= 0) d.clients[i] = c; else d.clients.push(c);
        await saveData(s, tid, d);
        return json(c);
      }
      if (id && method === "DELETE") {
        d.orders = d.orders.filter((o) => o.clienteId !== id);
        d.clients = d.clients.filter((c) => c.id !== id);
        await saveData(s, tid, d);
        return json({ ok: true });
      }
    }

    if (res === "orders") {
      if (!id && method === "POST") {
        const c = d.clients.find((x) => x.id === body.clienteId);
        if (!c) return err("Elegí un cliente");
        if (!c.vehiculos.some((v) => v.id === body.vehiculoId)) return err("Elegí el vehículo");
        const i = body.id ? d.orders.findIndex((o) => o.id === body.id) : -1;
        const o = sanitizeOrder(body, i >= 0 ? d.orders[i] : {});
        if (!o.numero) { d.seq = (d.seq || 0) + 1; o.numero = d.seq; }
        if (i >= 0) d.orders[i] = o; else d.orders.push(o);
        if (body.turnoId) { const t = d.turnos.find((x) => x.id === body.turnoId); if (t) t.estado = "recibido"; }
        await saveData(s, tid, d);
        return json(o);
      }
      const o = id && d.orders.find((x) => x.id === id);
      if (id && !o) return err("Orden no encontrada", 404);
      if (sub === "rec" && subId && method === "POST") {
        const r = o.recordatorios.find((x) => x.id === subId);
        if (!r) return err("Recordatorio no encontrado", 404);
        r.avisadoAt = body.undo ? null : now();
        await saveData(s, tid, d);
        return json(o);
      }
      if (method === "DELETE") {
        d.orders = d.orders.filter((x) => x.id !== id);
        await saveData(s, tid, d);
        return json({ ok: true });
      }
    }

    if (res === "turnos") {
      if (!id && method === "POST") {
        const i = body.id ? d.turnos.findIndex((t) => t.id === body.id) : -1;
        const t = sanitizeTurno(body, i >= 0 ? d.turnos[i] : {});
        if (body.avisado) t.avisadoAt = now();
        if (i >= 0) d.turnos[i] = t; else d.turnos.push(t);
        // se limpian turnos viejos (más de 60 días)
        d.turnos = d.turnos.filter((x) => x.fecha >= shift(-60));
        await saveData(s, tid, d);
        return json(t);
      }
      if (id && method === "DELETE") {
        d.turnos = d.turnos.filter((x) => x.id !== id);
        await saveData(s, tid, d);
        return json({ ok: true });
      }
    }

    return err("Ruta no encontrada", 404);
  } catch (e) {
    console.error(e);
    return err("Error interno: " + e.message, 500);
  }
};
