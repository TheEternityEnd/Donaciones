import { useState, useEffect } from "react";
import { Accessibility, HeartHandshake, RotateCcw, CheckCircle2, Loader2 } from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../contexts/AuthContext";
import { storage } from "../components/data/Storage";
import { CategoriaOrtopedia } from "./type";
import { toast } from "sonner";

const ESTADOS_FISICOS = [
  { value: "Bueno", es: "Bueno", en: "Good (Bueno)" },
  { value: "Regular", es: "Regular", en: "Fair (Regular)" },
  { value: "Malo", es: "Malo", en: "Poor (Malo)" },
  { value: "Baja", es: "Baja", en: "Decommissioned (Baja)" },
] as const;

const translations = {
  es: {
    title: "Registrar Nuevo Aparato Ortopédico",
    subtitle:
      "Alta directa en inventario de Ortopedia con generación automática de código y folio de entrada por donación.",
    badge: "Entrada por Donación • Ortopedia",
    sectionDevice: "Datos del Aparato",
    sectionDeviceDesc:
      "Clasificación en catálogo, identificación física y estado actual del aparato.",
    sectionDonation: "Datos de Donación",
    sectionDonationDesc: "Origen y trazabilidad de la donación recibida.",
    categoria: "Categoría",
    loadingCategorias: "Cargando categorías...",
    selectCategoria: "Selecciona una categoría",
    noCategorias: "Sin categorías configuradas",
    autoCodeNote:
      "El código único del aparato se generará automáticamente según la categoría seleccionada.",
    autoCodeFormat: "Formato automático:",
    nombreAparato: "Nombre del Aparato",
    nombrePlaceholder: "Ej: Silla de ruedas estándar plegable",
    estadoFisico: "Estado Físico",
    descripcion: "Descripción (opcional)",
    descripcionPlaceholder:
      "Ej: Estructura de aluminio, talla adulto, incluye reposapiés desmontables",
    donante: "Donante (opcional)",
    donantePlaceholder: "Ej: Cruz Roja Internacional, Donador Particular",
    clearForm: "Limpiar Formulario",
    submit: "Registrar Aparato",
    submitting: "Registrando...",
    requiredHint: "Los campos marcados con * son obligatorios.",
    successTitle: "Aparato ortopédico registrado exitosamente",
    folioGenerated: "Folio generado:",
    codeAssigned: "Código asignado:",
    errorTitle: "No se pudo registrar el aparato",
    errorValidationCategory: "Selecciona una categoría de ortopedia.",
    errorValidationName: "Ingresa el nombre del aparato ortopédico.",
    errorValidationCondition: "Selecciona el estado físico del aparato.",
    serverErrorDesc: "Ocurrió un problema de conexión con el servidor.",
  },
  en: {
    title: "Register New Orthopedic Device",
    subtitle:
      "Direct registration into Orthopedics inventory with automatic code and donation entry folio generation.",
    badge: "Donation Entry • Orthopedics",
    sectionDevice: "Device Information",
    sectionDeviceDesc:
      "Catalog classification, physical identification, and current device condition.",
    sectionDonation: "Donation Details",
    sectionDonationDesc: "Source and traceability of the received donation.",
    categoria: "Category",
    loadingCategorias: "Loading categories...",
    selectCategoria: "Select a category",
    noCategorias: "No categories configured",
    autoCodeNote:
      "The unique device code will be generated automatically based on the selected category.",
    autoCodeFormat: "Automatic format:",
    nombreAparato: "Device Name",
    nombrePlaceholder: "Ex: Standard folding wheelchair",
    estadoFisico: "Physical Condition",
    descripcion: "Description (optional)",
    descripcionPlaceholder:
      "Ex: Aluminum frame, adult size, includes detachable footrests",
    donante: "Donor (optional)",
    donantePlaceholder: "Ex: International Red Cross, Private Donor",
    clearForm: "Clear Form",
    submit: "Register Device",
    submitting: "Registering...",
    requiredHint: "Fields marked with * are required.",
    successTitle: "Orthopedic device registered successfully",
    folioGenerated: "Folio generated:",
    codeAssigned: "Assigned code:",
    errorTitle: "Could not register device",
    errorValidationCategory: "Please select an orthopedics category.",
    errorValidationName: "Please enter the orthopedic device name.",
    errorValidationCondition: "Please select the physical condition of the device.",
    serverErrorDesc: "A connection error occurred while contacting the server.",
  },
};

