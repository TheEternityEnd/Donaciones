import { useState, useEffect } from "react";
import { Pill, MapPin, HeartHandshake, RotateCcw, CheckCircle2, Loader2 } from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../contexts/AuthContext";
import { storage } from "../components/data/Storage";
import { toast } from "sonner";

const MEDICINE_TYPES = [
  { value: "Analgésico", es: "Analgésico", en: "Analgesic" },
  { value: "Antibiótico", es: "Antibiótico", en: "Antibiotic" },
  { value: "Antiinflamatorio", es: "Antiinflamatorio", en: "Anti-inflammatory" },
  { value: "Antihipertensivo", es: "Antihipertensivo", en: "Antihypertensive" },
  { value: "Antidiabético", es: "Antidiabético", en: "Antidiabetic" },
  { value: "Antihistamínico", es: "Antihistamínico", en: "Antihistamine" },
  { value: "Antiácido", es: "Antiácido", en: "Antacid" },
  { value: "Antimicótico", es: "Antimicótico", en: "Antifungal" },
  { value: "Antiviral", es: "Antiviral", en: "Antiviral" },
  { value: "Broncodilatador", es: "Broncodilatador", en: "Bronchodilator" },
  { value: "Dermatológico", es: "Dermatológico", en: "Dermatological" },
  { value: "Gastrointestinal", es: "Gastrointestinal", en: "Gastrointestinal" },
  { value: "Oftálmico", es: "Oftálmico", en: "Ophthalmic" },
  { value: "Vascular", es: "Vascular", en: "Vascular" },
  { value: "Vitaminas y Suplementos", es: "Vitaminas y Suplementos", en: "Vitamins & Supplements" },
  { value: "Por clasificar", es: "Por clasificar", en: "Unclassified" },
] as const;

