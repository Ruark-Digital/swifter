import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { PaginationState } from "@tanstack/react-table";
import { SEOWrapper } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";
import { ExportContractsButton } from "@/components/layouts/ExportContractsButton";
import StatsCards from "./components/StatsCards";
import ContractsTable, { ContractRow } from "./components/ContractsTable";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import CreateContractSheet from "./components/CreateContractSheet";
import { getRequest } from "@/lib/axiosInstance";
import type { ApiResponseError } from "@/types";
import { useUserQueryKey } from "@/hooks/useUserQueryKey";
import { useUserRole } from "@/hooks/useUserRole";
import { useUser } from "@/store/authSlice";
import { useToastHandler } from "@/hooks/useToaster";
import { vendorApi } from "./api/vendorApi";
import { viewOnlyApi } from "./api/viewOnlyApi";
import VendorStatsCards from "./components/VendorStatsCards";
import VendorContractsTable, {
  VendorContractRow,
} from "./components/VendorContractsTable";
import { resolveCurrency } from "@/lib/utils";
import { formatListDate } from "@/lib/zonedDate";
import { publishedDateOf } from "./components/contractLifecycle";

type ContractApi = {
  timezone?: string;
  _id: string;
  contractId: string;
  title: string;
  category?: string;
  contractRelationship?: string;
  status:
    | "draft"
    | "pending_approval"
    | "active"
    | "publish"
    | "completed"
    | "cancelled"
    | "expired"
    | "terminated";
  currency?: string;
  totalAmount?: number;
  startDate?: string;
  endDate?: string;
  createdAt?: string;
  datePublished?: string;
  vendor?: { name?: string; id?: string };
  creator?: { name?: string; email?: string; _id?: string };
  projectManager?: { name?: string };
  contractValue?: number;
  /** BE-computed ownership for the current user (preferred over id-matching). */
  owner?: boolean;
};

type ContractStats = {
  all: number;
  draft: number;
  pending: number;
  active: number;
  completed: number;
  suspended: number;
  expired: number;
  cancelled: number;
};

type ContractStatsResponse = {
  status: number;
  message: string;
  data: ContractStats;
};

type ContractListResponse = {
  status: number;
  message: string;
  data: { contracts: ContractApi[]; totalContracts: number };
};

type ApproverContractListResponse = {
  status: number;
  message: string;
  data: {
    contracts: ContractApi[];
    totalContracts: number;
  };
};

type VendorContractApi = {
  timezone?: string;
  id: string;
  title: string;
  contractId: string;
  contractRelationship?: "standalone" | "project" | "msa_project" | "msa";
  contractValue?: number;
  currency?: string;
  status:
    | "active"
    | "completed"
    | "terminated"
    | "suspended"
    | "expired"
    | "cancelled"
    | "publish"
    | "draft"
    | "pending_approval";
  startDate?: string;
  endDate?: string;
  createdAt?: string;
  datePublished?: string;
  company?: string | { name?: string };
  vendor?: { name?: string };
  owner?: boolean;
};

const mapContractRelationshipLabel = (
  relationship?: "standalone" | "project" | "msa_project" | "msa",
): string => {
  if (relationship === "standalone") return "Stand-Alone Project";
  if (relationship === "project") return "Linked to Project";
  if (relationship === "msa_project" || relationship === "msa") {
    return "Linked to MSA";
  }
  return "-";
};

const mapCompanyLabel = (
  company?: string | { name?: string },
  vendor?: { name?: string },
): string => {
  if (typeof company === "string" && company.trim()) return company;
  if (company && typeof company === "object" && company.name) return company.name;
  if (vendor?.name) return vendor.name;
  return "-";
};

type VendorStatsResponse = {
  success: boolean;
  message: string;
  data: {
    all: number;
    active: number;
    completed: number;
    cancelled: number;
    suspended: number;
    expired: number;
  };
};

type VendorContractListResponse = {
  success: boolean;
  message: string;
  data: { contracts: VendorContractApi[]; totalContracts: number };
};

type VendorCompany = { _id: string; name: string };

type VendorCompaniesResponse = {
  message: string;
  data: VendorCompany[];
};

