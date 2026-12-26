import { Building2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BranchesManagement } from "@/components/settings/BranchesManagement";
import { useLocale } from "@/lib/i18n";

interface BranchesManagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branches: string[];
  addBranch: (name: string) => void;
  updateBranch: (oldName: string, newName: string) => void;
  deleteBranch: (name: string, reason?: string) => void;
}

export function BranchesManagementDialog({
  open,
  onOpenChange,
  branches,
  addBranch,
  updateBranch,
  deleteBranch,
}: BranchesManagementDialogProps) {
  const { tr } = useLocale();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            {tr("Ombor va filiallarni boshqarish", "Управление складами и филиалами")}
          </DialogTitle>
        </DialogHeader>
        <BranchesManagement
          branches={branches}
          add={addBranch}
          update={updateBranch}
          remove={deleteBranch}
        />
      </DialogContent>
    </Dialog>
  );
}
