import React from "react";
import { DataTable } from "@/components/layouts/DataTable";
import { DropdownFilters } from "@/components/layouts/SolicitationFilters";
import type { ColumnDef, PaginationState } from "@tanstack/react-table";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { ConfirmAlert } from "@/components/layouts/ConfirmAlert";
import { Link } from "react-router-dom";
import {
  isWithinInterval,
  subDays,
  startOfDay,
  endOfDay,
} from "date-fns";
import { useUserRole } from "@/hooks/useUserRole";
import { useUser } from "@/store/authSlice";
import ContractLifecycleDialog from "@/pages/ContractManagementPage/components/ContractLifecycleDialog";
import CreateMSADialog from "@/pages/MsaPage/layouts/CreateMSADialog";
import {
  type LifecycleAction,
  isEditableStatus,
  availableLifecycleActions,
} from "@/pages/ContractManagementPage/components/contractLifecycle";
import { formatListDate } from "@/lib/zonedDate";

export type MsaRow = {
  id: string;
  title: string;
  code: string;
  vendor: string;
  value?: string;
  owner: string;
  published?: string;
  createdAt?: string;
  endDate?: string;
  timezone?: string;
  status:
    | "Active"
    | "Draft"
    | "Expired"
    | "Terminated"
    | "Suspended"
    | "Pending Approval";
  category?: string;
  /** Creator `_id` — fallback for owner-based action gating when the BE
   *  `owner` boolean is absent. */
  ownerId?: string;
  /** BE-computed ownership for the current user, when provided. */
  isOwner?: boolean;
};

// Shared "which row's action menu is open" state, read via context instead of
// being threaded through the memoized column defs: a column `cell` that closes
// over it gets a new identity on every menu open/close, which remounts every
// row's MsaActionsCell and wipes its editOpen/lifecycle state before the dialog
// opens (Edit MSA silently did nothing, QA-047). Same fix as ContractsTable.
const OpenRowMenuContext = React.createContext<{
  openRowId: string | null;
  setOpenRowId: (id: string | null) => void;
}>({ openRowId: null, setOpenRowId: () => {} });

