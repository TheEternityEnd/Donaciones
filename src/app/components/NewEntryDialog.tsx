import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";
import { storage } from "./data/Storage";
import { CategoriaOrtopedia } from "../pages/type";

interface NewEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ESTADOS_FISICOS = ["Bueno", "Regular", "Malo", "Baja"] as const;

const translations = {
  es: {
    title: "Registrar Nueva Entrada",
    dialogDescription: "Completa el formulario para registrar un movimiento o dar de alta un aparato ortopédico.",
    origin: "Área de Origen",
    pharmacy: "Farmacia",
    orthopedics: "Ortopedia",
    type: "Tipo de Transacción",
    entrance: "Entrada",
    exit: "Salida",
    loan: "Préstamo",
    category: "Categoría",
    selectCategory: "Selecciona una categoría",
    loadingCategories: "Cargando categorías...",
    medicines: "Medicamentos",
    equipment: "Equipos Médicos",
    itemName: "Nombre del Artículo",
    itemPlaceholderPharmacy: "Ej: Antibióticos (Amoxicilina 500mg)",
    deviceName: "Nombre del Aparato",
    devicePlaceholder: "Ej: Silla de ruedas estándar plegable",
    description: "Descripción",
    descriptionPlaceholder: "Ej: Estructura de aluminio con reposapiés desmontables",
    physicalCondition: "Estado Físico",
    physicalStates: {
      Bueno: "Bueno",
      Regular: "Regular",
      Malo: "Malo",
      Baja: "Baja",
    },
    quantity: "Cantidad",
    donor: "Donante (opcional)",
    donorPlaceholder: "Ej: Cruz Roja Internacional",
    expirationDate: "Fecha de Caducidad (opcional)",
    cancel: "Cancelar",
    register: "Registrar",
    success: "Entrada registrada exitosamente",
    folioGenerated: "Folio generado:",
    codeAssigned: "Código asignado:",
    registerErrorTitle: "Error en registro",
    registerErrorDesc: "No se pudo guardar la entrada",
    serverErrorTitle: "Error del Servidor",
    serverErrorDesc: "Hubo un problema al contactar con la base de datos.",
  },
  en: {
    title: "Register New Entry",
    dialogDescription: "Complete the form to register a movement or add a new orthopedic device.",
    origin: "Origin Area",
    pharmacy: "Pharmacy",
    orthopedics: "Orthopedics",
    type: "Transaction Type",
    entrance: "Entrance",
    exit: "Exit",
    loan: "Loan",
    category: "Category",
    selectCategory: "Select a category",
    loadingCategories: "Loading categories...",
    medicines: "Medicines",
    equipment: "Medical Equipment",
    itemName: "Item Name",
    itemPlaceholderPharmacy: "Ex: Antibiotics (Amoxicillin 500mg)",
    deviceName: "Device Name",
    devicePlaceholder: "Ex: Standard folding wheelchair",
    description: "Description",
    descriptionPlaceholder: "Ex: Aluminum frame with detachable footrests",
    physicalCondition: "Physical Condition",
    physicalStates: {
      Bueno: "Good (Bueno)",
      Regular: "Fair (Regular)",
      Malo: "Poor (Malo)",
      Baja: "Decommissioned (Baja)",
    },
    quantity: "Quantity",
    donor: "Donor (optional)",
    donorPlaceholder: "Ex: International Red Cross",
    expirationDate: "Expiration Date (optional)",
    cancel: "Cancel",
    register: "Register",
    success: "Entry registered successfully",
    folioGenerated: "Folio generated:",
    codeAssigned: "Assigned code:",
    registerErrorTitle: "Registration error",
    registerErrorDesc: "Could not save the entry",
    serverErrorTitle: "Server Error",
    serverErrorDesc: "There was a problem contacting the database.",
  },
};