const translations = {
  es: {
    title: "Registrar Nuevo Medicamento",
    subtitle: "Alta directa en inventario de Farmacia con generación automática de folio de entrada por donación.",
    badge: "Entrada por Donación • Farmacia",
    sectionMedicine: "Datos del Medicamento",
    sectionMedicineDesc: "Identificación general, clasificación terapéutica y presentación.",
    sectionInventory: "Inventario y Ubicación",
    sectionInventoryDesc: "Existencia inicial, punto de reorden y ubicación física en sede.",
    sectionDonation: "Datos de Donación",
    sectionDonationDesc: "Trazabilidad de lote, vigencia y origen de la donación.",
    nombre: "Nombre del Medicamento",
    nombrePlaceholder: "Ej: Amoxicilina, Paracetamol, Losartán",
    tipoMedicamento: "Tipo de Medicamento",
    selectTipo: "Selecciona un tipo",
    concentracion: "Concentración",
    concentracionPlaceholder: "Ej: 500mg, 100mg/5ml, Caja c/20 tabletas",
    codigoBarras: "Código de Barras (opcional)",
    codigoBarrasPlaceholder: "Ej: 7501234567890",
    cantidadActual: "Cantidad Inicial",
    cantidadPlaceholder: "Ej: 25",
    stockMinimo: "Stock Mínimo",
    stockMinimoPlaceholder: "10",
    sede: "Sede",
    loadingSedes: "Cargando sedes...",
    selectSede: "Selecciona una sede",
    noSedes: "Sin sedes configuradas",
    ubicacion: "Ubicación (opcional)",
    ubicacionPlaceholder: "Ej: Farmacia General",
    estante: "Estante (opcional)",
    estantePlaceholder: "Ej: Estante A-2",
    loteSerie: "Lote / Serie (opcional)",
    loteSeriePlaceholder: "Ej: LOT-2026-09A",
    fechaCaducidad: "Fecha de Caducidad (opcional)",
    donante: "Donante (opcional)",
    donantePlaceholder: "Ej: Cruz Roja Internacional, Donador Particular",
    clearForm: "Limpiar Formulario",
    submit: "Registrar Medicamento",
    submitting: "Registrando...",
    requiredHint: "Los campos marcados con * son obligatorios.",
    successTitle: "Medicamento registrado exitosamente",
    folioGenerated: "Folio generado:",
    errorTitle: "No se pudo registrar el medicamento",
    errorValidationName: "Ingresa el nombre del medicamento.",
    errorValidationQty: "La cantidad inicial debe ser al menos 1.",
    errorValidationMin: "El stock mínimo no puede ser negativo.",
    errorValidationSede: "Selecciona una sede para registrar la existencia.",
    serverErrorDesc: "Ocurrió un problema de conexión con el servidor.",
  },
  en: {
    title: "Register New Medicine",
    subtitle: "Direct registration into Pharmacy inventory with automatic donation entry folio generation.",
    badge: "Donation Entry • Pharmacy",
    sectionMedicine: "Medicine Information",
    sectionMedicineDesc: "General identification, therapeutic classification, and strength.",
    sectionInventory: "Inventory & Location",
    sectionInventoryDesc: "Initial stock, reorder threshold, and physical branch location.",
    sectionDonation: "Donation Details",
    sectionDonationDesc: "Batch traceability, expiration date, and donation source.",
    nombre: "Medicine Name",
    nombrePlaceholder: "Ex: Amoxicillin, Acetaminophen, Losartan",
    tipoMedicamento: "Medicine Type",
    selectTipo: "Select a type",
    concentracion: "Concentration / Strength",
    concentracionPlaceholder: "Ex: 500mg, 100mg/5ml, Box of 20 tablets",
    codigoBarras: "Barcode (optional)",
    codigoBarrasPlaceholder: "Ex: 7501234567890",
    cantidadActual: "Initial Quantity",
    cantidadPlaceholder: "Ex: 25",
    stockMinimo: "Minimum Stock",
    stockMinimoPlaceholder: "10",
    sede: "Branch (Sede)",
    loadingSedes: "Loading branches...",
    selectSede: "Select a branch",
    noSedes: "No branches configured",
    ubicacion: "Location (optional)",
    ubicacionPlaceholder: "Ex: General Pharmacy",
    estante: "Shelf (optional)",
    estantePlaceholder: "Ex: Shelf A-2",
    loteSerie: "Batch / Serial (optional)",
    loteSeriePlaceholder: "Ex: LOT-2026-09A",
    fechaCaducidad: "Expiration Date (optional)",
    donante: "Donor (optional)",
    donantePlaceholder: "Ex: International Red Cross, Private Donor",
    clearForm: "Clear Form",
    submit: "Register Medicine",
    submitting: "Registering...",
    requiredHint: "Fields marked with * are required.",
    successTitle: "Medicine registered successfully",
    folioGenerated: "Folio generated:",
    errorTitle: "Could not register medicine",
    errorValidationName: "Please enter the medicine name.",
    errorValidationQty: "Initial quantity must be at least 1.",
    errorValidationMin: "Minimum stock cannot be negative.",
    errorValidationSede: "Please select a branch to register stock.",
    serverErrorDesc: "A connection error occurred while contacting the server.",
  },
};

