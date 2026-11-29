import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import FileUploadDialog from "../components/FileUploadDialog";

const postRequestMock = vi.fn();

vi.mock("@/lib/axiosInstance", () => ({
  postRequest: (...args: unknown[]) => postRequestMock(...args),
}));

vi.mock("@/hooks/useToaster", () => ({
  useToastHandler: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const FILE_NAME = "Download the Labour Rate Schedule.xlsx";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// Axios rejects a 409 with its own generic message; the server's text is in response.data.
const conflict = Object.assign(new Error("Request failed with status code 409"), {
  response: { status: 409, data: { message: "This file has already been uploaded" } },
});

const renderDialog = (onFilesUploaded = vi.fn()) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FileUploadDialog
        open
        onOpenChange={vi.fn()}
        onFilesUploaded={onFilesUploaded}
        requiredDocumentId="doc-1"
        type="xlsx"
        acceptedTypes={[".xlsx"]}
      />
    </QueryClientProvider>,
  );
  return onFilesUploaded;
};

const pick = async (file: File) => {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
  // react-dropzone reads the files asynchronously.
  await screen.findAllByText(FILE_NAME);
};

describe("FileUploadDialog — same file and upload errors", () => {
  // jsdom has no object URLs; the dialog makes one per picked file for preview.
  beforeAll(() => {
    URL.createObjectURL = vi.fn(() => "blob:preview");
  });
  afterEach(() => postRequestMock.mockReset());

  it("queues a file picked twice only once and sends one upload", async () => {
    postRequestMock.mockRejectedValue(conflict);
    renderDialog();
    const file = new File(["rates"], FILE_NAME, { type: XLSX });

    await pick(file);
    await pick(file);

    expect(screen.getAllByText(FILE_NAME)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Upload Files/ }));
    await waitFor(() => expect(postRequestMock).toHaveBeenCalledTimes(1));
  });

  it("shows the server's message for a 409, not axios's text, and lets the user remove and retry", async () => {
    postRequestMock.mockRejectedValueOnce(conflict);
    const onFilesUploaded = renderDialog();
    const file = new File(["rates"], FILE_NAME, { type: XLSX });

    await pick(file);
    fireEvent.click(screen.getByRole("button", { name: /Upload Files/ }));

    expect(await screen.findByText("This file has already been uploaded")).toBeTruthy();
    expect(screen.queryByText(/Request failed with status code/)).toBeNull();

    // Remove the failed item, pick it again and retry.
    fireEvent.click(screen.getByRole("button", { name: `Remove ${FILE_NAME}` }));
    expect(screen.queryByText(FILE_NAME)).toBeNull();

    postRequestMock.mockResolvedValueOnce({
      data: { data: [{ name: FILE_NAME, url: "https://x/u", type: XLSX, size: "5", uploadedAt: "" }] },
    });
    await pick(file);
    expect(screen.queryByText("This file has already been uploaded")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Upload Files/ }));

    await waitFor(() => expect(onFilesUploaded).toHaveBeenCalledTimes(1));
    expect(onFilesUploaded.mock.calls[0][0]).toEqual([
      expect.objectContaining({ name: FILE_NAME, url: "https://x/u" }),
    ]);
  });
});
