const { pool, query } = require('../config/db.cjs');

/**
 * Parsea la columna `sedes` de `farmacia.ajustes` (almacenada como texto separado por comas
 * o arreglo JSON) y devuelve un arreglo limpio de nombres de sedes sin duplicados.
 */
const parseSedesFarmacia = (rawSedes) => {
  if (!rawSedes) return [];

  let items = [];
  if (Array.isArray(rawSedes)) {
    items = rawSedes;
  } else if (typeof rawSedes === 'string') {
    const trimmed = rawSedes.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          items = parsed;
        } else {
          items = trimmed.split(',');
        }
      } catch {
        items = trimmed.split(',');
      }
    } else {
      items = trimmed.includes(',') ? trimmed.split(',') : trimmed.split(/\r?\n/);
    }
  }

  const seen = new Set();
  const result = [];
  for (const entry of items) {
    const label =
      typeof entry === 'string'
        ? entry.trim()
        : entry && typeof entry === 'object'
          ? String(entry.nombre ?? entry.sede ?? entry.label ?? '').trim()
          : '';
    if (label && !seen.has(label)) {
      seen.add(label);
      result.push(label);
    }
  }
  return result;
};

const getSedesFarmacia = async (req, res, next) => {
  try {
    const result = await query('SELECT sedes FROM farmacia.ajustes WHERE id_ajuste = 1');
    const rawSedes = result.rows[0]?.sedes ?? '';
    const sedes = parseSedesFarmacia(rawSedes);
    res.json(sedes);
  } catch (error) {
    next(error);
  }
};

/**
 * Ejecuta el alta transaccional completa de un nuevo medicamento de Farmacia por donación:
 * 1. farmacia.medicamentos
 * 2. farmacia.existencias
 * 3. donaciones.folios_maestros
 * 4. donaciones.detalle_operaciones
 * 5. farmacia.movimientos
 */
