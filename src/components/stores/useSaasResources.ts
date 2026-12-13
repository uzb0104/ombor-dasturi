import type { StoreTenant } from "@/lib/types";
import { useSaasBilling } from "./useSaasBilling";
import { useSaasComms } from "./useSaasComms";

interface UseSaasResourcesOptions {
  stores: StoreTenant[];
  loadStores: () => Promise<void>;
  confirm: (opts: {
    title: string;
    description: string;
    destructive?: boolean;
    confirmText?: string;
  }) => Promise<boolean>;
}

export function useSaasResources({ stores, loadStores, confirm }: UseSaasResourcesOptions) {
  const comms = useSaasComms({ confirm });
  const billing = useSaasBilling({
    stores,
    loadStores,
    loadAuditLogs: comms.loadAuditLogs,
    confirm,
  });

  const refreshAll = () => {
    void loadStores();
    void billing.loadPayments();
    void comms.loadAnnouncements();
    void comms.loadAuditLogs();
    void billing.loadPlans();
    void comms.loadTickets();
    void comms.loadDemoRequests();
  };

  return {
    refreshAll,
    ...comms,
    ...billing,
  };
}
