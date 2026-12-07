import { Package, AlertCircle, TrendingDown, TrendingUp, Loader2, Pill, Accessibility } from "lucide-react";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";
import { useTheme } from "../contexts/ThemeContext";
import { useData } from "../contexts/DataContext";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { storage } from "../components/data/Storage";
import { InventarioItem } from "./type";

const translations = {
  es: {
    title: "Inventario General",
    pharmacy: "Farmacia",
    orthopedics: "Ortopedia",
    category: "Categoría",
    stock: "Stock Actual",
    minimum: "Mínimo",
    units: "unidades",
    status: "Estado",
    normal: "Normal",
    low: "Bajo",
    critical: "Crítico",
    available: "Disponible",
    unavailable: "No disponible",
    physicalCondition: "Estado Físico",
    notSpecified: "No especificado",
    belowMinimumAlert: "Stock por debajo del mínimo requerido",
    itemUnavailableAlert: "Artículo no disponible",
    lastUpdate: "Última actualización",
    registerMedicine: "Registrar Medicamento",
    registerOrthopedics: "Registrar Ortopedia",
    noResults: "No se encontraron artículos que coincidan con la búsqueda.",
  },
  en: {
    title: "General Inventory",
    pharmacy: "Pharmacy",
    orthopedics: "Orthopedics",
    category: "Category",
    stock: "Current Stock",
    minimum: "Minimum",
    units: "units",
    status: "Status",
    normal: "Normal",
    low: "Low",
    critical: "Critical",
    available: "Available",
    unavailable: "Unavailable",
    physicalCondition: "Physical Condition",
    notSpecified: "Not specified",
    belowMinimumAlert: "Stock below required minimum",
    itemUnavailableAlert: "Item unavailable",
    lastUpdate: "Last updated",
    registerMedicine: "Register Medicine",
    registerOrthopedics: "Register Orthopedics",
    noResults: "No items found matching your search.",
  },
};

export function Inventory() {
  const { language } = useTheme();
  const { searchQuery } = useData();
  const navigate = useNavigate();
  const t = translations[language];

  const [data, setData] = useState<InventarioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  useEffect(() => {
    const fetchData = async () => {
      try {
        const result = await storage.getInventario();
        setData(result);
        setLastUpdate(new Date());
      } catch (error) {
        console.error("Error fetching inventory data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
    window.addEventListener("donationsUpdated", fetchData);
    return () => {
      window.removeEventListener("donationsUpdated", fetchData);
    };
  }, []);

  const getCalculatedStatus = (stock: number, minimum: number) => {
    const stockNum = Number(stock);
    const minNum = Number(minimum);
    if (stockNum <= minNum / 2) return "critical";
    if (stockNum <= minNum) return "low";
    return "normal";
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      normal: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
      low: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
      critical: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    };
    return <Badge className={styles[status as keyof typeof styles] || styles.normal}>{t[status as keyof typeof t] || status}</Badge>;
  };

  const getOrtopediaAvailabilityBadge = (available: boolean) => {
    const style = available
      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
      : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
    return <Badge className={style}>{available ? t.available : t.unavailable}</Badge>;
  };

  const getStockPercentage = (stock: number, minimum: number) => {
    const stockNum = Number(stock);
    const minNum = Number(minimum);
    if (minNum <= 0) return stockNum > 0 ? 100 : 0;
    return Math.min((stockNum / (minNum * 2)) * 100, 100);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredData = !normalizedQuery
    ? data
    : data.filter((item) => {
        const name = String(item.name || "").toLowerCase();
        const category = String(item.category || "").toLowerCase();
        const subcategory = String(item.subcategory || "").toLowerCase();
        const codigo = String(item.codigo || "").toLowerCase();
        const estadoFisico = String(item.estado_fisico || "").toLowerCase();
        return (
          name.includes(normalizedQuery) ||
          category.includes(normalizedQuery) ||
          subcategory.includes(normalizedQuery) ||
          codigo.includes(normalizedQuery) ||
          estadoFisico.includes(normalizedQuery)
        );
      });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t.title}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {t.lastUpdate}: {lastUpdate.toLocaleDateString()} {lastUpdate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <Button
            onClick={() => navigate("/register-medicine")}
            className="bg-[#1798BC] hover:bg-[#147a9a] text-white gap-2"
          >
            <Pill className="w-4 h-4" />
            {t.registerMedicine}
          </Button>
          <Button
            onClick={() => navigate("/register-orthopedics")}
            className="bg-[#1798BC] hover:bg-[#147a9a] text-white gap-2"
          >
            <Accessibility className="w-4 h-4" />
            {t.registerOrthopedics}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-12">
          <Loader2 className="w-8 h-8 text-[#1798BC] animate-spin" />
        </div>
      ) : filteredData.length === 0 ? (
        <div className="p-12 text-center text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
          {t.noResults}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredData.map((item, index) => {
            const isOrtopedia = item.category === "Ortopedia";
            const isAvailable = Number(item.stock) > 0;
            const status = getCalculatedStatus(item.stock, item.minimum);
            const estadoFisicoText =
              item.estado_fisico && String(item.estado_fisico).trim() !== ""
                ? String(item.estado_fisico).trim()
                : t.notSpecified;

            return (
              <Card key={item.codigo ? `${item.category}-${item.codigo}-${index}` : index} className="p-6 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#1798BC]/10 flex items-center justify-center">
                      <Package className="w-5 h-5 text-[#1798BC]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 dark:text-white">{item.name}</h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                        <span>
                          {item.category === "Farmacia"
                            ? t.pharmacy
                            : item.category === "Ortopedia"
                              ? t.orthopedics
                              : item.category}
                        </span>
                        {item.subcategory && (
                          <>
                            <span aria-hidden="true">•</span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-700/60 dark:text-gray-300">
                              {item.subcategory}
                            </span>
                          </>
                        )}
                        {isOrtopedia && item.codigo && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-medium bg-[#1798BC]/10 text-[#1798BC] dark:bg-[#1798BC]/20 dark:text-[#38bdf8]">
                            {item.codigo}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {isOrtopedia ? getOrtopediaAvailabilityBadge(isAvailable) : getStatusBadge(status)}
                </div>

                {isOrtopedia ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600 dark:text-gray-400">{t.physicalCondition}:</span>
                      <span className="font-semibold text-gray-900 dark:text-white">{estadoFisicoText}</span>
                    </div>

                    {!isAvailable && (
                      <div className="flex items-center gap-2 mt-3 p-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
                        <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                        <p className="text-xs text-red-700 dark:text-red-400">{t.itemUnavailableAlert}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600 dark:text-gray-400">{t.stock}:</span>
                      <span className="font-semibold text-gray-900 dark:text-white">{item.stock} {t.units}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600 dark:text-gray-400">{t.minimum}:</span>
                      <span className="font-semibold text-gray-900 dark:text-white">{item.minimum} {t.units}</span>
                    </div>

                    <Progress value={getStockPercentage(item.stock, item.minimum)} className="h-2" />

                    {status === "critical" && (
                      <div className="flex items-center gap-2 mt-3 p-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
                        <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                        <p className="text-xs text-red-700 dark:text-red-400">{t.belowMinimumAlert}</p>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
