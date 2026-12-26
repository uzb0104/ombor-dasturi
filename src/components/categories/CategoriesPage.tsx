import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui-kit";
import { useConfirm } from "@/lib/ui-hooks";
import { useStore } from "@/lib/store";
import { ACCESSORY_CATEGORIES, CONSTRUCTION_CATEGORIES, GENERAL_CATEGORIES } from "@/lib/constants";
import { matchesVehicleBrand } from "@/lib/inventory-movements";
import { ManageVehicleBrandsDialog } from "@/components/inventory/InventoryBrandsAndModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Car, Edit, Plus, Search, Tags, Trash2, X, Package } from "lucide-react";
import { toast } from "sonner";
import { useLocale, useT } from "@/lib/i18n";
import { CategoryCard } from "./CategoryCard";
import { CategoryFormDialog } from "./CategoryFormDialog";

export function CategoriesPage({
  initialTab = "categories",
}: {
  initialTab?: "categories" | "brands";
} = {}) {
  const t = useT();
  const { isRu, tr } = useLocale();
  const navigate = useNavigate();
  const {
    products,
    categories,
    vehicleBrands,
    businessType,
    user,
    addCategory,
    updateCategory,
    deleteCategory,
    addVehicleBrand,
    updateVehicleBrand,
    deleteVehicleBrand,
  } = useStore();
  const isAutoStore = businessType === "auto";
  const canManageCatalog = !user?.branch;
  const [activeTab, setActiveTab] = useState<"categories" | "brands">(
    isAutoStore ? initialTab : "categories",
  );
  useEffect(() => {
    setActiveTab(isAutoStore ? initialTab : "categories");
  }, [initialTab, isAutoStore]);

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [manageBrandsOpen, setManageBrandsOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [editingBrand, setEditingBrand] = useState<string | null>(null);
  const [editBrandValue, setEditBrandValue] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const { confirmWithReason, confirmNode } = useConfirm();

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
    [categories],
  );

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedCategories;
    return sortedCategories.filter((c) => c.toLowerCase().includes(q));
  }, [sortedCategories, search]);

  const submit = () => {
    const n = name.trim();
    if (!n) {
      toast.error(t("categories.nameRequired"));
      return;
    }
    if (editing) {
      if (n !== editing && categories.includes(n)) {
        toast.error(t("toast.alreadyExists"));
        return;
      }
      updateCategory(editing, n);
      toast.success(t("toast.updated"));
    } else {
      if (categories.includes(n)) {
        toast.error(t("toast.alreadyExists"));
        return;
      }
      addCategory(n);
      toast.success(t("categories.added"));
    }
    setOpen(false);
    setEditing(null);
    setName("");
  };

  const remove = async (c: string) => {
    const count = products.filter((p) => p.category === c).length;
    const desc =
      count > 0
        ? t("categories.deleteWithProducts", { n: count })
        : t("categories.deleteSimple", { name: c });
    const reason = await confirmWithReason({
      title: t("common.delete"),
      description: desc,
      confirmText: t("common.delete"),
    });
    if (!reason) return;
    deleteCategory(c, reason);
    toast.success(t("toast.deleted"));
  };

  const handleStartEdit = (cat: string) => {
    setEditing(cat);
    setName(cat);
    setOpen(true);
  };

  const presetList =
    businessType === "construction"
      ? CONSTRUCTION_CATEGORIES
      : businessType === "general"
        ? GENERAL_CATEGORIES
        : ACCESSORY_CATEGORIES;
  const presetLabel =
    businessType === "construction"
      ? tr("Qurilish toifalari", "Стройкатегории")
      : businessType === "general"
        ? tr("Umumiy toifalar", "Общие категории")
        : tr("Aksesuar toifalari", "Категории аксессуаров");
  const missingPresets = presetList.filter((c) => !categories.includes(c));
  const addPresets = () => {
    missingPresets.forEach((c) => addCategory(c));
    toast.success(
      tr(
        `${missingPresets.length} ta kategoriya qo'shildi`,
        `Добавлено категорий: ${missingPresets.length}`,
      ),
    );
  };

  const handleRemoveBrand = async (brandName: string) => {
    const count = products.filter((p) => matchesVehicleBrand(p, brandName)).length;
    const desc =
      count > 0
        ? tr(
            `"${brandName}" avto modeliga ${count} ta tovar biriktirilgan. Rostdan ham o'chirilsinmi?`,
            `К модели авто «${brandName}» привязано товаров: ${count}. Всё равно удалить?`,
          )
        : tr(`"${brandName}" rostdan ham o'chirilsinmi?`, `Удалить «${brandName}»?`);
    const reason = await confirmWithReason({
      title: tr("Avto modelni o'chirish", "Удалить модель авто"),
      description: desc,
      confirmText: t("common.delete"),
    });
    if (!reason) return;
    deleteVehicleBrand(brandName, reason);
    toast.success(tr("Avto model o'chirildi", "Модель авто удалена"));
  };

  const handleAddBrandInline = () => {
    const b = newBrandName.trim();
    if (!b) {
      toast.error(tr("Avto model nomini kiriting!", "Введите название модели авто!"));
      return;
    }
    if (vehicleBrands.includes(b)) {
      toast.error(tr("Ushbu avto model allaqachon mavjud!", "Такая модель авто уже существует!"));
      return;
    }
    addVehicleBrand(b);
    setNewBrandName("");
    toast.success(
      tr(`"${b}" avto modellar ro'yxatiga qo'shildi!`, `«${b}» добавлена в список моделей авто!`),
    );
  };

  const handleSaveEditBrand = (oldName: string) => {
    const b = editBrandValue.trim();
    if (!b) return;
    if (b !== oldName && vehicleBrands.includes(b)) {
      toast.error(tr("Ushbu avto model allaqachon mavjud!", "Такая модель авто уже существует!"));
      return;
    }
    updateVehicleBrand(oldName, b);
    setEditingBrand(null);
    toast.success(tr("Avto model nomi yangilandi", "Название модели авто обновлено"));
  };

  return (
    <div className="space-y-4">
      {confirmNode}
      <PageHeader
        title={activeTab === "brands" ? tr("Avto modellar", "Модели авто") : t("categories.title")}
        subtitle={
          activeTab === "brands"
            ? tr(
                "Avtomobil brendlari va modellarini qo'shish, tahrirlash va boshqarish",
                "Добавление, редактирование и управление марками и моделями авто",
              )
            : businessType === "construction"
              ? tr(
                  "Qurilish materiallari va xo'jalik tovarlari toifalari",
                  "Категории стройматериалов и хозтоваров",
                )
              : businessType === "general"
                ? tr(
                    "Do'kon tovarlari toifalari va guruhlari",
                    "Категории и группы товаров магазина",
                  )
                : t("categories.subtitle")
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isAutoStore && canManageCatalog && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-border/80 bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("categories");
                    void navigate({ to: "/categories", search: {} });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    activeTab === "categories"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Tags className="h-3.5 w-3.5 text-primary" />
                  {t("categories.title")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("brands");
                    void navigate({ to: "/categories", search: { tab: "brands" } });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    activeTab === "brands"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Car className="h-3.5 w-3.5 text-primary" />
                  {tr("Avto modellar", "Модели авто")} ({vehicleBrands.length})
                </button>
              </div>
            )}
            {activeTab === "categories" && missingPresets.length > 0 && (
              <Button variant="outline" size="default" onClick={addPresets}>
                <Plus className="h-4 w-4 mr-1.5 text-primary" />
                {presetLabel} (+{missingPresets.length})
              </Button>
            )}
            {activeTab === "categories" && (
              <Button
                className="shadow-xs"
                onClick={() => {
                  setEditing(null);
                  setName("");
                  setOpen(true);
                }}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                {t("common.new")}
              </Button>
            )}
          </div>
        }
      />

      {activeTab === "brands" && isAutoStore ? (
        <Card className="p-4 sm:p-5 rounded-2xl space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder={tr(
                "Yangi avto model kiritish (Masalan: Shineray T30)...",
                "Введите новую модель авто (например: Shineray T30)...",
              )}
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddBrandInline()}
              className="flex-1"
            />
            <Button onClick={handleAddBrandInline} className="shrink-0">
              <Plus className="h-4 w-4 mr-1.5" />
              {tr("Avto model qo'shish", "Добавить модель авто")}
            </Button>
          </div>

          {vehicleBrands.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              {tr(
                "Hozircha avto modellar kiritilmagan. Yuqoridan yangi model qo'shing.",
                "Модели авто пока не добавлены. Добавьте новую модель выше.",
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {vehicleBrands.map((b) => {
                const count = products.filter((p) => matchesVehicleBrand(p, b)).length;
                const isEditing = editingBrand === b;
                return (
                  <div
                    key={b}
                    className="flex items-center justify-between p-3 rounded-xl border bg-card hover:bg-muted/30 transition"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <Input
                          autoFocus
                          value={editBrandValue}
                          onChange={(e) => setEditBrandValue(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleSaveEditBrand(b)}
                          className="h-8 text-xs"
                        />
                        <Button size="sm" className="h-8" onClick={() => handleSaveEditBrand(b)}>
                          {t("common.save")}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8"
                          onClick={() => setEditingBrand(null)}
                        >
                          {t("common.cancel")}
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary grid place-items-center shrink-0">
                            <Car className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-sm truncate">{b}</div>
                            <div className="text-xs text-muted-foreground">
                              {tr(`${count} ta tovar biriktirilgan`, `Привязано товаров: ${count}`)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              setEditingBrand(b);
                              setEditBrandValue(b);
                            }}
                          >
                            <Edit className="h-4 w-4 text-muted-foreground" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:bg-destructive/10"
                            onClick={() => handleRemoveBrand(b)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : (
        <>
          {/* Toolbar: Search input + Stats pills */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card/60 backdrop-blur-sm border border-border/70 p-2.5 rounded-2xl">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr("Kategoriyalarni qidirish...", "Поиск категорий...")}
                className="pl-9 pr-8 h-9 text-xs bg-background/80 border-border/60 focus:bg-background"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-sm"
                  aria-label={tr("Tozalash", "Очистить")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <div className="px-2.5 py-1 rounded-lg bg-muted/80 text-muted-foreground font-medium">
                {tr("Jami:", "Всего:")}{" "}
                <span className="font-semibold text-foreground">{categories.length}</span>{" "}
                {tr("ta kategoriya", "категорий")}
              </div>
              <div className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-medium">
                <span className="font-semibold">{products.length}</span> {tr("ta tovar", "товаров")}
              </div>
            </div>
          </div>

          {filteredCategories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 p-12 text-center bg-card/40">
              <Package className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
              <div className="font-semibold text-foreground text-sm">
                {tr("Hech qanday kategoriya topilmadi", "Категории не найдены")}
              </div>
              <div className="text-xs text-muted-foreground mt-1 mb-3">
                {isRu
                  ? `По запросу «${search}» категорий не найдено`
                  : `"${search}" so'rovi bo'yicha kategoriya mavjud emas`}
              </div>
              <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                {tr("Qidiruvni tozalash", "Сбросить поиск")}
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-10 gap-2.5">
              {filteredCategories.map((c: string) => {
                const count = products.filter((p) => p.category === c).length;
                return (
                  <CategoryCard
                    key={c}
                    category={c}
                    productCount={count}
                    onEdit={handleStartEdit}
                    onDelete={remove}
                  />
                );
              })}
            </div>
          )}

          <CategoryFormDialog
            open={open}
            onOpenChange={(v) => {
              setOpen(v);
              if (!v) {
                setEditing(null);
                setName("");
              }
            }}
            editing={editing}
            name={name}
            setName={setName}
            onSubmit={submit}
          />

          {isAutoStore && (
            <ManageVehicleBrandsDialog
              open={manageBrandsOpen}
              onOpenChange={setManageBrandsOpen}
              vehicleBrands={vehicleBrands}
              products={products}
              onAddBrand={addVehicleBrand}
              onUpdateBrand={updateVehicleBrand}
              onRemoveBrand={handleRemoveBrand}
            />
          )}
        </>
      )}
    </div>
  );
}
