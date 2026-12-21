window.INITIAL_DATA = {
  "year": 2026,
  "sourceFile": "Ingresos Ene–Ago 2026 + Google Sheets Sincronizado",
  "activeMonthsCount": 8,
  "months": [
    "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
    "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"
  ],
  "ingresos": [
    {
      "id": "cartera",
      "name": "CARTERA",
      "type": "line",
      "values": [6055281042, 5584677945, 5929560706, 5760667184, 5853631227, 5810547157, 6300492084, 5897299545, 0, 0, 0, 0],
      "note": ""
    },
    {
      "id": "funeraria",
      "name": "FUNERARIA",
      "type": "group",
      "children": [
        { "id": "fun_regional", "name": "Servicios Operación Regional", "values": [474432820, 409870690, 423838425, 565256835, 474105388, 389154243, 505001899, 567910536, 0, 0, 0, 0], "note": "AUMENTARON LOS SERVICIOS DE CT CON EXCEDENTE Y LICITACIONES" },
        { "id": "fun_nacional", "name": "Convenios Operación Nacional", "values": [306754750, 272347204, 300318682, 300439429, 288595807, 357634482, 312609968, 339475760, 0, 0, 0, 0], "note": "" },
        { "id": "fun_asesores", "name": "Asesores Externos", "values": [324773362, 512528291, 490512613, 361921235, 441248700, 350689275, 447947961, 564629358, 0, 0, 0, 0], "note": "" },
        { "id": "fun_opciones", "name": "Opciones de Negocio", "values": [836009443, 872825892, 934524489, 917109212, 867270927, 949223371, 981548093, 1079538799, 0, 0, 0, 0], "note": "AUMENTARON LAS ON" }
      ]
    },
    {
      "id": "juridica",
      "name": "JURÍDICA",
      "type": "group",
      "note": "AUMENTO POR EL VALOR QUE NOS INGRESO DE UNA DEMANDA PENSIONAL",
      "children": [
        { "id": "jur_sust", "name": "Sustituciones Pensionales", "values": [19592267, 0, 4199000, 0, 15830647, 12905000, 14092900, 13633900, 0, 0, 0, 0], "note": "" },
        { "id": "jur_pol_est", "name": "Póliza Estudiantil", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "jur_demanda", "name": "Demanda Pensional", "values": [0, 10398216, 0, 0, 0, 0, 0, 5400000, 0, 0, 0, 0], "note": "" },
        { "id": "jur_rc", "name": "Responsabilidad Civil", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "jur_poliza", "name": "Póliza", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "jur_sucesion", "name": "Sucesión", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" }
      ]
    },
    {
      "id": "seguros",
      "name": "INGRESOS RENACER SEGUROS",
      "type": "line",
      "values": [2617752, 5549697, 6722846, 2923850, 6764136, 3524626, 3565470, 3964128, 0, 0, 0, 0],
      "note": ""
    },
    {
      "id": "trascender",
      "name": "INGRESOS TRASCENDER (PCT)",
      "type": "line",
      "values": [0, 0, 0, 0, 4895000, 30245000, 11355000, 16519000, 0, 0, 0, 0],
      "note": ""
    },
    {
      "id": "ing_erp",
      "name": "INGRESOS CONTABLES ERP (CUENTA 4)",
      "type": "group",
      "children": [
        { "id": "erp_ing_jdr", "name": "Jardines del Renacer SAS (JDR)", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "erp_ing_sas_no_ded", "name": "SAS No Deducible (SAS 2)", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "erp_ing_apoyo", "name": "Apoyo Exequial", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "erp_ing_coopsercom", "name": "Coopsercom", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "erp_ing_seguros", "name": "Renacer Seguros", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "erp_ing_abogados", "name": "Renacer Abogados", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "erp_ing_trascender", "name": "Trascender (PCT)", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" }
      ]
    }
  ],
  "companies": [
    { "id": "jdr", "name": "Jardines del Renacer SAS", "short": "JDR", "sheet": "ESTADO_DE_RESULTADOS_JDR" },
    { "id": "sas_no_ded", "name": "SAS No Deducible (SAS 2)", "short": "SAS No Ded", "sheet": "ESTADO_DE_RESULTADOS_SAS_NO_DED" },
    { "id": "apoyo", "name": "Apoyo Exequial", "short": "Apoyo", "sheet": "ESTADO DE RESULTADO APOYO" },
    { "id": "coopsercom", "name": "Coopsercom", "short": "Coopsercom", "sheet": "ESTADO DE RESULTADOS COOPSERCOM" },
    { "id": "seguros", "name": "Renacer Seguros", "short": "Seguros", "sheet": "ESTADO DE RESULTADOS SEGUROS" },
    { "id": "abogados", "name": "Renacer Abogados", "short": "Abogados", "sheet": "ESTADO DE RESULTADOS ABOGADOS" },
    { "id": "trascender", "name": "Trascender (PCT)", "short": "Trascender", "sheet": "ESTADO DE RESULTADO TRASCENDER" }
  ],
  "gastosCategories": [
    { "id": "admin", "name": "Operacionales de Administración" },
    { "id": "ventas", "name": "Operacionales de Ventas" },
    { "id": "no_op", "name": "No Operacionales" },
    { "id": "costos", "name": "Costos" }
  ],
  "gastosByCompany": {
    "jdr": { "admin": [0,0,0,0,0,0,0,0,0,0,0,0], "ventas": [0,0,0,0,0,0,0,0,0,0,0,0], "no_op": [0,0,0,0,0,0,0,0,0,0,0,0], "costos": [0,0,0,0,0,0,0,0,0,0,0,0] },
    "sas_no_ded": { "admin": [0,0,0,0,0,0,0,0,0,0,0,0], "ventas": [0,0,0,0,0,0,0,0,0,0,0,0], "no_op": [0,0,0,0,0,0,0,0,0,0,0,0], "costos": [0,0,0,0,0,0,0,0,0,0,0,0] },
    "apoyo": { "admin": [0,0,0,0,0,0,0,0,0,0,0,0], "ventas": [0,0,0,0,0,0,0,0,0,0,0,0], "no_op": [0,0,0,0,0,0,0,0,0,0,0,0], "costos": [0,0,0,0,0,0,0,0,0,0,0,0] },
    "coopsercom": { "admin": [0,0,0,0,0,0,0,0,0,0,0,0], "ventas": [0,0,0,0,0,0,0,0,0,0,0,0], "no_op": [0,0,0,0,0,0,0,0,0,0,0,0], "costos": [0,0,0,0,0,0,0,0,0,0,0,0] },
    "seguros": { "admin": [0,0,0,0,0,0,0,0,0,0,0,0], "ventas": [0,0,0,0,0,0,0,0,0,0,0,0], "no_op": [0,0,0,0,0,0,0,0,0,0,0,0], "costos": [0,0,0,0,0,0,0,0,0,0,0,0] },
    "abogados": { "admin": [0,0,0,0,0,0,0,0,0,0,0,0], "ventas": [0,0,0,0,0,0,0,0,0,0,0,0], "no_op": [0,0,0,0,0,0,0,0,0,0,0,0], "costos": [0,0,0,0,0,0,0,0,0,0,0,0] },
    "trascender": { "admin": [0,0,0,0,0,0,0,0,0,0,0,0], "ventas": [0,0,0,0,0,0,0,0,0,0,0,0], "no_op": [0,0,0,0,0,0,0,0,0,0,0,0], "costos": [0,0,0,0,0,0,0,0,0,0,0,0] }
  },
  "presentadoJunio": [null, null, null, null, null, null, null, null, null, null, null, null],
  "auditAlerts": [],
  "erpSampleJDR": null,
  "initialAdjustments": []
};
