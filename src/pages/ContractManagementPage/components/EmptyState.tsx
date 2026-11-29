import React from "react";
import { Button } from "@/components/ui/button";
import { HugeiconsIcon } from "@hugeicons/react";
import { FolderOffIcon, Add01Icon } from "@hugeicons/core-free-icons";
import { useUserRole } from "@/hooks/useUserRole";
import CreateContractSheet from "./CreateContractSheet";

type EmptyStateProps = {
  isReadOnly?: boolean;
};

const EmptyState: React.FC<EmptyStateProps> = ({ isReadOnly }) => {
  // Only users holding the contract_manager role can create contracts (a
  // procurement lead without it cannot; one who also holds it can).
  const { canCreateContracts } = useUserRole();
  const canCreate = canCreateContracts && !isReadOnly;

  return (
    <div
      className="flex flex-col items-center justify-center h-[520px] space-y-4"
      data-testid="empty-state"
    >
      {canCreate ? (
        <CreateContractSheet
          trigger={
            <span className="inline-flex" data-testid="create-contract-icon">
              <HugeiconsIcon
                icon={FolderOffIcon}
                className="h-14 w-14 text-slate-400 cursor-pointer"
                aria-hidden
              />
            </span>
          }
        />
      ) : (
        <HugeiconsIcon
          icon={FolderOffIcon}
          className="h-14 w-14 text-slate-400"
          aria-hidden
        />
      )}
      <div className="text-center space-y-1">
        <p className="text-2xl font-semibold text-slate-600">
          {canCreate ? "No Contracts Yet" : "No contracts available"}
        </p>
        <p className="text-sm text-slate-500 max-w-md">
          {canCreate
            ? "You don’t have any contracts at the moment. Click the button below to create your first one."
            : "There are no contracts to show yet."}
        </p>
      </div>
      {canCreate && (
        <CreateContractSheet
          trigger={
            <Button className="h-12 rounded-xl" data-testid="create-contract-cta">
              <HugeiconsIcon icon={Add01Icon} className="mr-2 h-4 w-4" /> Create
              Contract
            </Button>
          }
        />
      )}
    </div>
  );
};

export default EmptyState;
