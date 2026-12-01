import { render, screen } from "@testing-library/react";
import { App } from "./App";

test("lands on the dashboard", () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
});
