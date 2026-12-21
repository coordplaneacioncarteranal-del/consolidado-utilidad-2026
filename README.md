# Consolidado de Utilidad 2026 — Panel Ejecutivo Web

Aplicación web 100% cliente (sin servidor ni envío de datos a terceros) para consolidar, analizar y exportar el Estado de Resultados y Utilidad de múltiples sociedades a partir de descargas contables ERP por código PUC.

## Funcionalidades
- **Resumen Ejecutivo:** KPIs, evolución mensual, composición de ingresos, estructura de costos/gastos y comparativo dinámico mes vs. mes.
- **Tabla Consolidada Interactiva:** Expandir/colapsar por unidad de negocio y desglose por empresa, con modo de edición en línea.
- **Carga ERP (PUC) en el navegador:** Detección automática de `Consulta de tabla_ comparativa de saldos.xlsx` con reglas configurables:
  - Exclusión de `5160` (Depreciaciones), `5165` (Amortizaciones) y `54xx` (Impuesto de Renta).
  - Prorrateo automático a 4 meses de `511570` (IVA Descontable).
  - Módulo de Ajustes Gerenciales trazables.
- **Exportación a Excel Ejecutivo (`.xlsx`):** Archivo con fórmulas vivas, formato contable y hoja adicional de desglose por empresa.
