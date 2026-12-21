window.INITIAL_DATA = {
  "year": 2026,
  "sourceFile": "Sin archivos cargados (Base en 0)",
  "activeMonthsCount": 12,
  "months": [
    "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
    "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"
  ],
  "ingresos": [
    {
      "id": "cartera",
      "name": "CARTERA",
      "type": "line",
      "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      "note": ""
    },
    {
      "id": "funeraria",
      "name": "FUNERARIA",
      "type": "group",
      "children": [
        { "id": "fun_regional", "name": "Servicios Operación Regional", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "fun_nacional", "name": "Convenios Operación Nacional", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "fun_asesores", "name": "Asesores Externos", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "fun_opciones", "name": "Opciones de Negocio", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" }
      ]
    },
    {
      "id": "juridica",
      "name": "JURÍDICA",
      "type": "group",
      "note": "",
      "children": [
        { "id": "jur_sust", "name": "Sustituciones Pensionales", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "jur_pol_est", "name": "Póliza Estudiantil", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "jur_demanda", "name": "Demanda Pensional", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "jur_rc", "name": "Responsabilidad Civil", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "jur_poliza", "name": "Póliza", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" },
        { "id": "jur_sucesion", "name": "Sucesión", "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "note": "" }
      ]
    },
    {
      "id": "seguros",
      "name": "INGRESOS RENACER SEGUROS",
      "type": "line",
      "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      "note": ""
    },
    {
      "id": "trascender",
      "name": "INGRESOS TRASCENDER (PCT)",
      "type": "line",
      "values": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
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
