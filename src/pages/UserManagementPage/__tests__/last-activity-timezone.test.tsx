import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UserManagementPage from "../UserManagementPage";

// A user's last activity belongs to no entity, so it renders in the timezone
// the app uses for record-less dates (useDateTimeZone): the logged-in user's
// zone, labelled — never the browser's.
const getRequestMock = vi.fn();
const useUserMock = vi.fn();

vi.mock("@/lib/axiosInstance", () => ({
  getRequest: (...args: unknown[]) => getRequestMock(...args),
  putRequest: vi.fn(),
  postRequest: vi.fn(),
  deleteRequest: vi.fn(),
}));
vi.mock("@/store/authSlice", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/store/authSlice")>()),
  useUser: () => useUserMock(),
}));
vi.mock("@/hooks/useToaster", () => ({ useToastHandler: () => ({}) }));
vi.mock("../components/CreateUserDialog", () => ({ default: () => null }));
vi.mock("../components/EditUserDialog", () => ({ default: () => null }));
vi.mock("../components/UserDetailsSheet", () => ({ default: () => null }));
vi.mock("../components/UserStats", () => ({ default: () => null }));

const originalTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Africa/Lagos";
});
afterAll(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe("User Management Last Activity timezone", () => {
  it("renders in the logged-in user's zone with its label, not the browser's", async () => {
    useUserMock.mockReturnValue({ timezone: "Pacific/Auckland" });
    getRequestMock.mockResolvedValue({
      data: {
        data: {
          data: [
            {
              _id: "u1",
              firstName: "Ada",
              lastName: "Obi",
              email: "ada@example.com",
              role: "evaluator",
              status: "accepted",
              // 18:44 UTC = 07:44 NZDT next day (19:44 in Lagos).
              lastActivity: "2026-11-25T18:44:00.000Z",
            },
          ],
          total: 1,
          page: 1,
          limit: 10,
        },
      },
    });

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter>
          <UserManagementPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Nov 26, 2026 7:44 AM NZDT")).toBeTruthy();
  });
});
