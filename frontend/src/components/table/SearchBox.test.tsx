import { act, fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { SearchBox } from "./SearchBox";

test("reports the search 250ms after typing stops", () => {
  vi.useFakeTimers();
  const onChange = vi.fn();
  render(<SearchBox value="" onChange={onChange} placeholder="Search deals" />);
  const input = screen.getByLabelText("Search deals");
  fireEvent.change(input, { target: { value: "a" } });
  act(() => vi.advanceTimersByTime(200));
  fireEvent.change(input, { target: { value: "ac" } });
  act(() => vi.advanceTimersByTime(249));
  expect(onChange).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith("ac");
  vi.useRealTimers();
});

test("follows the URL when it changes elsewhere", () => {
  const { rerender } = render(<SearchBox value="one" onChange={() => {}} placeholder="Search" />);
  rerender(<SearchBox value="two" onChange={() => {}} placeholder="Search" />);
  expect(screen.getByLabelText("Search")).toHaveValue("two");
});