export function RegisterOrthopedics() {
  const { language } = useTheme();
  const { user } = useAuth();
  const t = translations[language];

  const [categorias, setCategorias] = useState<CategoriaOrtopedia[]>([]);
  const [loadingCategorias, setLoadingCategorias] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    categoria_id: "",
    nombre_item: "",
    estado_fisico: "Bueno",
    descripcion: "",
    donante: "",
  });

  useEffect(() => {
    if (!user) return;
    let active = true;

    const loadCategorias = async () => {
      setLoadingCategorias(true);
      try {
        const list = await storage.getCategoriasOrtopedia();
        if (active) {
          setCategorias(list);
        }
      } catch (error) {
        console.error("Error cargando categorías de Ortopedia:", error);
      } finally {
        if (active) {
          setLoadingCategorias(false);
        }
      }
    };

    loadCategorias();
    return () => {
      active = false;
    };
  }, [user]);

  const selectedCategory = categorias.find(
    (cat) => String(cat.id_categoria) === String(formData.categoria_id)
  );

  const resetForm = () => {
    setFormData({
      categoria_id: "",
      nombre_item: "",
      estado_fisico: "Bueno",
      descripcion: "",
      donante: "",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedCategory) {
      toast.error(t.errorTitle, { description: t.errorValidationCategory });
      return;
    }

    const nombreTrim = formData.nombre_item.trim();
    if (!nombreTrim) {
      toast.error(t.errorTitle, { description: t.errorValidationName });
      return;
    }

    if (!formData.estado_fisico) {
      toast.error(t.errorTitle, { description: t.errorValidationCondition });
      return;
    }

    setSubmitting(true);
    try {
      const donanteTrim = formData.donante.trim();
      const descripcionTrim = formData.descripcion.trim();

      const response = await storage.registrarMovimiento({
        folio: {
          area_origen: "Ortopedia",
          tipo_movimiento: "ENTRADA",
          estatus_folio: "true",
          id_usuario_registra: user?.id_usuario ?? 1,
          observaciones_generales: donanteTrim ? `Donante: ${donanteTrim}` : undefined,
        },
        detalle: {
          id_folio: 0,
          categoria_id: selectedCategory.id_categoria,
          categoria: selectedCategory.categoria,
          nombre_item: nombreTrim,
          descripcion: descripcionTrim,
          estado_fisico: formData.estado_fisico,
          estado_fisico_entrega: formData.estado_fisico,
          cantidad: 1,
        },
      });

      if (response.success && response.id_folio) {
        const description = response.codigo
          ? `${t.folioGenerated} F-${response.id_folio} • ${t.codeAssigned} ${response.codigo}`
          : `${t.folioGenerated} F-${response.id_folio}`;

        toast.success(t.successTitle, { description });
        window.dispatchEvent(new Event("donationsUpdated"));
        resetForm();
      } else {
        const backendError = (response as { error?: string })?.error;
        toast.error(t.errorTitle, {
          description: backendError || t.serverErrorDesc,
        });
      }
    } catch (error) {
      console.error("Error registrando nuevo aparato ortopédico:", error);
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
        {/* Section 1: Datos del Aparato */}
        <Card className="p-6 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="flex items-start gap-3 pb-4 mb-5 border-b border-gray-200 dark:border-gray-700">
            <div className="w-10 h-10 rounded-lg bg-[#1798BC]/10 flex items-center justify-center flex-shrink-0">
              <Accessibility className="w-5 h-5 text-[#1798BC]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                {t.sectionDevice}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {t.sectionDeviceDesc}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="space-y-2 md:col-span-4">
              <Label htmlFor="orto-categoria" className="text-gray-700 dark:text-gray-200">
                {t.categoria} <span className="text-red-500">*</span>
              </Label>
              <select
                id="orto-categoria"
                value={formData.categoria_id}
                onChange={(e) => setFormData({ ...formData, categoria_id: e.target.value })}
                className={selectClassName}
                disabled={loadingCategorias || categorias.length === 0}
                required
              >
                {loadingCategorias ? (
                  <option value="">{t.loadingCategorias}</option>
                ) : categorias.length === 0 ? (
                  <option value="">{t.noCategorias}</option>
                ) : (
                  <>
                    <option value="" disabled>
                      {t.selectCategoria}
                    </option>
                    {categorias.map((cat) => (
                      <option key={cat.id_categoria} value={cat.id_categoria}>
                        {cat.categoria} ({cat.abreviacion})
                      </option>
                    ))}
                  </>
                )}
              </select>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                {t.autoCodeNote}
                {selectedCategory && (
                  <span className="ml-1 font-mono font-medium text-[#1798BC] dark:text-[#38bdf8]">
                    ({selectedCategory.abreviacion.trim().toUpperCase()}-XXX)
                  </span>
                )}
              </p>
            </div>

            <div className="space-y-2 md:col-span-5">
              <Label htmlFor="orto-nombre" className="text-gray-700 dark:text-gray-200">
                {t.nombreAparato} <span className="text-red-500">*</span>
              </Label>
              <Input
                id="orto-nombre"
                value={formData.nombre_item}
                onChange={(e) => setFormData({ ...formData, nombre_item: e.target.value })}
                placeholder={t.nombrePlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                required
              />
            </div>

            <div className="space-y-2 md:col-span-3">
              <Label htmlFor="orto-estado" className="text-gray-700 dark:text-gray-200">
                {t.estadoFisico} <span className="text-red-500">*</span>
              </Label>
              <select
                id="orto-estado"
                value={formData.estado_fisico}
                onChange={(e) => setFormData({ ...formData, estado_fisico: e.target.value })}
                className={selectClassName}
                required
              >
                {ESTADOS_FISICOS.map((estado) => (
                  <option key={estado.value} value={estado.value}>
                    {estado[language]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 md:col-span-12">
              <Label htmlFor="orto-descripcion" className="text-gray-700 dark:text-gray-200">
                {t.descripcion}
              </Label>
              <Textarea
                id="orto-descripcion"
                rows={3}
                value={formData.descripcion}
                onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                placeholder={t.descripcionPlaceholder}
                className="bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
              />
            </div>
          </div>
        </Card>

        {/* Section 2: Datos de Donación */}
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label htmlFor="orto-donante" className="text-gray-700 dark:text-gray-200">
                {t.donante}
              </Label>
              <Input
                id="orto-donante"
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
