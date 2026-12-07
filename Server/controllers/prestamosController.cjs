const { pool, query } = require('../config/db.cjs');

const getPrestamosActivos = async (req, res, next) => {
  try {
    const sql = `
      SELECT 
        p.id_prestamo AS id_folio,
        COALESCE(inv.nombre, 'Equipo ortopédico') AS nombre_item,
        COALESCE(b.nombre_completo, 'Beneficiario') AS nombre_solicitante,
        p.fecha_prestamo AS fecha_hora_prestamo,
        p.fecha_limite_devolucion AS fecha_hora_devolucion_pactada,
        p.estado_prestamo AS estatus_prestamo,
        'true' AS estatus_folio
      FROM ortopedia.prestamos p
      LEFT JOIN ortopedia.inventario inv ON p.id_articulo = inv.id_articulo
      LEFT JOIN ortopedia.beneficiarios b ON p.id_beneficiario = b.id_beneficiario
      WHERE LOWER(TRIM(COALESCE(p.estado_prestamo, ''))) NOT IN ('devuelto', 'cancelado', 'finalizado')
      ORDER BY p.fecha_prestamo DESC
    `;
    const result = await query(sql);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getPrestamosMora = async (req, res, next) => {
  try {
    const sql = `
      SELECT 
        p.id_prestamo AS id_folio,
        COALESCE(inv.nombre, 'Equipo ortopédico') AS nombre_item,
        COALESCE(b.nombre_completo, 'Beneficiario') AS nombre_solicitante,
        p.fecha_prestamo AS fecha_hora_prestamo,
        p.fecha_limite_devolucion AS fecha_hora_devolucion_pactada,
        p.estado_prestamo AS estatus_prestamo,
        'true' AS estatus_folio
      FROM ortopedia.prestamos p
      LEFT JOIN ortopedia.inventario inv ON p.id_articulo = inv.id_articulo
      LEFT JOIN ortopedia.beneficiarios b ON p.id_beneficiario = b.id_beneficiario
      WHERE p.fecha_limite_devolucion < CURRENT_DATE
        AND LOWER(TRIM(COALESCE(p.estado_prestamo, ''))) NOT IN ('devuelto', 'cancelado', 'finalizado')
      ORDER BY p.fecha_limite_devolucion ASC
    `;
    const result = await query(sql);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const devolucionPrestamo = async (req, res, next) => {
  const { id_folio, notas } = req.body;
  if (!id_folio) {
    return res.status(400).json({ error: 'id_folio es requerido para registrar la devolución.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const updatePrestamoSql = `
      UPDATE donaciones.control_prestamos 
      SET estatus_prestamo = 'DEVUELTO', 
          notas_devolucion = $1, 
          fecha_hora_devolucion_real = CURRENT_TIMESTAMP 
      WHERE id_folio = $2 
      RETURNING *;
    `;
    const result = await client.query(updatePrestamoSql, [notas || null, id_folio]);

    if (result.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Préstamo no encontrado' });
    }

    // Reintegrar stock al inventario de ortopedia si existe el item externo
    const detalleSql = `
      SELECT id_item_externo, cantidad 
      FROM donaciones.detalle_operaciones 
      WHERE id_folio = $1;
    `;
    const detalleResult = await client.query(detalleSql, [id_folio]);
    if (detalleResult.rows.length > 0) {
      const { id_item_externo, cantidad } = detalleResult.rows[0];
      if (id_item_externo) {
        await client.query(
          `UPDATE ortopedia.inventario 
           SET cantidad_disponible = cantidad_disponible + $1 
           WHERE id_articulo = $2`,
          [cantidad || 1, id_item_externo]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ success: true, message: 'Devolución registrada y stock reintegrado correctamente.' });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
};

module.exports = {
  getPrestamosActivos,
  getPrestamosMora,
  devolucionPrestamo
};