const ejecutarAltaMedicamentoTx = async (client, reqUsuario, payload) => {
  const nombre = String(payload.nombre ?? payload.nombre_item ?? '').trim();
  if (!nombre) {
    const err = new Error('El nombre del medicamento es requerido.');
    err.statusCode = 400;
    throw err;
  }

  const rawCantidad = payload.cantidad_actual ?? payload.cantidad;
  const cantidadActual = parseInt(rawCantidad, 10);
  if (!Number.isInteger(cantidadActual) || cantidadActual < 1) {
    const err = new Error('La cantidad inicial debe ser un número entero mayor o igual a 1.');
    err.statusCode = 400;
    throw err;
  }

  let stockMinimo = 10;
  if (
    payload.stock_minimo !== undefined &&
    payload.stock_minimo !== null &&
    String(payload.stock_minimo).trim() !== ''
  ) {
    const parsedMin = parseInt(payload.stock_minimo, 10);
    if (Number.isNaN(parsedMin) || parsedMin < 0) {
      const err = new Error('El stock mínimo debe ser un número mayor o igual a 0.');
      err.statusCode = 400;
      throw err;
    }
    stockMinimo = parsedMin;
  }

  const tipoMedicamento = String(payload.tipo_medicamento ?? '').trim() || null;
  const concentracion = String(payload.concentracion ?? '').trim() || null;
  const sede = String(payload.sede ?? '').trim() || null;
  const ubicacion = String(payload.ubicacion ?? '').trim() || null;
  const estante = String(payload.estante ?? '').trim() || null;
  const codigoBarras = String(payload.codigo_barras ?? '').trim() || null;
  const loteSerie = String(payload.lote_serie ?? '').trim() || null;
  const fechaCaducidad = String(payload.fecha_caducidad ?? '').trim() || null;

  const donanteTrim = String(payload.donante ?? '').trim();
  const obsRaw = String(payload.observaciones_generales ?? '').trim();
  const observacionesGenerales = obsRaw
    ? obsRaw
    : donanteTrim
      ? `Donante: ${donanteTrim}`
      : '';

  const idUsuarioActivo =
    reqUsuario?.id_usuario ||
    reqUsuario?.id ||
    payload.id_usuario_registra ||
    payload.id_usuario ||
    1;

  // Asegurar registro en donaciones.usuarios_config para respetar FK de folios_maestros
  await client.query(
    `INSERT INTO donaciones.usuarios_config (id_usuario, nombre, email, rol, idioma_pref, tema_pref)
     VALUES ($1, $2, $3, $4, 'es', 'light')
     ON CONFLICT (id_usuario) DO NOTHING`,
    [
      idUsuarioActivo,
      reqUsuario?.nombre || reqUsuario?.nombre_usuario || 'Usuario',
      reqUsuario?.email || reqUsuario?.correo || '',
      reqUsuario?.rol || 'Personal'
    ]
  );

  // 1. Insertar medicamento en farmacia.medicamentos
  const medRes = await client.query(
    `INSERT INTO farmacia.medicamentos
     (nombre, tipo_medicamento, stock_minimo, ubicacion, estante, codigo_barras, activo)
     VALUES ($1, $2, $3, $4, $5, $6, true)
     RETURNING id_medicamento`,
    [nombre, tipoMedicamento, stockMinimo, ubicacion, estante, codigoBarras]
  );
  const id_medicamento = medRes.rows[0].id_medicamento;

  // 2. Insertar stock inicial en farmacia.existencias
  const exRes = await client.query(
    `INSERT INTO farmacia.existencias
     (id_medicamento, cantidad_actual, concentracion, sede)
     VALUES ($1, $2, $3, $4)
     RETURNING id_existencia`,
    [id_medicamento, cantidadActual, concentracion, sede]
  );
  const id_existencia = exRes.rows[0].id_existencia;

  // 3. Crear folio maestro en donaciones.folios_maestros
  const fmRes = await client.query(
    `INSERT INTO donaciones.folios_maestros
     (tipo_movimiento, area_origen, id_usuario_registra, observaciones_generales, estatus_folio)
     VALUES ('ENTRADA', 'Farmacia', $1, $2, 'true')
     RETURNING id_folio`,
    [idUsuarioActivo, observacionesGenerales]
  );
  const id_folio = fmRes.rows[0].id_folio;

  // 4. Insertar detalle en donaciones.detalle_operaciones
  await client.query(
    `INSERT INTO donaciones.detalle_operaciones
     (id_folio, categoria, id_item_externo, nombre_item, cantidad, lote_serie, fecha_caducidad)
     VALUES ($1, 'MEDICAMENTO', $2, $3, $4, $5, $6)`,
    [id_folio, id_medicamento, nombre, cantidadActual, loteSerie, fechaCaducidad]
  );

  // 5. Insertar trazabilidad en farmacia.movimientos
  const folioTexto = `F-${id_folio}`;
  const observacionesMovimiento = observacionesGenerales || 'Entrada por donación';

  await client.query('SAVEPOINT sp_farmacia_mov');
  try {
    await client.query(
      `INSERT INTO farmacia.movimientos
       (id_existencia, tipo_movimiento, cantidad, id_usuario, observaciones, folio)
       VALUES ($1, 'entrada', $2, $3, $4, $5)`,
      [id_existencia, cantidadActual, idUsuarioActivo, observacionesMovimiento, folioTexto]
    );
    await client.query('RELEASE SAVEPOINT sp_farmacia_mov');
  } catch (movErr) {
    if (movErr && movErr.code === '23503' && movErr.constraint === 'movimientos_id_usuario_central_fkey') {
      await client.query('ROLLBACK TO SAVEPOINT sp_farmacia_mov');
      await client.query(
        `INSERT INTO farmacia.movimientos
         (id_existencia, tipo_movimiento, cantidad, id_usuario, observaciones, folio)
         VALUES ($1, 'entrada', $2, NULL, $3, $4)`,
        [id_existencia, cantidadActual, observacionesMovimiento, folioTexto]
      );
    } else {
      throw movErr;
    }
  }

  return {
    success: true,
    id_folio,
    id_medicamento,
    id_existencia
  };
};

const registrarMedicamentoFarmacia = async (req, res, next) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const resultado = await ejecutarAltaMedicamentoTx(client, req.usuario, req.body || {});
    await client.query('COMMIT');
    res.status(201).json(resultado);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    if (error.code === '23505' && error.constraint === 'medicamentos_codigo_barras_key') {
      return res.status(409).json({
        error: 'El código de barras ingresado ya está registrado en otro medicamento.'
      });
    }
    next(error);
  } finally {
    client.release();
  }
};

