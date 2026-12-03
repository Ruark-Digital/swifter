import { getRequest } from "@/lib/axiosInstance";
import type { ApiResponse, ContractDetail } from "@/types";
import type { AxiosRequestConfig } from "axios";
import type { ManagerListRfisQuery } from "./contractManagerApi";

type ViewOnlyContractPartyDTO = {
  _id?: string;
  name?: string;
  email?: string;
  role?: { _id?: string; name?: string };
  phone?: string;
};

type ViewOnlyContractTypeDTO = {
  _id?: string;
  name?: string;
};

type ViewOnlyContractPersonnelDTO = {
  _id?: string;
  name?: string;
  email?: string;
  role?: string;
  phone?: string;
};

type ViewOnlyContractDTO = Omit<
  Partial<ContractDetail>,
  "project" | "vendor" | "contractType" | "creator" | "internalTeam" | "vendorPersonnel"
> & {
  project?: ViewOnlyContractTypeDTO | string;
  vendor?: ViewOnlyContractTypeDTO | string;
  contractType?: ViewOnlyContractTypeDTO | string;
  creator?: ViewOnlyContractPartyDTO;
  internalTeam?: ViewOnlyContractPartyDTO[];
  vendorPersonnel?: ViewOnlyContractPersonnelDTO[];
};

type GetParams = { url: string; config?: AxiosRequestConfig };

const normalizeViewOnlyContract = (
  contract?: ViewOnlyContractDTO,
): ContractDetail | undefined => {
  if (!contract) return undefined;
  return contract as ContractDetail;
};

export const createViewOnlyApi = (
  client = {
    get: (params: GetParams) => getRequest(params),
  },
) => ({
  getContract: async (contractId: string) => {
    const res = (await client.get({
      url: `/contract/user/contracts/${contractId}`,
    })) as ApiResponse<ViewOnlyContractDTO>;
    return {
      ...res,
      data: {
        ...res.data,
        data: normalizeViewOnlyContract(res.data?.data),
      },
    } as ApiResponse<ContractDetail>;
  },
  listRfis: async (contractId: string, query?: ManagerListRfisQuery) => {
    const res = await client.get({
      url: `/contract/user/contracts/${contractId}/rfi`,
      config: query ? { params: query } : undefined,
    });
    return res as ApiResponse<{
      data?: {
        contractRfis?: any[];
        total?: number;
        page?: number;
        skip?: number;
      };
    }>;
  },
  // Contract list + stats for the View Only role. The manager list endpoints
  // (`/contract/manager/contracts`, `/me`) 403 for a view-only user — which is
  // why they saw no contracts (QA #102) — and there is no `/user/contracts/me`
  // (view-only has no "My Contracts" concept, QA #103). Use the read-only
  // `/contract/user/contracts` surface instead.
  listContracts: async (query?: {
    page?: number;
    limit?: number;
    search?: string;
  }) => {
    return client.get({
      url: `/contract/user/contracts`,
      config: query ? { params: query } : undefined,
    });
  },
  getStats: async () => {
    return client.get({ url: `/contract/user/contracts/stats` });
  },
});

export const viewOnlyApi = createViewOnlyApi();
