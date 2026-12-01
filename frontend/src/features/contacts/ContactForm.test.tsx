import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { mockFetch, renderWithProviders } from "../../test/render";
import { ContactFormDialog } from "./ContactForm";

afterEach(() => vi.unstubAllGlobals());

test("first name is required and email is checked", async () => {
  mockFetch();
  const user = userEvent.setup();
  renderWithProviders(<ContactFormDialog open onOpenChange={() => {}} />);
  const save = screen.getByRole("button", { name: "Save" });
  expect(save).toBeDisabled();
  await user.type(screen.getByLabelText("First name"), "Ada");
  await waitFor(() => expect(save).toBeEnabled());
  await user.type(screen.getByLabelText("Email"), "ada@");
  expect(await screen.findByText("Enter an email address such as ada@acme.com")).toBeInTheDocument();
  expect(save).toBeDisabled();
  await user.type(screen.getByLabelText("Email"), "calc.example");
  await waitFor(() => expect(save).toBeEnabled());
  expect(screen.getByLabelText("Status")).toHaveValue("lead");
});