// Vista consolidada base para consultas de historial y folios
const vistaSQL = `
  SELECT * FROM (
    SELECT 
      fm.id_folio AS "Folio",
      fm.fecha_registro AS "Fecha_Sistema",
      UPPER(fm.tipo_movimiento) AS "Operacion",
      fm.area_origen AS "Modulo",
      det.nombre_item AS "Articulo",
      det.categoria AS "Categoria",
      det.cantidad AS "Cant",
      COALESCE(cp.nombre_solicitante, '-') AS "Beneficiario",
      COALESCE(cp.telefono_solicitante, '-') AS "Contacto",
      cp.fecha_hora_devolucion_pactada AS "Vencimiento_Prestamo",
      COALESCE(UPPER(cp.estatus_prestamo), 'COMPLETADO') AS "Estado_Prestamo",
      fm.id_usuario_registra::text AS "Registrado_Por",
      fm.observaciones_generales AS "observaciones_generales",
      fm.estatus_folio AS "Estatus_Folio",
      det.fecha_caducidad AS "Fecha_Caducidad"
    FROM donaciones.folios_maestros fm
    JOIN donaciones.detalle_operaciones det ON fm.id_folio = det.id_folio
    LEFT JOIN donaciones.control_prestamos cp ON fm.id_folio = cp.id_folio
  ) AS vista_unificada
`;

