import { toast } from "sonner";
import { tr } from "./i18n";

/** API xabarlarini foydalanuvchiga tushunarli qilib chiqarish */
export function formatApiError(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message;
    if (msg.includes("foreign key constraint")) {
      if (msg.includes("customers_vehicle"))
        return tr(
          "Avtomobil brendi ro'yxatda yo'q. Sozlamalardan brend qo'shing.",
          "Марка авто отсутствует в списке. Добавьте марку в настройках.",
        );
      if (msg.includes("products_vehicle"))
        return tr(
          "Tovar brendi noto'g'ri. Ro'yxatdan tanlang.",
          "Неверная марка товара. Выберите из списка.",
        );
      if (msg.includes("products_category"))
        return tr(
          "Kategoriya noto'g'ri. Ro'yxatdan tanlang.",
          "Неверная категория. Выберите из списка.",
        );
      if (msg.includes("supplier"))
        return tr("Yetkazib beruvchi topilmadi.", "Поставщик не найден.");
      return tr(
        "Bog'langan ma'lumot topilmadi (foreign key).",
        "Связанные данные не найдены (внешний ключ).",
      );
    }
    if (msg.includes("duplicate key") || msg.includes("unique constraint")) {
      return tr("Bu kod yoki nom allaqachon mavjud.", "Этот код или название уже существует.");
    }
    return msg;
  }
  return tr("Server bilan bog'lanishda xatolik", "Ошибка связи с сервером");
}

type SyncOptions<T> = {
  /** Xato toast ko'rsatilmasin (masalan, audit log) */
  silent?: boolean;
  /** Xato bo'lganda chaqiriladi (masalan, ma'lumotlarni qayta yuklash) */
  onFail?: () => void;
  onSuccess?: (value: T) => void;
};

/** Backendga yozish — xatoda toast va ixtiyoriy resync */
export function syncApi<T>(promise: Promise<T>, options?: SyncOptions<T>): void {
  promise
    .then((value) => options?.onSuccess?.(value))
    .catch((err) => {
      if (!options?.silent) {
        toast.error(formatApiError(err));
      }
      options?.onFail?.();
    });
}