const MsaActionsCell: React.FC<{
  row: MsaRow;
  enableTakeOver?: boolean;
  onOpenTakeOver?: (id: string) => void;
}> = ({ row, enableTakeOver, onOpenTakeOver }) => {
  const { openRowId, setOpenRowId } = React.useContext(OpenRowMenuContext);
  const menuOpen = openRowId === row.id;
  const onMenuOpenChange = React.useCallback(
    (open: boolean) => setOpenRowId(open ? row.id : null),
    [row.id, setOpenRowId],
  );
  const { isManager } = useUserRole();
  const currentUserId = useUser()?._id;
  const [editOpen, setEditOpen] = React.useState(false);
  const [lifecycle, setLifecycle] = React.useState<LifecycleAction | null>(null);

  const hasId = !!row.id;
  // Prefer the BE-computed `owner` flag; fall back to id-matching when absent.
  const isOwner =
    typeof row.isOwner === "boolean"
      ? row.isOwner
      : !!currentUserId && !!row.ownerId && currentUserId === row.ownerId;
  // Take-over requests only apply to a live MSA (active/published). Status is
  // stored raw (lowercase) on the row despite the capitalized display union.
  const rawStatus = String(row.status).toLowerCase();
  const isLiveMsa = rawStatus === "active" || rawStatus === "publish";
  const lifecycleActions = availableLifecycleActions(row.status);
  const canEdit = isManager && isOwner && hasId && isEditableStatus(row.status);
  const canManage = isManager && !isOwner && hasId;
  const showTerminate =
    isManager && isOwner && hasId && lifecycleActions.includes("terminate");
  const showSuspend =
    isManager && isOwner && hasId && lifecycleActions.includes("suspend");
  const showComplete =
    isManager && isOwner && hasId && lifecycleActions.includes("complete");

  // Close the menu before opening the controlled dialog so the dropdown doesn't
  // linger behind it or fight the dialog for focus.
  const openLifecycle = (a: LifecycleAction) => {
    onMenuOpenChange(false);
    setLifecycle(a);
  };

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={onMenuOpenChange}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" data-testid="msa-actions-dropdown">
            ⋮
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {hasId ? (
            <DropdownMenuItem asChild data-testid="msa-view-details">
              <Link to={`/dashboard/msa/${row.id}`}>View MSA</Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem disabled data-testid="msa-view-details">
              View MSA
            </DropdownMenuItem>
          )}
          {enableTakeOver && hasId && row.isOwner === false && isLiveMsa && (
            <DropdownMenuItem
              data-testid="msa-request-takeover"
              onSelect={(e) => {
                e.preventDefault();
                onMenuOpenChange(false);
                onOpenTakeOver?.(row.id);
              }}
            >
              Request take-over
            </DropdownMenuItem>
          )}
          {canManage && (
            <DropdownMenuItem
              data-testid="manage-msa"
              onSelect={(e) => {
                e.preventDefault();
                openLifecycle("manage");
              }}
            >
              Manage MSA
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuItem
              data-testid="edit-msa"
              onSelect={(e) => {
                e.preventDefault();
                onMenuOpenChange(false);
                setEditOpen(true);
              }}
            >
              Edit MSA
            </DropdownMenuItem>
          )}
          {showComplete && (
            <DropdownMenuItem
              data-testid="complete-msa"
              onSelect={(e) => {
                e.preventDefault();
                openLifecycle("complete");
              }}
            >
              Complete MSA
            </DropdownMenuItem>
          )}
          {showSuspend && (
            <DropdownMenuItem
              data-testid="suspend-msa"
              onSelect={(e) => {
                e.preventDefault();
                openLifecycle("suspend");
              }}
            >
              Suspend MSA
            </DropdownMenuItem>
          )}
          {showTerminate && (
            <DropdownMenuItem
              className="text-red-600 focus:text-red-600"
              data-testid="terminate-msa"
              onSelect={(e) => {
                e.preventDefault();
                openLifecycle("terminate");
              }}
            >
              Terminate MSA
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {canEdit && (
        <CreateMSADialog
          editingMsaId={row.id}
          open={editOpen}
          onOpenChange={setEditOpen}
        />
      )}

      <ContractLifecycleDialog
        kind="msa"
        id={row.id}
        title={row.title}
        action={lifecycle}
        open={lifecycle !== null}
        onOpenChange={(o) => {
          if (!o) setLifecycle(null);
        }}
      />
    </>
  );
};

const columns: ColumnDef<MsaRow>[] = [
  {
    accessorKey: "title",
    header: "MSA",
    cell: ({ row }) => (
      // QA #44: make the MSA name clickable through to its detail page, like
      // the contract and solicitation lists. Fall back to plain text when the
      // row has no id (mirrors the "View MSA" action's disabled state).
      <div className="flex flex-col">
        {row.original.id ? (
          <Link
            to={`/dashboard/msa/${row.original.id}`}
            title={row.original.title}
            data-testid="msa-name-link"
            className="font-medium text-slate-900 dark:text-slate-100 underline-offset-2 hover:underline"
          >
            {row.original.title}
          </Link>
        ) : (
          <span className="font-medium text-slate-900 dark:text-slate-100">{row.original.title}</span>
        )}
        <span className="text-xs text-slate-500 dark:text-slate-400">{row.original.code}</span>
      </div>
    ),
  },
  { accessorKey: "vendor", header: "Vendor" },
  {
    accessorKey: "value",
    header: "Original Value",
    cell: ({ getValue }) => {
      const v = getValue<string | undefined>();
      return <span className="font-semibold text-slate-900 dark:text-slate-100">{v ?? "-"}</span>;
    },
  },
  { accessorKey: "owner", header: "Owner" },
  {
    id: "date",
    header: "Date",
    cell: ({ row }) => (
      <div className="text-xs text-slate-500 dark:text-slate-400">
        {row.original.published ? (
          <div>
            Published: {formatListDate(row.original.published, row.original.timezone, undefined, { kind: "instant", fallbackTz: "UTC" })}
          </div>
        ) : (
          row.original.createdAt && (
            <div>
              Created: {formatListDate(row.original.createdAt, row.original.timezone, undefined, { kind: "instant", fallbackTz: "UTC" })}
            </div>
          )
        )}
        {row.original.endDate && (
          <div>
            End Date: {formatListDate(row.original.endDate, row.original.timezone, row.original.published, { fallbackTz: "UTC" })}
          </div>
        )}
      </div>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ getValue }) => {
      // Backend emits raw lowercase/snake values ("publish",
      // "pending_approval", "draft", …). Mirror ContractsTable: map to
      // a human label, then pick the tone. Previously "publish" fell
      // through the fallback case and rendered yellow.
      const raw = String(getValue<MsaRow["status"]>() ?? "");
      const label =
        raw === "active"
          ? "Active"
          : raw === "publish"
            ? "Published"
            : raw === "draft"
              ? "Draft"
              : raw === "expired"
                ? "Expired"
                : raw === "terminated"
                  ? "Terminated"
                  : raw === "suspended"
                    ? "Suspended"
                    : raw === "pending_approval"
                      ? "Pending Approval"
                      : raw;
      const tone =
        label === "Active" || label === "Published"
          ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
          : label === "Draft"
            ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            : label === "Pending Approval"
              ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300"
              : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
      return (
        <span
          data-testid="msa-status-badge"
          className={`px-2 py-1 rounded-full text-xs font-medium ${tone}`}
        >
          {label}
        </span>
      );
    },
  },
  {
    id: "actions",
    header: "Actions",
    // Actual cell renderer is injected by MsaTable so the row-level
    // dropdown state can live at the table level (one menu open at a time).
    cell: () => null,
  },
];