const getHistorial = async (req, res, next) => {
  try {
    const { search } = req.query;
    let sql = `${vistaSQL}`;
    const params = [];

    if (search && search.trim() !== '') {
      sql += ` WHERE "Folio"::TEXT ILIKE $1::TEXT OR "Beneficiario" ILIKE $1::TEXT OR "Articulo" ILIKE $1::TEXT OR "observaciones_generales" ILIKE $1::TEXT`;
      params.push(`%${search.trim()}%`);
    }

    sql += ' ORDER BY "Fecha_Sistema" DESC';

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const registrarMovimiento = async (req, res, next) => {
  const { folio, detalle, prestamo } = req.body;

  if (!folio || !detalle) {
    return res.status(400).json({ error: 'Estructura de datos incompleta: folio y detalle son requeridos.' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const idUsuarioActivo = req.usuario?.id_usuario || folio.id_usuario_registra || 1;
    const areaOrigen = folio.area_origen || 'Farmacia';

    // Si registrarMovimiento recibe un alta de nuevo medicamento de Farmacia
    if (areaOrigen === 'Farmacia' && (req.body.medicamento || detalle.es_nuevo_medicamento)) {
      const medPayload = {
        ...(req.body.medicamento || {}),
        nombre: req.body.medicamento?.nombre ?? detalle.nombre ?? detalle.nombre_item,
        tipo_medicamento: req.body.medicamento?.tipo_medicamento ?? detalle.tipo_medicamento,
        concentracion: req.body.medicamento?.concentracion ?? detalle.concentracion,
        cantidad_actual: req.body.medicamento?.cantidad_actual ?? detalle.cantidad_actual ?? detalle.cantidad,
        stock_minimo: req.body.medicamento?.stock_minimo ?? detalle.stock_minimo,
        sede: req.body.medicamento?.sede ?? detalle.sede,
        ubicacion: req.body.medicamento?.ubicacion ?? detalle.ubicacion,
        estante: req.body.medicamento?.estante ?? detalle.estante,
        codigo_barras: req.body.medicamento?.codigo_barras ?? detalle.codigo_barras,
        lote_serie: detalle.lote_serie ?? req.body.medicamento?.lote_serie,
        fecha_caducidad: detalle.fecha_caducidad ?? req.body.medicamento?.fecha_caducidad,
        observaciones_generales: folio.observaciones_generales,
        donante: req.body.medicamento?.donante ?? folio.donante,
        id_usuario_registra: idUsuarioActivo
      };
      const resultadoFarmacia = await ejecutarAltaMedicamentoTx(client, req.usuario, medPayload);
      await client.query('COMMIT');
      return res.status(201).json(resultadoFarmacia);
    }

    const esAltaNuevoOrtopedia =
      areaOrigen === 'Ortopedia' &&
      !detalle.id_item_externo &&
      (folio.tipo_movimiento || 'ENTRADA').toUpperCase() === 'ENTRADA';

    const movUpper = esAltaNuevoOrtopedia
      ? 'ENTRADA'
      : (folio.tipo_movimiento || 'ENTRADA').toUpperCase();

    let idItemExternoFinal = detalle.id_item_externo || null;
    let categoriaFinal = detalle.categoria || 'MEDICAMENTO';
    let nombreItemFinal = detalle.nombre_item || 'Desconocido';
    let cantNum = Math.max(1, parseInt(detalle.cantidad) || 1);
    let loteSerieFinal = detalle.lote_serie || null;
    let estadoFisicoFinal = detalle.estado_fisico || detalle.estado_fisico_entrega || null;
    let codigoGenerado = null;

    // Alta individual de nuevo aparato en ortopedia.inventario
    if (esAltaNuevoOrtopedia) {
      let catRow = null;
      const rawCatId = detalle.categoria_id ?? detalle.id_categoria;

      if (rawCatId !== undefined && rawCatId !== null && String(rawCatId).trim() !== '' && !Number.isNaN(Number(rawCatId))) {
        const catRes = await client.query(
          'SELECT id_categoria, categoria, abreviacion FROM ortopedia.categorias WHERE id_categoria = $1 FOR UPDATE',
          [Number(rawCatId)]
        );
        catRow = catRes.rows[0] || null;
      }

      if (!catRow && detalle.categoria) {
        const catText = String(detalle.categoria).trim();
        const catRes = await client.query(
          `SELECT id_categoria, categoria, abreviacion
           FROM ortopedia.categorias
           WHERE LOWER(TRIM(categoria)) = LOWER($1)
              OR LOWER(TRIM(abreviacion)) = LOWER($1)
              OR id_categoria::text = $1
           LIMIT 1
           FOR UPDATE`,
          [catText]
        );
        catRow = catRes.rows[0] || null;
      }

      if (!catRow) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Categoría de ortopedia inválida o no encontrada.' });
      }

      const nombreAparato = String(detalle.nombre_item || '').trim();
      if (!nombreAparato) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'El nombre del aparato ortopédico es requerido.' });
      }

      const abrev = String(catRow.abreviacion).trim().toUpperCase();
      const categoriaNombre = String(catRow.categoria).trim();

      const codesRes = await client.query(
        'SELECT codigo_articulo FROM ortopedia.inventario WHERE codigo_articulo LIKE $1',
        [`${abrev}-%`]
      );

      let maxSeq = 0;
      const escapedAbrev = abrev.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const codeRegex = new RegExp(`^${escapedAbrev}-(\\d+)$`, 'i');
      for (const row of codesRes.rows) {
        const match = String(row.codigo_articulo || '').trim().match(codeRegex);
        if (match) {
          const seq = parseInt(match[1], 10);
          if (!Number.isNaN(seq) && seq > maxSeq) {
            maxSeq = seq;
          }
        }
      }

      codigoGenerado = `${abrev}-${String(maxSeq + 1).padStart(3, '0')}`;
      const descripcionAparato =
        detalle.descripcion !== undefined && detalle.descripcion !== null
          ? String(detalle.descripcion).trim()
          : '';
      const estadoFisicoOrtopedia = String(estadoFisicoFinal || 'Bueno').trim() || 'Bueno';

      const invInsertRes = await client.query(
        `INSERT INTO ortopedia.inventario
         (codigo_articulo, nombre, descripcion, categoria, cantidad_total, cantidad_disponible, estado_fisico)
         VALUES ($1, $2, $3, $4, 1, 1, $5)
         RETURNING id_articulo, codigo_articulo`,
        [codigoGenerado, nombreAparato, descripcionAparato, categoriaNombre, estadoFisicoOrtopedia]
      );

      idItemExternoFinal = invInsertRes.rows[0].id_articulo;
      categoriaFinal = categoriaNombre;
      nombreItemFinal = nombreAparato;
      cantNum = 1;
      loteSerieFinal = detalle.lote_serie || codigoGenerado;
      estadoFisicoFinal = estadoFisicoOrtopedia;
    }

    // 1. Inserción de cabecera en folios_maestros
    const fmQuery = `
      INSERT INTO donaciones.folios_maestros 
      (tipo_movimiento, area_origen, id_usuario_registra, observaciones_generales, estatus_folio)
      VALUES ($1, $2, $3, $4, $5) RETURNING id_folio;
    `;
    const fmValues = [
      movUpper,
      areaOrigen,
      idUsuarioActivo,
      folio.observaciones_generales || '',
      String(folio.estatus_folio ?? 'true')
    ];
    const fmResult = await client.query(fmQuery, fmValues);
    const id_folio = fmResult.rows[0].id_folio;

    // 2. Inserción de detalle
    const doQuery = `
      INSERT INTO donaciones.detalle_operaciones 
      (id_folio, categoria, id_item_externo, nombre_item, cantidad, lote_serie, estado_fisico_entrega, fecha_caducidad)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
    `;
    const doValues = [
      id_folio,
      categoriaFinal,
      idItemExternoFinal,
      nombreItemFinal,
      cantNum,
      loteSerieFinal,
      estadoFisicoFinal,
      detalle.fecha_caducidad || null
    ];
    await client.query(doQuery, doValues);

    // 3. Control de préstamos si aplica
    if (movUpper === 'PRESTAMO' && prestamo) {
      const cpQuery = `
        INSERT INTO donaciones.control_prestamos 
        (id_folio, nombre_solicitante, telefono_solicitante, fecha_hora_prestamo, fecha_hora_devolucion_pactada, fecha_hora_devolucion_real, estatus_prestamo, notas_devolucion)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
      `;
      const cpValues = [
        id_folio,
        prestamo.nombre_solicitante || 'Sin Nombre',
        prestamo.telefono_solicitante || null,
        prestamo.fecha_hora_prestamo ? new Date(prestamo.fecha_hora_prestamo).toISOString() : new Date().toISOString(),
        prestamo.fecha_hora_devolucion_pactada ? new Date(prestamo.fecha_hora_devolucion_pactada).toISOString() : null,
        null,
        String(prestamo.estatus_prestamo || 'ACTIVO'),
        prestamo.notes_devolucion || prestamo.notas_devolucion || null
      ];
      await client.query(cpQuery, cpValues);
    }

    // 4. 🌟 Sincronización Automática de Stock en Ortopedia (solo para artículos existentes de Ortopedia)
    if (areaOrigen === 'Ortopedia' && !esAltaNuevoOrtopedia && detalle.id_item_externo) {
      if (movUpper === 'SALIDA' || movUpper === 'PRESTAMO') {
        await client.query(
          'UPDATE ortopedia.inventario SET cantidad_disponible = GREATEST(0, cantidad_disponible - $1) WHERE id_articulo = $2',
          [cantNum, detalle.id_item_externo]
        );
      } else if (movUpper === 'ENTRADA') {
        await client.query(
          'UPDATE ortopedia.inventario SET cantidad_disponible = cantidad_disponible + $1 WHERE id_articulo = $2',
          [cantNum, detalle.id_item_externo]
        );
      }
    }

    await client.query('COMMIT');
    res.status(201).json({
      success: true,
      id_folio: id_folio,
      ...(codigoGenerado ? { codigo: codigoGenerado } : {})
    });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    if (error.code === '23505' && error.constraint === 'medicamentos_codigo_barras_key') {
      return res.status(409).json({
        error: 'El código de barras ingresado ya está registrado en otro medicamento.'
      });
    }
    next(error);
  } finally {
    client.release();
  }
};