const useContractsStats = (enabled = true) => {
  const queryKey = useUserQueryKey(["contracts-stats"]);
  return useQuery<ContractStatsResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await getRequest({
        url: "/contract/manager/contracts/stats",
      });
      return res.data as ContractStatsResponse;
    },
    enabled,
    staleTime: 60000,
  });
};

const useAllContracts = (
  pagination: PaginationState,
  enabled = true,
  search = "",
) => {
  const queryKey = useUserQueryKey([
    "contracts-all",
    pagination.pageIndex,
    pagination.pageSize,
    search,
  ]);
  return useQuery<ContractListResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await getRequest({
        url: "/contract/manager/contracts",
        config: {
          params: {
            page: pagination.pageIndex + 1,
            limit: pagination.pageSize,
            ...(search ? { search } : {}),
          },
        },
      });
      return res.data as ContractListResponse;
    },
    enabled,
    staleTime: 60000,
  });
};

const useMyContracts = (
  pagination: PaginationState,
  enabled = true,
  search = "",
) => {
  const queryKey = useUserQueryKey([
    "contracts-me",
    pagination.pageIndex,
    pagination.pageSize,
    search,
  ]);
  return useQuery<ContractListResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await getRequest({
        url: "/contract/manager/contracts/me",
        config: {
          params: {
            page: pagination.pageIndex + 1,
            limit: pagination.pageSize,
            ...(search ? { search } : {}),
          },
        },
      });
      return res.data as ContractListResponse;
    },
    enabled,
    staleTime: 60000,
  });
};

// View Only contract list + stats. Hits the read-only `/contract/user/contracts`
// surface (QA #102/#103) — the manager endpoints 403 for this role and there is
// no `/me` variant, so there is no "My Contracts" tab for view-only.
const useViewOnlyContracts = (
  pagination: PaginationState,
  enabled = true,
  search = "",
) => {
  const queryKey = useUserQueryKey([
    "contracts-view-only",
    pagination.pageIndex,
    pagination.pageSize,
    search,
  ]);
  return useQuery<ContractListResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await viewOnlyApi.listContracts({
        page: pagination.pageIndex + 1,
        limit: pagination.pageSize,
        ...(search ? { search } : {}),
      });
      return (res as { data: ContractListResponse }).data;
    },
    enabled,
    staleTime: 60000,
  });
};

const useViewOnlyContractsStats = (enabled = true) => {
  const queryKey = useUserQueryKey(["contracts-view-only-stats"]);
  return useQuery<ContractStatsResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await viewOnlyApi.getStats();
      return (res as { data: ContractStatsResponse }).data;
    },
    enabled,
    staleTime: 60000,
  });
};

const useApproverContractsStats = (enabled = true) => {
  const queryKey = useUserQueryKey(["approver-contracts-stats"]);
  return useQuery<ContractStatsResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await getRequest({
        url: "/contract/approver/contracts/stats",
      });
      return res.data as ContractStatsResponse;
    },
    enabled,
    staleTime: 60000,
  });
};

const useApproverContracts = (
  pagination: PaginationState,
  enabled = true,
  search = "",
) => {
  const queryKey = useUserQueryKey([
    "approver-contracts",
    pagination.pageIndex,
    pagination.pageSize,
    search,
  ]);
  return useQuery<ApproverContractListResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await getRequest({
        url: "/contract/approver/contracts",
        config: {
          params: {
            page: pagination.pageIndex + 1,
            limit: pagination.pageSize,
            ...(search ? { search } : {}),
          },
        },
      });
      return res.data as ApproverContractListResponse;
    },
    enabled,
    staleTime: 60000,
  });
};

const useVendorContractsStats = (enabled = true) => {
  const queryKey = useUserQueryKey(["vendor-contracts-stats"]);
  return useQuery<VendorStatsResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await getRequest({ url: "/contract/vendor/contracts/stats" });
      return res.data as VendorStatsResponse;
    },
    enabled,
    staleTime: 60000,
  });
};

// Status values the BE `status` query param accepts. The vendor Status
// dropdown is aligned to this enum so a selection maps 1:1 to the API; the
// stats-card "closed" aggregate has no BE equivalent and stays client-side.
const VENDOR_BE_STATUSES = [
  "active",
  "completed",
  "suspended",
  "terminated",
  "expired",
] as const;