export function RegisterMedicine() {
  const { language } = useTheme();
  const { user } = useAuth();
  const t = translations[language];

  const [sedes, setSedes] = useState<string[]>([]);
  const [loadingSedes, setLoadingSedes] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    nombre: "",
    tipo_medicamento: "Analgésico",
    concentracion: "",
    cantidad_actual: "",
    stock_minimo: "10",
    sede: "",
    ubicacion: "",
    estante: "",
    codigo_barras: "",
    lote_serie: "",
    fecha_caducidad: "",
    donante: "",
  });

  useEffect(() => {
    if (!user) return;
    let active = true;

    const loadSedes = async () => {
      setLoadingSedes(true);
      try {
        const list = await storage.getSedesFarmacia();
        if (active) {
          setSedes(list);
          if (list.length > 0) {
            setFormData((prev) => ({
              ...prev,
              sede: prev.sede || list[0],
            }));
          }
        }
      } catch (error) {
        console.error("Error cargando sedes de Farmacia:", error);
      } finally {
        if (active) {
          setLoadingSedes(false);
        }
      }
    };

    loadSedes();
    return () => {
      active = false;
    };
  }, [user]);

  const resetForm = () => {
    setFormData({
      nombre: "",
      tipo_medicamento: "Analgésico",
      concentracion: "",
      cantidad_actual: "",
      stock_minimo: "10",
      sede: sedes[0] || "",
      ubicacion: "",
      estante: "",
      codigo_barras: "",
      lote_serie: "",
      fecha_caducidad: "",
      donante: "",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nombreTrim = formData.nombre.trim();
    if (!nombreTrim) {
      toast.error(t.errorTitle, { description: t.errorValidationName });
      return;
    }

    const cantidadNum = parseInt(formData.cantidad_actual, 10);
    if (Number.isNaN(cantidadNum) || cantidadNum < 1) {
      toast.error(t.errorTitle, { description: t.errorValidationQty });
      return;
    }

    const stockMinNum =
      formData.stock_minimo.trim() === "" ? 10 : parseInt(formData.stock_minimo, 10);
    if (Number.isNaN(stockMinNum) || stockMinNum < 0) {
      toast.error(t.errorTitle, { description: t.errorValidationMin });
      return;
    }

    if (sedes.length > 0 && !formData.sede.trim()) {
      toast.error(t.errorTitle, { description: t.errorValidationSede });
      return;
    }

    setSubmitting(true);
    try {
      const donanteTrim = formData.donante.trim();
      const response = await storage.registrarMedicamentoFarmacia({
        nombre: nombreTrim,
        tipo_medicamento: formData.tipo_medicamento.trim() || undefined,
        concentracion: formData.concentracion.trim() || undefined,
        cantidad_actual: cantidadNum,
        stock_minimo: stockMinNum,
        sede: formData.sede.trim() || undefined,
        ubicacion: formData.ubicacion.trim() || undefined,
        estante: formData.estante.trim() || undefined,
        codigo_barras: formData.codigo_barras.trim() || undefined,
        lote_serie: formData.lote_serie.trim() || undefined,
        fecha_caducidad: formData.fecha_caducidad || undefined,
        donante: donanteTrim || undefined,
        observaciones_generales: donanteTrim ? `Donante: ${donanteTrim}` : undefined,
      });

      if (response.success && response.id_folio) {
        toast.success(t.successTitle, {
          description: `${t.folioGenerated} F-${response.id_folio}`,
        });
        window.dispatchEvent(new Event("donationsUpdated"));
        resetForm();
      } else {
        toast.error(t.errorTitle, {
          description: response.error || t.serverErrorDesc,
        });
      }
    } catch (error) {
      console.error("Error registrando nuevo medicamento:", error);
      toast.error(t.errorTitle, {
        description: t.serverErrorDesc,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const selectClassName =
    "w-full h-10 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1798BC]/40 focus:border-[#1798BC] transition-colors";

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t.title}</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{t.subtitle}</p>
        </div>
        <Badge className="self-start sm:self-auto bg-[#1798BC]/10 text-[#1798BC] dark:bg-[#1798BC]/20 dark:text-[#38bdf8] border border-[#1798BC]/20 px-3 py-1 text-xs font-semibold">
          {t.badge}
        </Badge>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Datos del Medicamento */}
        <Card className="p-6 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="flex items-start gap-3 pb-4 mb-5 border-b border-gray-200 dark:border-gray-700">
            <div className="w-10 h-10 rounded-lg bg-[#1798BC]/10 flex items-center justify-center flex-shrink-0">
              <Pill className="w-5 h-5 text-[#1798BC]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                {t.sectionMedicine}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {t.sectionMedicineDesc}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label htmlFor="med-nombre" className="text-gray-700 dark:text-gray-200">
                {t.nombre} <span className="text-red-500">*</span>
              </Label>
              <Input
                id="med-nombre"
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                placeholder={t.nombrePlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="med-tipo" className="text-gray-700 dark:text-gray-200">
                {t.tipoMedicamento}
              </Label>
              <select
                id="med-tipo"
                value={formData.tipo_medicamento}
                onChange={(e) => setFormData({ ...formData, tipo_medicamento: e.target.value })}
                className={selectClassName}
              >
                {MEDICINE_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item[language]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="med-concentracion" className="text-gray-700 dark:text-gray-200">
                {t.concentracion}
              </Label>
              <Input
                id="med-concentracion"
                value={formData.concentracion}
                onChange={(e) => setFormData({ ...formData, concentracion: e.target.value })}
                placeholder={t.concentracionPlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="med-codigo-barras" className="text-gray-700 dark:text-gray-200">
                {t.codigoBarras}
              </Label>
              <Input
                id="med-codigo-barras"
                value={formData.codigo_barras}
                onChange={(e) => setFormData({ ...formData, codigo_barras: e.target.value })}
                placeholder={t.codigoBarrasPlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
            </div>
          </div>
        </Card>

        {/* Section 2: Inventario y Ubicación */}
        <Card className="p-6 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="flex items-start gap-3 pb-4 mb-5 border-b border-gray-200 dark:border-gray-700">
            <div className="w-10 h-10 rounded-lg bg-[#1798BC]/10 flex items-center justify-center flex-shrink-0">
              <MapPin className="w-5 h-5 text-[#1798BC]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                {t.sectionInventory}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {t.sectionInventoryDesc}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="space-y-2">
              <Label htmlFor="med-cantidad" className="text-gray-700 dark:text-gray-200">
                {t.cantidadActual} <span className="text-red-500">*</span>
              </Label>
              <Input
                id="med-cantidad"
                type="number"
                min={1}
                step={1}
                value={formData.cantidad_actual}
                onChange={(e) => setFormData({ ...formData, cantidad_actual: e.target.value })}
                placeholder={t.cantidadPlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="med-stock-minimo" className="text-gray-700 dark:text-gray-200">
                {t.stockMinimo}
              </Label>
              <Input
                id="med-stock-minimo"
                type="number"
                min={0}
                step={1}
                value={formData.stock_minimo}
                onChange={(e) => setFormData({ ...formData, stock_minimo: e.target.value })}
                placeholder={t.stockMinimoPlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="med-sede" className="text-gray-700 dark:text-gray-200">
                {t.sede} {sedes.length > 0 && <span className="text-red-500">*</span>}
              </Label>
              <select
                id="med-sede"
                value={formData.sede}
                onChange={(e) => setFormData({ ...formData, sede: e.target.value })}
                className={selectClassName}
                disabled={loadingSedes || sedes.length === 0}
                required={sedes.length > 0}
              >
                {loadingSedes ? (
                  <option value="">{t.loadingSedes}</option>
                ) : sedes.length === 0 ? (
                  <option value="">{t.noSedes}</option>
                ) : (
                  <>
                    <option value="" disabled>
                      {t.selectSede}
                    </option>
                    {sedes.map((sedeItem) => (
                      <option key={sedeItem} value={sedeItem}>
                        {sedeItem}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="med-ubicacion" className="text-gray-700 dark:text-gray-200">
                {t.ubicacion}
              </Label>
              <Input
                id="med-ubicacion"
                value={formData.ubicacion}
                onChange={(e) => setFormData({ ...formData, ubicacion: e.target.value })}
                placeholder={t.ubicacionPlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="med-estante" className="text-gray-700 dark:text-gray-200">
                {t.estante}
              </Label>
              <Input
                id="med-estante"
                value={formData.estante}
                onChange={(e) => setFormData({ ...formData, estante: e.target.value })}
                placeholder={t.estantePlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
            </div>
          </div>
        </Card>

        {/* Section 3: Datos de Donación */}
        <Card className="p-6 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="flex items-start gap-3 pb-4 mb-5 border-b border-gray-200 dark:border-gray-700">
            <div className="w-10 h-10 rounded-lg bg-[#1798BC]/10 flex items-center justify-center flex-shrink-0">
              <HeartHandshake className="w-5 h-5 text-[#1798BC]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                {t.sectionDonation}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {t.sectionDonationDesc}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="space-y-2">
              <Label htmlFor="med-lote" className="text-gray-700 dark:text-gray-200">
                {t.loteSerie}
              </Label>
              <Input
                id="med-lote"
                value={formData.lote_serie}
                onChange={(e) => setFormData({ ...formData, lote_serie: e.target.value })}
                placeholder={t.loteSeriePlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="med-caducidad" className="text-gray-700 dark:text-gray-200">
                {t.fechaCaducidad}
              </Label>
              <Input
                id="med-caducidad"
                type="date"
                value={formData.fecha_caducidad}
                onChange={(e) => setFormData({ ...formData, fecha_caducidad: e.target.value })}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="med-donante" className="text-gray-700 dark:text-gray-200">
                {t.donante}
              </Label>
              <Input
                id="med-donante"
                value={formData.donante}
                onChange={(e) => setFormData({ ...formData, donante: e.target.value })}
                placeholder={t.donantePlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
            </div>
          </div>
        </Card>

        {/* Actions Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-1">
          <p className="text-xs text-gray-500 dark:text-gray-400">{t.requiredHint}</p>
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={resetForm}
              disabled={submitting}
              className="gap-2 border-gray-200 dark:border-gray-700"
            >
              <RotateCcw className="w-4 h-4" />
              {t.clearForm}
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-[#1798BC] hover:bg-[#147a9a] text-white gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t.submitting}
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {t.submit}
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