const actualizarFolio = async (req, res, next) => {
  const { id } = req.params;
  const { area_origen, nombre_item, cantidad, observaciones_generales } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const prevResult = await client.query(
      `SELECT fm.tipo_movimiento, fm.area_origen, det.id_item_externo, det.cantidad
       FROM donaciones.folios_maestros fm
       LEFT JOIN donaciones.detalle_operaciones det ON fm.id_folio = det.id_folio
       WHERE fm.id_folio = $1`,
      [id]
    );

    if (prevResult.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Folio no encontrado' });
    }

    const prevRow = prevResult.rows[0];
    const movUpper = (prevRow.tipo_movimiento || '').toUpperCase();
    const cantidadAnterior = parseInt(prevRow.cantidad) || 0;
    const nuevaCantidad = Math.max(1, parseInt(cantidad) || 1);

    await client.query(
      'UPDATE donaciones.folios_maestros SET area_origen = $1, observaciones_generales = $2 WHERE id_folio = $3 RETURNING *',
      [area_origen, observaciones_generales, id]
    );

    await client.query(
      'UPDATE donaciones.detalle_operaciones SET nombre_item = $1, cantidad = $2 WHERE id_folio = $3',
      [nombre_item, nuevaCantidad, id]
    );

    if (prevRow.id_item_externo && nuevaCantidad !== cantidadAnterior) {
      const diferencia = nuevaCantidad - cantidadAnterior;
      if (prevRow.area_origen === 'Farmacia') {
        if (movUpper === 'ENTRADA') {
          await client.query(
            `UPDATE farmacia.existencias
             SET cantidad_actual = GREATEST(0, cantidad_actual + $1)
             WHERE id_existencia = (
               SELECT id_existencia FROM farmacia.existencias
               WHERE id_medicamento = $2
               ORDER BY id_existencia ASC LIMIT 1
             )`,
            [diferencia, prevRow.id_item_externo]
          );
        }
      } else {
        if (movUpper === 'ENTRADA') {
          await client.query(
            'UPDATE ortopedia.inventario SET cantidad_disponible = GREATEST(0, cantidad_disponible + $1) WHERE id_articulo = $2',
            [diferencia, prevRow.id_item_externo]
          );
        } else if (movUpper === 'SALIDA' || movUpper === 'PRESTAMO') {
          await client.query(
            'UPDATE ortopedia.inventario SET cantidad_disponible = GREATEST(0, cantidad_disponible - $1) WHERE id_articulo = $2',
            [diferencia, prevRow.id_item_externo]
          );
        }
      }
    }

    await client.query('COMMIT');
    res.json({ success: true, message: 'Registro actualizado correctamente' });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    if (error.code === '23505' && error.constraint === 'medicamentos_codigo_barras_key') {
      return res.status(409).json({
        error: 'El código de barras ingresado ya está registrado en otro medicamento.'
      });
    }
    next(error);
  } finally {
    client.release();
  }
};