const useVendorContracts = (
  pagination: PaginationState,
  enabled = true,
  asPM = false,
  company = "all",
  status = "all",
  date = "",
  search = "",
) => {
  // Only forward a status the BE understands; "all"/"closed"/etc. are omitted.
  const beStatus = (VENDOR_BE_STATUSES as readonly string[]).includes(status)
    ? status
    : "";
  const queryKey = useUserQueryKey([
    asPM ? "pm-contracts" : "vendor-contracts",
    pagination.pageIndex,
    pagination.pageSize,
    company,
    beStatus,
    date,
    search,
  ]);
  const url = asPM
    ? "/contract/vendor/contracts/me"
    : "/contract/vendor/contracts";
  return useQuery<VendorContractListResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await getRequest({
        url,
        config: {
          params: {
            page: pagination.pageIndex + 1,
            limit: pagination.pageSize,
            // BE-backed company filter (QA #129): send the selected company's
            // ObjectId so results are scoped across all pages, not just the
            // current one. Omitted when "all" is selected.
            ...(company && company !== "all" ? { company } : {}),
            // BE-backed status + date filters: scoped server-side across all
            // pages. date is a single day (YYYY-MM-DD) per the API.
            ...(beStatus ? { status: beStatus } : {}),
            ...(date ? { date } : {}),
            ...(search ? { search } : {}),
          },
        },
      });
      return res.data as VendorContractListResponse;
    },
    enabled,
    staleTime: 60000,
  });
};

// Companies the authenticated vendor/PM can access, used to populate the
// Company filter dropdown with the full list (not just companies on the
// current page). Feeds the `company` query param above.
const useVendorCompanies = (enabled = true) => {
  const queryKey = useUserQueryKey(["vendor-companies"]);
  return useQuery<VendorCompaniesResponse, ApiResponseError>({
    queryKey,
    queryFn: async () => {
      const res = await getRequest({ url: "/contract/vendor/companies" });
      return res.data as VendorCompaniesResponse;
    },
    enabled,
    staleTime: 60000,
  });
};

const mapStatusToLabel = (
  status: ContractApi["status"],
): ContractRow["status"] => {
  if (status === "active") return "Active";
  if (status === "publish") return "Published";
  if (status === "draft") return "Draft";
  if (status === "expired") return "Expired";
  if (status === "terminated") return "Terminated";
  if (status === "completed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  if (status === "pending_approval") return "Pending Approval";
  return "Suspended";
};

export const mapContractsToRows = (contracts?: ContractApi[], profileCurrency?: string): ContractRow[] => {
  if (!contracts) return [];

  return contracts.map((c) => {
    const value =
      typeof c.contractValue === "number"
        ? new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: resolveCurrency(c.currency, profileCurrency),
            maximumFractionDigits: 0,
          }).format(c.contractValue)
        : undefined;

    return {
      id: c._id,
      contractId: c.contractId,
      title: c.title,
      code: c.contractId,
      vendor: c.vendor?.name ?? c.projectManager?.name ?? "-",
      value,
      owner: c.creator?.name ?? "-",
      ownerId: c.creator?._id,
      isOwner: c.owner,
      published: publishedDateOf(c.status, c.datePublished)
        ? formatListDate(c.datePublished, c.timezone, c.createdAt, { kind: "instant" })
        : undefined,
      endDate: c.endDate ? formatListDate(c.endDate, c.timezone, c.createdAt) : undefined,
      createdAtRaw: c.createdAt,
      status: mapStatusToLabel(c.status),
      category: c.category,
    };
  });
};

