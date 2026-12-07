import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { ApiError } from "../../api/client";
import type { Deal } from "../../api/types";
import { todayIso } from "../../lib/dates";
import { mockFetch, renderWithProviders } from "../../test/render";
import { DealForm } from "./DealForm";

afterEach(() => vi.unstubAllGlobals());

const deal: Deal = {
  id: 7,
  name: "Cold-chain monitoring",
  organization_id: 3,
  organization_name: "Northwind Logistics",
  former_organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: "proposal",
  value_cents: 5_250_000,
  probability: 42,
  expected_cents: 2_205_000,
  close_date: "2027-01-15",
  position: 0,
  late: false,
  created_at: "2026-10-01T09:00:00",
  updated_at: "2026-10-01T09:00:00",
};

function setup(props: Partial<Parameters<typeof DealForm>[0]> = {}) {
  mockFetch();
  const onSubmit = vi.fn(async () => {});
  renderWithProviders(<DealForm onCancel={() => {}} onSubmit={onSubmit} {...props} />);
  return { onSubmit, user: userEvent.setup() };
}

const save = () => screen.getByRole("button", { name: "Save" });

test("Save stays disabled until the required fields are filled", async () => {
  const { user, onSubmit } = setup({ defaults: { organization_id: 3, organization_name: "Northwind Logistics" } });
  expect(save()).toBeDisabled();
  await user.type(screen.getByLabelText("Name"), "Fleet cameras");
  expect(save()).toBeDisabled();
  await user.type(screen.getByLabelText("Value (US$)"), "12,500.50");
  await user.type(screen.getByLabelText("Close date"), "2027-02-01");
  await waitFor(() => expect(save()).toBeEnabled());
  await user.click(save());
  expect(onSubmit).toHaveBeenCalledWith({
    name: "Fleet cameras",
    organization_id: 3,
    contact_id: null,
    stage: "new",
    value_cents: 1_250_050,
    probability: 10,
    close_date: "2027-02-01",
  });
});

test("adding needs an organization", async () => {
  const { user } = setup();
  await user.type(screen.getByLabelText("Name"), "Fleet cameras");
  await user.type(screen.getByLabelText("Value (US$)"), "100");
  await user.type(screen.getByLabelText("Close date"), "2027-02-01");
  expect(save()).toBeDisabled();
});

test("value and probability are checked", async () => {
  const { user } = setup({ deal });
  await user.clear(screen.getByLabelText("Value (US$)"));
  await user.type(screen.getByLabelText("Value (US$)"), "12.345");
  expect(await screen.findByText("Enter an amount in dollars, such as 12500")).toBeInTheDocument();
  await user.clear(screen.getByLabelText("Probability (%)"));
  await user.type(screen.getByLabelText("Probability (%)"), "101");
  expect(await screen.findByText("Enter a whole number from 0 to 100")).toBeInTheDocument();
  expect(save()).toBeDisabled();
});

test("editing keeps a hand-set probability and shows the expected value", async () => {
  const { user, onSubmit } = setup({ deal });
  expect(screen.getByLabelText("Probability (%)")).toHaveValue("42");
  expect(screen.getByText("Expected US$22,050")).toBeInTheDocument();
  await user.type(screen.getByLabelText("Name"), " v2");
  await user.click(save());
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ probability: 42, value_cents: 5_250_000, stage: "proposal" }));
});

test("picking a stage fills in its probability, and today for Won or Lost (D5)", async () => {
  const { user, onSubmit } = setup({ deal });
  await user.selectOptions(screen.getByLabelText("Stage"), "negotiation");
  expect(screen.getByLabelText("Probability (%)")).toHaveValue("75");
  expect(screen.getByLabelText("Close date")).toHaveValue("2027-01-15");
  await user.selectOptions(screen.getByLabelText("Stage"), "won");
  expect(screen.getByLabelText("Probability (%)")).toHaveValue("100");
  expect(screen.getByLabelText("Close date")).toHaveValue(todayIso());
  // Either can still be changed before saving.
  await user.clear(screen.getByLabelText("Probability (%)"));
  await user.type(screen.getByLabelText("Probability (%)"), "90");
  await user.click(save());
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ stage: "won", probability: 90, close_date: todayIso() }));
});