const eliminarFolio = async (req, res, next) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const infoResult = await client.query(
      `SELECT fm.tipo_movimiento, fm.area_origen, det.id_item_externo, det.cantidad, cp.estatus_prestamo
       FROM donaciones.folios_maestros fm
       LEFT JOIN donaciones.detalle_operaciones det ON fm.id_folio = det.id_folio
       LEFT JOIN donaciones.control_prestamos cp ON fm.id_folio = cp.id_folio
       WHERE fm.id_folio = $1`,
      [id]
    );

    if (infoResult.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Folio no encontrado' });
    }

    const { tipo_movimiento, area_origen, id_item_externo, cantidad, estatus_prestamo } = infoResult.rows[0];
    const movUpper = (tipo_movimiento || '').toUpperCase();
    const cantNum = Math.max(0, parseInt(cantidad) || 0);
    const estatusPrestamoUpper = (estatus_prestamo || '').toUpperCase();

    if (id_item_externo && cantNum > 0) {
      if (area_origen === 'Farmacia') {
        if (movUpper === 'ENTRADA') {
          await client.query(
            `UPDATE farmacia.existencias
             SET cantidad_actual = GREATEST(0, cantidad_actual - $1)
             WHERE id_existencia = (
               SELECT id_existencia FROM farmacia.existencias
               WHERE id_medicamento = $2
               ORDER BY id_existencia ASC LIMIT 1
             )`,
            [cantNum, id_item_externo]
          );
        }
      } else {
        if (movUpper === 'ENTRADA') {
          await client.query(
            'UPDATE ortopedia.inventario SET cantidad_disponible = GREATEST(0, cantidad_disponible - $1) WHERE id_articulo = $2',
            [cantNum, id_item_externo]
          );
        } else if (movUpper === 'SALIDA') {
          await client.query(
            'UPDATE ortopedia.inventario SET cantidad_disponible = cantidad_disponible + $1 WHERE id_articulo = $2',
            [cantNum, id_item_externo]
          );
        } else if (movUpper === 'PRESTAMO' && estatusPrestamoUpper !== 'DEVUELTO') {
          await client.query(
            'UPDATE ortopedia.inventario SET cantidad_disponible = cantidad_disponible + $1 WHERE id_articulo = $2',
            [cantNum, id_item_externo]
          );
        }
      }
    }

    await client.query('DELETE FROM donaciones.control_prestamos WHERE id_folio = $1', [id]);
    await client.query('DELETE FROM donaciones.detalle_operaciones WHERE id_folio = $1', [id]);
    await client.query('DELETE FROM donaciones.folios_maestros WHERE id_folio = $1', [id]);

    await client.query('COMMIT');
    res.json({ success: true, message: 'Registro eliminado correctamente' });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    if (error.code === '23505' && error.constraint === 'medicamentos_codigo_barras_key') {
      return res.status(409).json({
        error: 'El código de barras ingresado ya está registrado en otro medicamento.'
      });
    }
    next(error);
  } finally {
    client.release();
  }
};

module.exports = {
  vistaSQL,
  parseSedesFarmacia,
  getSedesFarmacia,
  registrarMedicamentoFarmacia,
  getHistorial,
  registrarMovimiento,
  actualizarFolio,
  eliminarFolio
};