export function NewEntryDialog({ open, onOpenChange }: NewEntryDialogProps) {
  const { language } = useTheme();
  const { user } = useAuth();
  const t = translations[language];

  const [categoriasOrtopedia, setCategoriasOrtopedia] = useState<CategoriaOrtopedia[]>([]);
  const [loadingCategorias, setLoadingCategorias] = useState(false);

  const [formData, setFormData] = useState({
    origin: "Farmacia" as "Farmacia" | "Ortopedia",
    type: "Entrada" as "Entrada" | "Salida",
    category: "",
    categoriaId: "",
    itemName: "",
    descripcion: "",
    estadoFisico: "Bueno",
    quantity: "",
    donor: "",
    fecha_caducidad: "",
  });

  useEffect(() => {
    if (!user || !open) return;
    let active = true;

    const loadCategorias = async () => {
      setLoadingCategorias(true);
      try {
        const cats = await storage.getCategoriasOrtopedia();
        if (active) {
          setCategoriasOrtopedia(cats);
        }
      } catch (error) {
        console.error("Error cargando categorías de ortopedia:", error);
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
  }, [user, open]);

  if (!user) return null;

  const isOrtopedia = formData.origin === "Ortopedia";

  const handleOriginChange = (newOrigin: "Farmacia" | "Ortopedia") => {
    setFormData((prev) => ({
      ...prev,
      origin: newOrigin,
      type: newOrigin === "Ortopedia" ? "Entrada" : prev.type,
      itemName: "",
      descripcion: "",
      estadoFisico: "Bueno",
      categoriaId: newOrigin === "Ortopedia" ? prev.categoriaId : "",
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const selectedCat = categoriasOrtopedia.find(
        (c) => String(c.id_categoria) === String(formData.categoriaId)
      );

      const response = await storage.registrarMovimiento({
        folio: {
          tipo_movimiento: isOrtopedia
            ? "ENTRADA"
            : (formData.type.toUpperCase() as "ENTRADA" | "SALIDA" | "PRESTAMO"),
          area_origen: formData.origin,
          id_usuario_registra: user.id_usuario ?? 1,
          observaciones_generales: formData.donor.trim()
            ? `Donante: ${formData.donor.trim()}`
            : undefined,
          estatus_folio: "true",
        },
        detalle: isOrtopedia
          ? {
              id_folio: 0,
              categoria_id: selectedCat ? selectedCat.id_categoria : Number(formData.categoriaId),
              categoria: selectedCat ? selectedCat.categoria : formData.category || "EQUIPO",
              nombre_item: formData.itemName.trim(),
              descripcion: formData.descripcion.trim(),
              estado_fisico: formData.estadoFisico,
              estado_fisico_entrega: formData.estadoFisico,
              cantidad: 1,
            }
          : {
              id_folio: 0,
              categoria: formData.category || "MEDICAMENTO",
              nombre_item: formData.itemName.trim(),
              cantidad: parseInt(formData.quantity, 10),
              fecha_caducidad:
                formData.type === "Entrada" && formData.fecha_caducidad
                  ? formData.fecha_caducidad
                  : undefined,
            },
      });

      if (response.success) {
        const toastDesc = response.codigo
          ? `${t.folioGenerated} F-${response.id_folio} • ${t.codeAssigned} ${response.codigo}`
          : `${t.folioGenerated} F-${response.id_folio}`;

        toast.success(t.success, {
          description: toastDesc,
        });

        // Trigger an event so registries can reload
        window.dispatchEvent(new Event("donationsUpdated"));

        // Reset form
        setFormData({
          origin: "Farmacia",
          type: "Entrada",
          category: "",
          categoriaId: "",
          itemName: "",
          descripcion: "",
          estadoFisico: "Bueno",
          quantity: "",
          donor: "",
          fecha_caducidad: "",
        });

        onOpenChange(false);
      } else {
        toast.error(t.registerErrorTitle, { description: t.registerErrorDesc });
      }
    } catch (error) {
      console.error("Error registrando movimiento:", error);
      toast.error(t.serverErrorTitle, { description: t.serverErrorDesc });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <div>
          <DialogHeader>
            <DialogTitle>{t.title}</DialogTitle>
            <DialogDescription className="sr-only">
              {t.dialogDescription}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="origin">{t.origin}</Label>
                <select
                  id="origin"
                  value={formData.origin}
                  onChange={(e) => handleOriginChange(e.target.value as "Farmacia" | "Ortopedia")}
                  className="w-full h-10 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  required
                >
                  <option value="Farmacia">{t.pharmacy}</option>
                  <option value="Ortopedia">{t.orthopedics}</option>
                </select>
              </div>

              {isOrtopedia ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="ortopediaCategory">{t.category}</Label>
                    <select
                      id="ortopediaCategory"
                      value={formData.categoriaId}
                      onChange={(e) => {
                        const selectedId = e.target.value;
                        const selectedCat = categoriasOrtopedia.find(
                          (c) => String(c.id_categoria) === selectedId
                        );
                        setFormData({
                          ...formData,
                          categoriaId: selectedId,
                          category: selectedCat ? selectedCat.categoria : "",
                        });
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      required
                    >
                      <option value="" disabled>
                        {loadingCategorias ? t.loadingCategories : t.selectCategory}
                      </option>
                      {categoriasOrtopedia.map((cat) => (
                        <option key={cat.id_categoria} value={cat.id_categoria}>
                          {cat.categoria} ({cat.abreviacion})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="deviceName">{t.deviceName}</Label>
                    <Input
                      id="deviceName"
                      value={formData.itemName}
                      onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
                      placeholder={t.devicePlaceholder}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="descripcion">{t.description}</Label>
                    <Textarea
                      id="descripcion"
                      value={formData.descripcion}
                      onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                      placeholder={t.descriptionPlaceholder}
                      rows={2}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="estadoFisico">{t.physicalCondition}</Label>
                    <select
                      id="estadoFisico"
                      value={formData.estadoFisico}
                      onChange={(e) => setFormData({ ...formData, estadoFisico: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      required
                    >
                      {ESTADOS_FISICOS.map((estado) => (
                        <option key={estado} value={estado}>
                          {t.physicalStates[estado]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="donor">{t.donor}</Label>
                    <Input
                      id="donor"
                      value={formData.donor}
                      onChange={(e) => setFormData({ ...formData, donor: e.target.value })}
                      placeholder={t.donorPlaceholder}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="type">{t.type}</Label>
                    <select
                      id="type"
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value as "Entrada" | "Salida" })}
                      className="w-full h-10 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      required
                    >
                      <option value="Entrada">{t.entrance}</option>
                      <option value="Salida">{t.exit}</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="itemName">{t.itemName}</Label>
                    <Input
                      id="itemName"
                      value={formData.itemName}
                      onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
                      placeholder={t.itemPlaceholderPharmacy}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="quantity">{t.quantity}</Label>
                    <Input
                      id="quantity"
                      type="number"
                      min="1"
                      value={formData.quantity}
                      onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                      placeholder="0"
                      required
                    />
                  </div>

                  {formData.type === "Entrada" && (
                    <div className="space-y-2">
                      <Label htmlFor="fecha_caducidad">{t.expirationDate}</Label>
                      <Input
                        id="fecha_caducidad"
                        type="date"
                        value={formData.fecha_caducidad}
                        onChange={(e) => setFormData({ ...formData, fecha_caducidad: e.target.value })}
                      />
                    </div>
                  )}

                  {formData.type === "Entrada" && (
                    <div className="space-y-2">
                      <Label htmlFor="donor">{t.donor}</Label>
                      <Input
                        id="donor"
                        value={formData.donor}
                        onChange={(e) => setFormData({ ...formData, donor: e.target.value })}
                        placeholder={t.donorPlaceholder}
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t.cancel}
              </Button>
              <Button type="submit" className="bg-[#1798BC] hover:bg-[#147a9a] text-white">
                {t.register}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
