import { Search, Plus, X } from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";
import { useData } from "../contexts/DataContext";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { NewEntryDialog } from "./NewEntryDialog";
import { useState } from "react";

const translations = {
  es: {
    title: "Gestión de Donaciones - Módulo V",
    searchPlaceholder: "Buscar por Folio #, Artículo, Área o Donante...",
    clearSearch: "Limpiar búsqueda",
    newEntry: "Registrar Nueva Entrada",
  },
  en: {
    title: "Donation Management - Module V",
    searchPlaceholder: "Search by Folio #, Item, Area, or Donor...",
    clearSearch: "Clear search",
    newEntry: "Register New Entry",
  },
};

export function TopBar() {
  const { language } = useTheme();
  const { searchQuery, setSearchQuery } = useData();
  const [newEntryOpen, setNewEntryOpen] = useState(false);
  const t = translations[language];

  return (
    <>
      <header className="h-16 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 flex items-center justify-between gap-4">
        {/* Page Title */}
        <h1 className="text-xl font-semibold text-gray-900 dark:text-white whitespace-nowrap">{t.title}</h1>

        {/* Search Bar */}
        <div className="flex-1 max-w-2xl relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <Input
            type="text"
            placeholder={t.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-9 bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label={t.clearSearch}
              title={t.clearSearch}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-200/60 dark:hover:text-gray-200 dark:hover:bg-gray-700/60 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Quick Action Button */}
        <Button 
          onClick={() => setNewEntryOpen(true)}
          className="bg-[#1798BC] hover:bg-[#147a9a] text-white whitespace-nowrap gap-2"
        >
          <Plus className="w-4 h-4" />
          {t.newEntry}
        </Button>
      </header>

      <NewEntryDialog open={newEntryOpen} onOpenChange={setNewEntryOpen} />
    </>
  );
}