type MsaTableProps = {
  rows?: MsaRow[];
  isLoading?: boolean;
  totalCount?: number;
  pagination?: PaginationState;
  setPagination?: React.Dispatch<React.SetStateAction<PaginationState>>;
  statusFilter?: string;
  onStatusFilterChange?: (status: string) => void;
  categoryFilter?: string;
  onCategoryFilterChange?: (category: string) => void;
  dateFilter?: string;
  onDateFilterChange?: (date: string) => void;
  /** Enables the "Request take-over" row action (project managers only). */
  enableTakeOver?: boolean;
  onRequestTakeOver?: (msaId: string) => void;
  isRequestingTakeOver?: boolean;
};

const MsaTable: React.FC<MsaTableProps> = ({
  rows = [],
  isLoading,
  totalCount,
  pagination: paginationProp,
  setPagination: setPaginationProp,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  dateFilter,
  onDateFilterChange,
  enableTakeOver,
  onRequestTakeOver,
  isRequestingTakeOver,
}) => {
  const [search, setSearch] = React.useState("");
  const [openMenuRowId, setOpenMenuRowId] = React.useState<string | null>(null);
  const openRowMenuContextValue = React.useMemo(
    () => ({ openRowId: openMenuRowId, setOpenRowId: setOpenMenuRowId }),
    [openMenuRowId],
  );
  const [takeOverId, setTakeOverId] = React.useState<string | null>(null);

  // Close the take-over dialog once the parent's mutation settles (loading
  // flips back to false), mirroring VendorContractsTable.
  const wasRequestingTakeOverRef = React.useRef(false);
  React.useEffect(() => {
    if (wasRequestingTakeOverRef.current && !isRequestingTakeOver) {
      setTakeOverId(null);
    }
    wasRequestingTakeOverRef.current = Boolean(isRequestingTakeOver);
  }, [isRequestingTakeOver]);
  const [localPagination, setLocalPagination] = React.useState<PaginationState>(
    {
      pageIndex: 0,
      pageSize: 10,
    },
  );
  const pagination = paginationProp ?? localPagination;
  const setPagination = setPaginationProp ?? setLocalPagination;
  const data = React.useMemo(() => rows ?? [], [rows]);

  // The open-menu state is shared through OpenRowMenuContext (not captured
  // here) so this column def stays stable and rows don't remount.
  const tableColumns = React.useMemo<ColumnDef<MsaRow>[]>(
    () =>
      columns.map((column) => {
        if (column.id !== "actions") return column;
        return {
          ...column,
          cell: ({ row }: { row: { original: MsaRow } }) => (
            <MsaActionsCell
              row={row.original}
              enableTakeOver={enableTakeOver}
              onOpenTakeOver={setTakeOverId}
            />
          ),
        } as ColumnDef<MsaRow>;
      }),
    [enableTakeOver],
  );

  const normalizeStatus = React.useCallback((value?: string) => {
    const v = (value ?? "").trim().toLowerCase().replace(/\s+/g, "_");
    // The API counts/filters a published MSA as "active" (stats + list filter).
    return v === "publish" ? "active" : v;
  }, []);

  const filteredRows = React.useMemo(() => {
    let result = data;

    if (search) {
      const query = search.toLowerCase();
      result = result.filter((row) => {
        return (
          row.title.toLowerCase().includes(query) ||
          row.code.toLowerCase().includes(query)
        );
      });
    }

    if (statusFilter && statusFilter !== "all") {
      result = result.filter((row) => {
        return normalizeStatus(row.status) === normalizeStatus(statusFilter);
      });
    }

    if (categoryFilter && categoryFilter !== "all") {
      result = result.filter((row) => {
        return row.category?.toLowerCase() === categoryFilter.toLowerCase();
      });
    }

    if (dateFilter && dateFilter !== "all" && dateFilter !== "custom") {
      const now = new Date();
      result = result.filter((row) => {
        const filterDate = row.published ?? row.createdAt;
        if (!filterDate) return false;
        const publishedDate = new Date(filterDate);

        if (dateFilter === "today") {
          return isWithinInterval(publishedDate, {
            start: startOfDay(now),
            end: endOfDay(now),
          });
        }
        if (dateFilter === "last7days") {
          return isWithinInterval(publishedDate, {
            start: startOfDay(subDays(now, 7)),
            end: endOfDay(now),
          });
        }
        if (dateFilter === "last30days") {
          return isWithinInterval(publishedDate, {
            start: startOfDay(subDays(now, 30)),
            end: endOfDay(now),
          });
        }
        return true;
      });
    }

    return result;
  }, [data, search, statusFilter, categoryFilter, dateFilter, normalizeStatus]);

  const handleFilterChange = (filterTitle: string, value: string) => {
    const title = filterTitle.toLowerCase();
    if (title === "status" && onStatusFilterChange) {
      onStatusFilterChange(value);
    } else if (title === "category" && onCategoryFilterChange) {
      onCategoryFilterChange(value);
    } else if (title === "date" && onDateFilterChange) {
      onDateFilterChange(value);
    }
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  };

  return (
    <div className="space-y-4" data-testid="msa-table">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Master Service Agreement
          </span>
          <Input
            placeholder="Search contract"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPagination((prev) => ({ ...prev, pageIndex: 0 }));
            }}
            data-testid="msa-search-input"
            className="h-10 w-[260px]"
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <DropdownFilters
            selectedValues={{
              Status: statusFilter || "all",
              Category: categoryFilter || "all",
              Date: dateFilter || "all",
            }}
            filters={[
              {
                title: "Date",
                showIcon: true,
                options: [
                  {
                    hasOptions: true,
                    value: "date",
                    label: "Date Created",
                    subOptions: [
                      { title: "All", value: "all" },
                      { title: "Today", value: "today" },
                      { title: "Last 7 Days", value: "last7days" },
                      { title: "Last 30 Days", value: "last30days" },
                      { title: "Custom", value: "custom" },
                    ],
                  },
                ],
              },
              {
                title: "Status",
                showIcon: true,
                options: [
                  { label: "All", value: "all" },
                  { label: "Active", value: "active" },
                  { label: "Draft", value: "draft" },
                  { label: "Expired", value: "expired" },
                  { label: "Terminated", value: "terminated" },
                  { label: "Suspended", value: "suspended" },
                  { label: "Pending Approval", value: "pending_approval" },
                ],
              },
              {
                title: "Category",
                options: [
                  { label: "All", value: "all" },
                  {
                    label: "Major Work Construction",
                    value: "major_work_construction",
                  },
                  {
                    label: "Minor Work Contruction",
                    value: "minor_work_contruction",
                  },
                  {
                    label: "Engineering & Consulting",
                    value: "engineering_consulting",
                  },
                  {
                    label: "Environmental Services",
                    value: "environmental_services",
                  },
                  {
                    label: "Master Supply Agreement",
                    value: "master_supply_agreement",
                  },
                  {
                    label: "Geo-Technical Services",
                    value: "geo_technical_services",
                  },
                  { label: "Others", value: "others" },
                ],
              },
            ]}
            onFilterChange={handleFilterChange}
          />
        </div>
      </div>

      <OpenRowMenuContext.Provider value={openRowMenuContextValue}>
      <DataTable<MsaRow>
        data={filteredRows}
        columns={tableColumns}
        options={{
          disableSelection: true,
          isLoading,
          totalCounts: totalCount ?? filteredRows.length,
          manualPagination: true,
          pagination,
          setPagination,
        }}
        classNames={{
          container: "border border-[#E5E7EB] dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900",
          tHeader: "bg-[#F9FAFB] dark:bg-slate-800",
          tHeadRow: "border-b border-[#E5E7EB] dark:border-slate-800",
          tBody: "bg-white dark:bg-slate-900",
          tRow: "border-b border-[#E5E7EB] dark:border-slate-800",
          tHead: "px-6 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400",
          tCell: "px-6 py-4 text-sm text-slate-700 dark:text-slate-200 align-top",
        }}
      />
      </OpenRowMenuContext.Provider>

      <ConfirmAlert
        open={Boolean(takeOverId)}
        onClose={(o) => !o && setTakeOverId(null)}
        type="info"
        title="Request take-over"
        text="Request to take over this MSA? A Contract Manager must approve before it becomes yours."
        primaryButtonText="Request"
        secondaryButtonText="Cancel"
        primaryButtonLoading={isRequestingTakeOver}
        onPrimaryAction={() => {
          if (takeOverId) onRequestTakeOver?.(takeOverId);
        }}
        onSecondaryAction={() => setTakeOverId(null)}
      />
    </div>
  );
};

export default MsaTable;