const mapVendorStatusToLabel = (
  status: VendorContractApi["status"],
): VendorContractRow["status"] => {
  if (status === "active") return "Active";
  if (status === "publish") return "Published";
  if (status === "draft") return "Draft";
  if (status === "pending_approval") return "Pending Approval";
  if (status === "expired") return "Expired";
  if (status === "suspended") return "Suspended";
  if (status === "terminated") return "Terminated";
  // Align with the manager/approver mapper so the same backend status reads
  // the same on the vendor/PM side (QA #124): completed/cancelled were both
  // collapsing to "Closed", and a rejected contract showed "Closed" here but
  // "Suspended" on the CM/approver side.
  if (status === "completed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  if (status === "rejection") return "Suspended";
  return "Closed";
};

export const mapVendorContractsToRows = (
  contracts?: VendorContractApi[],
  profileCurrency?: string,
): VendorContractRow[] => {
  if (!contracts) return [];
  return contracts.map((c) => {
    const value =
      typeof c.contractValue === "number"
        ? new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: resolveCurrency(c.currency, profileCurrency),
            maximumFractionDigits: 0,
          }).format(c.contractValue)
        : undefined;

    return {
      id: c.id,
      contractId: c.contractId,
      title: c.title,
      code: c.contractId,
      company: mapCompanyLabel(c.company, c.vendor),
      contractRelationship: mapContractRelationshipLabel(c.contractRelationship),
      value,
      published: publishedDateOf(c.status, c.datePublished)
        ? formatListDate(c.datePublished, c.timezone, c.createdAt, { kind: "instant" })
        : undefined,
      endDate: c.endDate ? formatListDate(c.endDate, c.timezone, c.createdAt) : undefined,
      status: mapVendorStatusToLabel(c.status),
      isOwner: c.owner,
    };
  });
};

