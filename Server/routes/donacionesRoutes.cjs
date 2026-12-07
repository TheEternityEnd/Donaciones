const express = require('express');
const router = express.Router();
const controller = require('../controllers/donacionesController.cjs');

// Historial
router.get(['/historial', '/donaciones/historial'], controller.getHistorial);

// Catálogo de sedes de Farmacia (desde farmacia.ajustes)
router.get([
  '/farmacia/sedes',
  '/farmacia-sedes',
  '/donaciones/farmacia-sedes',
  '/donaciones/farmacia/sedes'
], controller.getSedesFarmacia);

// Registro transaccional de nuevos medicamentos de Farmacia
router.post([
  '/farmacia/medicamentos',
  '/farmacia-medicamentos',
  '/donaciones/farmacia-medicamentos',
  '/donaciones/farmacia/medicamentos'
], controller.registrarMedicamentoFarmacia);

// Registro de movimientos
router.post(['/registrar', '/donaciones/registrar'], controller.registrarMovimiento);

// Actualización de folios
router.put(['/actualizar/:id', '/donaciones/actualizar/:id'], controller.actualizarFolio);

// Eliminación de folios
router.delete(['/eliminar/:id', '/donaciones/eliminar/:id'], controller.eliminarFolio);

module.exports = router;
