import { Package } from "lucide-react";
import { useIsRu, useT } from "@/lib/i18n";
import { formatUnit, NAV, getProductUnit, hasRoutePermission } from "@/lib/constants";
import { useStore } from "@/lib/store";
import type { Product, SessionUser } from "@/lib/types";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { NAV_ICONS } from "./AppSidebar";

interface AppCommandSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: SessionUser | null;
  activeStoreId: string | null;
  products: Product[];
  onNavigate: (to: string) => void;
}

export function AppCommandSearch({
  open,
  onOpenChange,
  user,
  activeStoreId,
  products,
  onNavigate,
}: AppCommandSearchProps) {
  const t = useT();
  const isRu = useIsRu();
  const isAutoStore = useStore((s) => s.businessType) === "auto";

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder={t("nav.searchPlaceholder")} />
      <CommandList>
        <CommandEmpty>{t("nav.searchEmpty")}</CommandEmpty>
        <CommandGroup heading={t("nav.pages")}>
          {NAV.filter((item) => hasRoutePermission(user, item.to, activeStoreId)).map((item) => {
            const Icon = NAV_ICONS[item.icon as keyof typeof NAV_ICONS] || Package;
            return (
              <CommandItem
                key={item.to}
                onSelect={() => {
                  onNavigate(item.to);
                  onOpenChange(false);
                }}
                className="cursor-pointer"
              >
                <Icon className="mr-2 h-4 w-4" />
                {t(item.labelKey)}
              </CommandItem>
            );
          })}
        </CommandGroup>
        {hasRoutePermission(user, "/products", activeStoreId) && (
          <CommandGroup heading={t("nav.productsTop")}>
            {products.slice(0, 10).map((p) => (
              <CommandItem
                key={p.id}
                onSelect={() => {
                  onNavigate("/products");
                  onOpenChange(false);
                }}
                className="cursor-pointer"
              >
                <Package className="mr-2 h-4 w-4" />
                {p.name}
                {isAutoStore && p.vehicle
                  ? ` (${p.vehicle})`
                  : p.category
                    ? ` (${p.category})`
                    : ""}{" "}
                - {p.quantity} {formatUnit(getProductUnit(p), isRu)}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
