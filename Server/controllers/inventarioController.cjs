const { query } = require('../config/db.cjs');

/**
 * Obtiene el inventario consolidado real desde los esquemas de Ortopedia y Farmacia:
 * - ortopedia.inventario: usa `cantidad_disponible` como stock real. Como la tabla no tiene
 *   columna de stock mínimo, se calcula un umbral dinámico del 20% sobre `cantidad_total`
 *   con piso mínimo de 1 unidad (`GREATEST(1, CEIL(COALESCE(cantidad_total, 1) * 0.2))::int`).
 * - farmacia.medicamentos + farmacia.existencias: filtra medicamentos activos y suma
 *   `existencias.cantidad_actual` mediante LEFT JOIN sobre `id_medicamento`, usando `stock_minimo` real.
 * - farmacia.insumos: en el esquema real `farmacia.existencias` solo tiene FK hacia `id_medicamento`
 *   (no hacia `insumos`); `farmacia.insumos` almacena su stock real directamente en `cantidad_actual`
 *   y no cuenta con columna de stock mínimo, por lo que se aplica un umbral base de 20 unidades.
 */
const getInventarioConsolidado = async (req, res, next) => {
  try {
    const sql = `
      SELECT
        category,
        name,
        subcategory,
        stock,
        minimum,
        codigo,
        estado_fisico
      FROM (
        SELECT
          'Ortopedia' AS category,
          o.nombre AS name,
          COALESCE(NULLIF(TRIM(o.categoria), ''), 'Ortopedia') AS subcategory,
          COALESCE(o.cantidad_disponible, 0)::int AS stock,
          GREATEST(1, CEIL(COALESCE(o.cantidad_total, 1) * 0.2))::int AS minimum,
          o.codigo_articulo AS codigo,
          o.estado_fisico AS estado_fisico
        FROM ortopedia.inventario o

        UNION ALL

        SELECT
          'Farmacia' AS category,
          m.nombre AS name,
          COALESCE(NULLIF(TRIM(m.tipo_medicamento), ''), 'Medicamento') AS subcategory,
          COALESCE(SUM(e.cantidad_actual), 0)::int AS stock,
          COALESCE(m.stock_minimo, 0)::int AS minimum,
          NULL::varchar AS codigo,
          NULL::varchar AS estado_fisico
        FROM farmacia.medicamentos m
        LEFT JOIN farmacia.existencias e ON e.id_medicamento = m.id_medicamento
        WHERE COALESCE(m.activo, true) = true
        GROUP BY m.id_medicamento, m.nombre, m.tipo_medicamento, m.stock_minimo

        UNION ALL

        SELECT
          'Farmacia' AS category,
          i.nombre_insumo AS name,
          COALESCE(NULLIF(TRIM(i.tipo_insumo), ''), 'Insumo') AS subcategory,
          COALESCE(i.cantidad_actual, 0)::int AS stock,
          20::int AS minimum,
          NULL::varchar AS codigo,
          NULL::varchar AS estado_fisico
        FROM farmacia.insumos i
      ) AS inventario_consolidado
      ORDER BY
        CASE WHEN category = 'Ortopedia' THEN 1 ELSE 2 END,
        subcategory ASC,
        name ASC
    `;
    const result = await query(sql);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getInventarioConsolidado
};