test("picking Won, then an open stage, puts the close date back", async () => {
  const { user, onSubmit } = setup({ deal });
  const stage = screen.getByLabelText("Stage");
  await user.selectOptions(stage, "won");
  await user.selectOptions(stage, "lost");
  expect(screen.getByLabelText("Close date")).toHaveValue(todayIso());
  await user.selectOptions(stage, "negotiation");
  expect(screen.getByLabelText("Close date")).toHaveValue("2027-01-15");
  expect(screen.getByLabelText("Probability (%)")).toHaveValue("75");
  // Back on the saved stage, the hand-set probability stands too (BR2).
  await user.selectOptions(stage, "won");
  await user.selectOptions(stage, "proposal");
  expect(screen.getByLabelText("Close date")).toHaveValue("2027-01-15");
  expect(screen.getByLabelText("Probability (%)")).toHaveValue("42");
  await user.click(save());
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ stage: "proposal", probability: 42, close_date: "2027-01-15" }));
});

test("on a closed deal, picking the other closed stage and back keeps the saved close date", async () => {
  for (const [saved, other] of [["won", "lost"], ["lost", "won"]] as const) {
    const { user, onSubmit } = setup({ deal: { ...deal, stage: saved, probability: saved === "won" ? 100 : 0, close_date: "2026-03-03" } });
    const stage = screen.getByLabelText("Stage");
    await user.selectOptions(stage, other);
    expect(screen.getByLabelText("Close date")).toHaveValue(todayIso());
    await user.selectOptions(stage, saved);
    expect(screen.getByLabelText("Close date")).toHaveValue("2026-03-03");
    await user.click(save());
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ stage: saved, close_date: "2026-03-03" }));
    cleanup();
  }
});

test("a close date typed after picking Won is kept", async () => {
  const { user } = setup({ deal });
  await user.selectOptions(screen.getByLabelText("Stage"), "won");
  await user.clear(screen.getByLabelText("Close date"));
  await user.type(screen.getByLabelText("Close date"), "2026-12-01");
  await user.selectOptions(screen.getByLabelText("Stage"), "negotiation");
  expect(screen.getByLabelText("Close date")).toHaveValue("2026-12-01");
});

test("adding straight into Won defaults the close date to today (D4)", () => {
  setup({ defaults: { stage: "won" } });
  expect(screen.getByLabelText("Close date")).toHaveValue(todayIso());
  expect(screen.getByLabelText("Probability (%)")).toHaveValue("100");
});

test("an orphaned deal saves without an organization and shows the former name", async () => {
  const orphan = { ...deal, organization_id: null, organization_name: null, former_organization_name: "Acme Ltd" };
  const { user, onSubmit } = setup({ deal: orphan });
  expect(screen.getByText("No organization (was Acme Ltd)")).toBeInTheDocument();
  await waitFor(() => expect(save()).toBeEnabled());
  await user.click(save());
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ organization_id: null }));
});

test("a deal that has an organization can't lose it", async () => {
  const { user } = setup({ deal });
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Choose an organization");
  expect(save()).toBeDisabled();
});

test("server errors show by their field", async () => {
  mockFetch();
  const onSubmit = vi.fn(async () => {
    throw new ApiError(422, "too big", { value_cents: "Input should be less than or equal to 100000000000" });
  });
  renderWithProviders(<DealForm deal={deal} onCancel={() => {}} onSubmit={onSubmit} />);
  await userEvent.setup().click(save());
  const field = screen.getByLabelText("Value (US$)").closest("div")!;
  expect(field).toHaveTextContent("Input should be less than or equal to 100000000000");
});
