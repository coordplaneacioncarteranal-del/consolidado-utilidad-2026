/**
 * Consolidado de Utilidad 2026 — Backend en Google Sheets (Apps Script)
 * Soporta sincronización bidireccional con la pestaña INGRESOS_DRIVE.
 *
 * PARA ACTUALIZAR (mantiene la misma URL /exec):
 * 1. Abre tu Google Sheet -> Extensiones -> Apps Script.
 * 2. Reemplaza todo el código por este y guarda (Ctrl+S).
 * 3. Implementar -> Administrar implementaciones -> ícono lápiz (Editar)
 *    -> Versión: "Nueva versión" -> Implementar.
 */

const SECRET_PIN = ""; // Déjalo vacío "" o pon una clave si deseas

function getOrCreateSheet(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  return sh;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function readIngresosDrive(ss) {
  const sh = ss.getSheetByName("INGRESOS_DRIVE");
  if (!sh) return null;
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return null;

  const map = {};
  for (let r = 1; r < values.length; r++) {
    const id = String(values[r][0] || "").trim();
    if (!id) continue;
    const nums = [];
    for (let m = 0; m < 12; m++) {
      const raw = values[r][2 + m];
      const n = typeof raw === "number" ? raw : parseFloat(String(raw || "0").replace(/[^0-9.-]/g, ""));
      nums.push(isNaN(n) ? 0 : Math.round(n * 100) / 100);
    }
    map[id] = nums;
  }
  return Object.keys(map).length > 0 ? map : null;
}

function doGet(e) {
  try {
    const pin = (e && e.parameter && e.parameter.pin) ? String(e.parameter.pin) : "";
    if (SECRET_PIN && pin !== SECRET_PIN) {
      return jsonResponse({ ok: false, error: "PIN incorrecto" });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const ingresosDrive = readIngresosDrive(ss);
    const db = ss.getSheetByName("DB_STATE");
    if (!db) {
      return jsonResponse({ ok: true, empty: true, updatedAt: null, payload: null, ingresosDrive });
    }

    const raw = db.getRange("A2").getValue();
    const updatedAt = db.getRange("B2").getValue();
    if (!raw) {
      return jsonResponse({ ok: true, empty: true, updatedAt: null, payload: null, ingresosDrive });
    }

    return jsonResponse({
      ok: true,
      empty: false,
      updatedAt: updatedAt || null,
      payload: JSON.parse(raw),
      ingresosDrive
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const pin = body.pin ? String(body.pin) : "";
    if (SECRET_PIN && pin !== SECRET_PIN) {
      return jsonResponse({ ok: false, error: "PIN incorrecto" });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const now = new Date().toISOString();

    // 1. Guardar estado completo en DB_STATE
    const db = getOrCreateSheet(ss, "DB_STATE");
    db.getRange("A1:C1").setValues([["JSON_STATE", "UPDATED_AT", "SOURCE"]]);
    db.getRange("A2:C2").setValues([[
      JSON.stringify(body.payload),
      now,
      (body.payload && body.payload.state && body.payload.state.sourceFile) || "Web"
    ]]);

    // 2. Actualizar hoja editable INGRESOS_DRIVE (bidireccional)
    if (body.ingresosDriveRows && body.ingresosDriveRows.length > 0) {
      const existing = ss.getSheetByName("INGRESOS_DRIVE");
      // Crear si no existe, o actualizar cuando la web edite ingresos explícitamente
      if (!existing || body.writeIngresosDrive) {
        const shIng = getOrCreateSheet(ss, "INGRESOS_DRIVE");
        shIng.clearContents();
        shIng.getRange(1, 1, body.ingresosDriveRows.length, body.ingresosDriveRows[0].length)
          .setValues(body.ingresosDriveRows);
        shIng.getRange(1, 1, 1, body.ingresosDriveRows[0].length).setFontWeight("bold");
        shIng.getRange(2, 3, body.ingresosDriveRows.length - 1, 12).setNumberFormat("$#,##0");
      }
    }

    // 3. Actualizar hoja legible CONSOLIDADO
    if (body.summaryRows && body.summaryRows.length > 0) {
      const shCons = getOrCreateSheet(ss, "CONSOLIDADO");
      shCons.clearContents();
      shCons.getRange(1, 1, body.summaryRows.length, body.summaryRows[0].length)
        .setValues(body.summaryRows);
      shCons.getRange(1, 1, 1, body.summaryRows[0].length).setFontWeight("bold");
    }

    // 4. Actualizar hoja legible POR_EMPRESA
    if (body.companyRows && body.companyRows.length > 0) {
      const shComp = getOrCreateSheet(ss, "POR_EMPRESA");
      shComp.clearContents();
      shComp.getRange(1, 1, body.companyRows.length, body.companyRows[0].length)
        .setValues(body.companyRows);
      shComp.getRange(1, 1, 1, body.companyRows[0].length).setFontWeight("bold");
    }

    return jsonResponse({ ok: true, updatedAt: now });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}
