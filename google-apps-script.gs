/**
 * Consolidado de Utilidad 2026 — Backend en Google Sheets (Apps Script)
 *
 * INSTRUCCIONES (toma 1 minuto):
 * 1. Abre tu Google Sheet -> menú "Extensiones" -> "Apps Script".
 * 2. Borra el código que aparece por defecto y pega TODO este archivo.
 * 3. (Opcional) Cambia SECRET_PIN por una clave corta si deseas proteger el acceso.
 * 4. Haz clic en "Implementar" -> "Nueva implementación" -> Tipo: "Aplicación web".
 *    - Ejecutar como: "Yo"
 *    - Quién tiene acceso: "Cualquier persona"
 * 5. Copia la URL generada (termina en /exec) y pégala en el botón "Google Sheets" de la web.
 */

const SECRET_PIN = ""; // Déjalo vacío "" o pon una clave ej: "2026"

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

function doGet(e) {
  try {
    const pin = (e && e.parameter && e.parameter.pin) ? String(e.parameter.pin) : "";
    if (SECRET_PIN && pin !== SECRET_PIN) {
      return jsonResponse({ ok: false, error: "PIN incorrecto" });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const db = ss.getSheetByName("DB_STATE");
    if (!db) {
      return jsonResponse({ ok: true, empty: true, updatedAt: null, payload: null });
    }

    const raw = db.getRange("A2").getValue();
    const updatedAt = db.getRange("B2").getValue();
    if (!raw) {
      return jsonResponse({ ok: true, empty: true, updatedAt: null, payload: null });
    }

    return jsonResponse({
      ok: true,
      empty: false,
      updatedAt: updatedAt || null,
      payload: JSON.parse(raw)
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

    // 2. Actualizar hoja legible CONSOLIDADO (si la web envía la tabla resumen)
    if (body.summaryRows && body.summaryRows.length > 0) {
      const shCons = getOrCreateSheet(ss, "CONSOLIDADO");
      shCons.clearContents();
      shCons.getRange(1, 1, body.summaryRows.length, body.summaryRows[0].length)
        .setValues(body.summaryRows);
      shCons.getRange(1, 1, 1, body.summaryRows[0].length).setFontWeight("bold");
    }

    // 3. Actualizar hoja legible POR_EMPRESA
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