const ContractManagementPage: React.FC = () => {
  const { isVendor, isProjectManager, isApprover, isViewOnly, isCompanyAdmin, canCreateContracts } =
    useUserRole();
  const isContractVendorLike = isVendor || isProjectManager;
  // View-only uses the read-only `/user/contracts` surface, not the manager one
  // (QA #102/#103), so keep the manager queries off for this role.
  const managerQueriesEnabled =
    !isContractVendorLike && !isApprover && !isViewOnly;
  const approverQueriesEnabled = isApprover;
  const viewOnlyQueriesEnabled = isViewOnly;

  const [allPagination, setAllPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [myPagination, setMyPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [approverPagination, setApproverPagination] =
    React.useState<PaginationState>({
      pageIndex: 0,
      pageSize: 10,
    });
  const [vendorPagination, setVendorPagination] =
    React.useState<PaginationState>({
      pageIndex: 0,
      pageSize: 10,
    });
  const [pmAllPagination, setPmAllPagination] =
    React.useState<PaginationState>({
      pageIndex: 0,
      pageSize: 10,
    });
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  // Selected company filter (QA #129), shared across the vendor/PM tabs and
  // reset on tab switch like statusFilter. Holds a company ObjectId or "all".
  const [companyFilter, setCompanyFilter] = React.useState<string>("all");
  // Selected date filter for the vendor/PM lists — a single day (YYYY-MM-DD)
  // sent to the BE `date` param, or "" for no date filter. Reset on tab switch.
  const [dateFilter, setDateFilter] = React.useState<string>("");

  // Contract search is sent to the BE as the raw `search` param, one per list.
  const [allSearch, setAllSearch] = React.useState("");
  const [mySearch, setMySearch] = React.useState("");
  const [approverSearch, setApproverSearch] = React.useState("");
  // Vendor list / PM "My Contracts" share the vendor query; PM "All" has its own.
  const [vendorSearch, setVendorSearch] = React.useState("");
  const [pmAllSearch, setPmAllSearch] = React.useState("");
  const [viewOnlySearch, setViewOnlySearch] = React.useState("");

  const { data: statsData } = useContractsStats(managerQueriesEnabled);
  const { data: allContractsData, isLoading: isAllContractsLoading } =
    useAllContracts(allPagination, managerQueriesEnabled, allSearch);
  const { data: myContractsData, isLoading: isMyContractsLoading } =
    useMyContracts(myPagination, managerQueriesEnabled, mySearch);
  const { data: approverStatsData } = useApproverContractsStats(
    approverQueriesEnabled,
  );
  const { data: approverContractsData, isLoading: isApproverContractsLoading } =
    useApproverContracts(
      approverPagination,
      approverQueriesEnabled,
      approverSearch,
    );
  const { data: vendorStatsData } =
    useVendorContractsStats(isContractVendorLike);
  const { data: vendorContractsData, isLoading: isVendorContractsLoading } =
    useVendorContracts(
      vendorPagination,
      isContractVendorLike,
      isProjectManager,
      companyFilter,
      statusFilter,
      dateFilter,
      vendorSearch,
    );
  const { data: pmAllContractsData, isLoading: isPmAllContractsLoading } =
    useVendorContracts(
      pmAllPagination,
      isProjectManager,
      false,
      companyFilter,
      statusFilter,
      dateFilter,
      pmAllSearch,
    );
  const { data: vendorCompaniesData } =
    useVendorCompanies(isContractVendorLike);
  const { data: viewOnlyStatsData } =
    useViewOnlyContractsStats(viewOnlyQueriesEnabled);
  const { data: viewOnlyContractsData, isLoading: isViewOnlyContractsLoading } =
    useViewOnlyContracts(allPagination, viewOnlyQueriesEnabled, viewOnlySearch);

  // Full company list for the filter dropdown; value is the ObjectId the BE
  // expects on the `company` query param.
  const companyOptions = React.useMemo(() => {
    const list = vendorCompaniesData?.data ?? [];
    return [
      { label: "All", value: "all" },
      ...list
        .filter((c) => c?.name)
        .map((c) => ({ label: c.name, value: c._id })),
    ];
  }, [vendorCompaniesData]);

  const stats = isApprover
    ? approverStatsData?.data
    : isViewOnly
      ? viewOnlyStatsData?.data
      : statsData?.data;
  const statsCounts = stats
    ? {
        all: stats.all,
        active: stats.active,
        draft: stats.draft,
        suspended: stats.suspended,
        expired: stats.expired,
        terminated: stats.cancelled,
        pending: stats.pending,
      }
    : undefined;

  const user = useUser();
  const profileCurrency = user?.currency;
  const allContractsRows = mapContractsToRows(allContractsData?.data.contracts, profileCurrency);
  const myContractsRows = mapContractsToRows(myContractsData?.data.contracts, profileCurrency);
  const viewOnlyContractsRows = mapContractsToRows(
    viewOnlyContractsData?.data.contracts,
    profileCurrency,
  );
  const approverContractsRows = mapContractsToRows(
    approverContractsData?.data.contracts,
    profileCurrency,
  );
  const vendorContractsRows = mapVendorContractsToRows(
    vendorContractsData?.data.contracts,
    profileCurrency,
  );
  const pmAllContractsRows = mapVendorContractsToRows(
    pmAllContractsData?.data.contracts,
    profileCurrency,
  );

  const toastHandler = useToastHandler();
  const queryClient = useQueryClient();

  const takeOverMutation = useMutation({
    mutationFn: (contractId: string) =>
      vendorApi.requestContractTakeOver(
        contractId,
        user?.projectmanagerId ?? "",
      ),
    onSuccess: () => {
      toastHandler.success(
        "Request sent",
        "Take-over request sent for approval",
      );
      queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === "pm-contracts" ||
          query.queryKey[0] === "vendor-contracts",
      });
    },
    onError: (err: ApiResponseError) => {
      toastHandler.error("Failed to request take-over", err);
    },
  });

  return (
    <div className="space-y-8 pt-10 min-w-0 w-full">
      <SEOWrapper
        title="Contract Management - SwiftPro eProcurement Portal"
        description="Manage contracts efficiently with clear status tracking and quick actions."
        canonical="/dashboard/contract-management"
        robots="noindex, nofollow"
      />

      {isContractVendorLike ? (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold text-slate-900">
                Contracts
              </h2>
              {isViewOnly && (
                <Badge variant="secondary" className="text-xs">
                  Read-only
                </Badge>
              )}
            </div>
          </div>

          <VendorStatsCards
            onStatusClick={(status) => setStatusFilter(status)}
            counts={
              vendorStatsData?.data
                ? {
                    all: vendorStatsData.data.all,
                    active: vendorStatsData.data.active,
                    suspended: vendorStatsData.data.suspended,
                    closed:
                      vendorStatsData.data.completed +
                      vendorStatsData.data.cancelled +
                      vendorStatsData.data.expired,
                    terminated: 0,
                  }
                : undefined
            }
          />

          {isProjectManager ? (
            <Tabs
              defaultValue="all"
              className="w-full bg-transparent space-y-4"
              onValueChange={() => {
                setStatusFilter("all");
                setCompanyFilter("all");
                setDateFilter("");
              }}
            >
              <TabsList className="h-auto rounded-none border-b border-gray-300 dark:border-gray-600 dark:bg-transparent p-0 w-full justify-start bg-transparent">
                <TabsTrigger
                  value="all"
                  className="dark:text-slate-400 data-[state=active]:border-[#2A4467] data-[state=active]:dark:bg-transparent data-[state=active]:dark:text-slate-100 relative rounded-none py-2 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 border-0 border-b-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none flex-none px-3"
                >
                  All Contracts
                </TabsTrigger>
                <TabsTrigger
                  value="mine"
                  className="dark:text-slate-400 data-[state=active]:border-[#2A4467] data-[state=active]:dark:bg-transparent data-[state=active]:dark:text-slate-100 relative rounded-none py-2 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 border-0 border-b-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none flex-none px-3"
                >
                  My Contracts
                </TabsTrigger>
              </TabsList>

              <TabsContent value="all">
                <VendorContractsTable
                  rows={pmAllContractsRows}
                  isLoading={isPmAllContractsLoading}
                  totalCount={pmAllContractsData?.data.totalContracts}
                  isReadOnly={isViewOnly}
                  pagination={pmAllPagination}
                  setPagination={setPmAllPagination}
                  search={pmAllSearch}
                  onSearchChange={setPmAllSearch}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  enableCompanyFilter
                  onCompanyFilterChange={setCompanyFilter}
                  companyOptions={companyOptions}
                  dateFilter={dateFilter}
                  onDateFilterChange={setDateFilter}
                  enableTakeOver
                  onRequestTakeOver={(id) => takeOverMutation.mutate(id)}
                  isRequestingTakeOver={takeOverMutation.isPending}
                />
              </TabsContent>
              <TabsContent value="mine">
                <VendorContractsTable
                  rows={vendorContractsRows}
                  isLoading={isVendorContractsLoading}
                  totalCount={vendorContractsData?.data.totalContracts}
                  isReadOnly={isViewOnly}
                  pagination={vendorPagination}
                  setPagination={setVendorPagination}
                  search={vendorSearch}
                  onSearchChange={setVendorSearch}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  enableCompanyFilter
                  onCompanyFilterChange={setCompanyFilter}
                  companyOptions={companyOptions}
                  dateFilter={dateFilter}
                  onDateFilterChange={setDateFilter}
                />
              </TabsContent>
            </Tabs>
          ) : (
            <VendorContractsTable
              rows={vendorContractsRows}
              isLoading={isVendorContractsLoading}
              totalCount={vendorContractsData?.data.totalContracts}
              isReadOnly={isViewOnly}
              pagination={vendorPagination}
              setPagination={setVendorPagination}
              search={vendorSearch}
              onSearchChange={setVendorSearch}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              enableCompanyFilter
              onCompanyFilterChange={setCompanyFilter}
              companyOptions={companyOptions}
              dateFilter={dateFilter}
              onDateFilterChange={setDateFilter}
            />
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold text-slate-900">
                Contracts
              </h2>
              {isViewOnly && (
                <Badge variant="secondary" className="text-xs">
                  Read-only
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-4">
              {!isViewOnly && (
                <ExportContractsButton
                  endpoint={
                    isApprover
                      ? "/contract/approver/contracts/export"
                      : "/contract/manager/contracts/export"
                  }
                  status={statusFilter}
                  filenameBase="contracts-export"
                />
              )}
              {canCreateContracts && (
                <CreateContractSheet
                  trigger={
                    <Button
                      className="rounded-xl"
                      data-testid="create-contracts-button"
                    >
                      <Plus className="mr-2 h-4 w-4" /> Create Contracts
                    </Button>
                  }
                />
              )}
            </div>
          </div>

          <StatsCards
            counts={statsCounts}
            onStatusClick={(status) => setStatusFilter(status)}
          />

          {isApprover ? (
            <ContractsTable
              rows={approverContractsRows}
              isLoading={isApproverContractsLoading}
              totalCount={approverContractsData?.data.totalContracts}
              pagination={approverPagination}
              setPagination={setApproverPagination}
              search={approverSearch}
              onSearchChange={setApproverSearch}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              // isReadOnly={true}
              // disableActions={isApprover}
            />
          ) : isViewOnly ? (
            // View-only: read-only, All Contracts only — no "My Contracts"
            // (no `/user/contracts/me` endpoint). QA #102/#103.
            <Tabs
              defaultValue="all"
              className="w-full bg-transparent space-y-4"
              onValueChange={() => setStatusFilter("all")}
            >
              <TabsList className="h-auto rounded-none border-b border-gray-300 dark:border-gray-600 dark:bg-transparent p-0 w-full justify-start bg-transparent">
                <TabsTrigger
                  value="all"
                  className="dark:text-slate-400 data-[state=active]:border-[#2A4467] data-[state=active]:dark:bg-transparent data-[state=active]:dark:text-slate-100 relative rounded-none py-2 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 border-0 border-b-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none flex-none px-3"
                >
                  All Contracts
                </TabsTrigger>
              </TabsList>

              <TabsContent value="all">
                <ContractsTable
                  rows={viewOnlyContractsRows}
                  isLoading={isViewOnlyContractsLoading}
                  totalCount={viewOnlyContractsData?.data.totalContracts}
                  isReadOnly
                  pagination={allPagination}
                  setPagination={setAllPagination}
                  search={viewOnlySearch}
                  onSearchChange={setViewOnlySearch}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                />
              </TabsContent>
            </Tabs>
          ) : isCompanyAdmin ? (
            <Tabs
              defaultValue="all"
              className="w-full bg-transparent space-y-4"
              onValueChange={() => setStatusFilter("all")}
            >
              <TabsList className="h-auto rounded-none border-b border-gray-300 dark:border-gray-600 dark:bg-transparent p-0 w-full justify-start bg-transparent">
                <TabsTrigger
                  value="all"
                  className="dark:text-slate-400 data-[state=active]:border-[#2A4467] data-[state=active]:dark:bg-transparent data-[state=active]:dark:text-slate-100 relative rounded-none py-2 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 border-0 border-b-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none flex-none px-3"
                >
                  All Contracts
                </TabsTrigger>
              </TabsList>

              <TabsContent value="all">
                <ContractsTable
                  rows={allContractsRows}
                  isLoading={isAllContractsLoading}
                  totalCount={allContractsData?.data.totalContracts}
                  isReadOnly={isViewOnly}
                  pagination={allPagination}
                  setPagination={setAllPagination}
                  search={allSearch}
                  onSearchChange={setAllSearch}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                />
              </TabsContent>
            </Tabs>
          ) : (
            <Tabs
              defaultValue="all"
              className="w-full bg-transparent space-y-4"
              onValueChange={() => setStatusFilter("all")}
            >
              <TabsList className="h-auto rounded-none border-b border-gray-300 dark:border-gray-600 dark:bg-transparent p-0 w-full justify-start bg-transparent">
                <TabsTrigger
                  value="all"
                  className="dark:text-slate-400 data-[state=active]:border-[#2A4467] data-[state=active]:dark:bg-transparent data-[state=active]:dark:text-slate-100 relative rounded-none py-2 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 border-0 border-b-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none flex-none px-3"
                >
                  All Contracts
                </TabsTrigger>
                <TabsTrigger
                  value="mine"
                  className="dark:text-slate-400 data-[state=active]:border-[#2A4467] data-[state=active]:dark:bg-transparent data-[state=active]:dark:text-slate-100 relative rounded-none py-2 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 border-0 border-b-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none flex-none px-3"
                >
                  My Contracts
                </TabsTrigger>
              </TabsList>

              <TabsContent value="all">
                <ContractsTable
                  rows={allContractsRows}
                  isLoading={isAllContractsLoading}
                  totalCount={allContractsData?.data.totalContracts}
                  isReadOnly={isViewOnly}
                  pagination={allPagination}
                  setPagination={setAllPagination}
                  search={allSearch}
                  onSearchChange={setAllSearch}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  // disableActions={isCompanyAdmin}
                />
              </TabsContent>
              <TabsContent value="mine">
                <ContractsTable
                  rows={myContractsRows}
                  isLoading={isMyContractsLoading}
                  totalCount={myContractsData?.data.totalContracts}
                  isReadOnly={isViewOnly}
                  pagination={myPagination}
                  setPagination={setMyPagination}
                  search={mySearch}
                  onSearchChange={setMySearch}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  // disableActions={isCompanyAdmin}
                />
              </TabsContent>
            </Tabs>
          )}
        </>
      )}
    </div>
  );
};

export default ContractManagementPage;
