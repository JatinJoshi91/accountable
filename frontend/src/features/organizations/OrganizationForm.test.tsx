import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { mockFetch, renderWithProviders } from "../../test/render";
import { OrganizationFormDialog } from "./OrganizationForm";
import { isWebsite } from "./schema";

afterEach(() => vi.unstubAllGlobals());

test("website check", () => {
  expect(isWebsite("")).toBe(true);
  expect(isWebsite("acme.com")).toBe(true);
  expect(isWebsite("https://acme.example/about")).toBe(true);
  expect(isWebsite("not a url")).toBe(false);
  expect(isWebsite("localhost")).toBe(false);
  expect(isWebsite("ftp://acme.com")).toBe(false);
});

test("name is required, website is checked, and blank fields are sent as empty", async () => {
  const fetch = mockFetch((_url, init) =>
    init?.method === "POST" ? { status: 201, body: { id: 1, name: "Acme" } } : undefined,
  );
  const user = userEvent.setup();
  renderWithProviders(<OrganizationFormDialog open onOpenChange={() => {}} />);
  const save = screen.getByRole("button", { name: "Save" });
  expect(save).toBeDisabled();
  await user.type(screen.getByLabelText("Name"), "Acme");
  await user.type(screen.getByLabelText("Website"), "nope");
  expect(await screen.findByText("Enter a website address such as acme.com")).toBeInTheDocument();
  expect(save).toBeDisabled();
  await user.clear(screen.getByLabelText("Website"));
  await waitFor(() => expect(save).toBeEnabled());
  await user.click(save);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  const [, init] = fetch.mock.calls.find(([, i]) => i?.method === "POST")!;
  expect(JSON.parse(String(init!.body))).toEqual({ name: "Acme", website: null, industry: null, notes: null });
});

test("server field errors show next to the field", async () => {
  mockFetch((_url, init) =>
    init?.method === "POST"
      ? { status: 422, body: { detail: [{ loc: ["body", "name"], msg: "Value error, Taken", type: "value_error" }] } }
      : undefined,
  );
  const user = userEvent.setup();
  renderWithProviders(<OrganizationFormDialog open onOpenChange={() => {}} />);
  await user.type(screen.getByLabelText("Name"), "Acme");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Taken")).toBeInTheDocument();
});
