import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { nextSort, useTableState } from "./useTableState";

function setup(path: string) {
  let location = "";
  function Spy() {
    const l = useLocation();
    location = l.search;
    return null;
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[path]}>
      {children}
      <Spy />
    </MemoryRouter>
  );
  const hook = renderHook(() => useTableState(["status"]), { wrapper });
  return { hook, search: () => location };
}

test("reads state from the URL", () => {
  const { hook } = setup("/contacts?q=ada&sort=email&order=desc&page=3&size=50&status=lead");
  expect(hook.result.current.state).toEqual({
    q: "ada",
    sort: "email",
    order: "desc",
    page: 3,
    pageSize: 50,
    filters: { status: "lead" },
  });
});

test("defaults and bad values", () => {
  const { hook } = setup("/contacts?page=-2&size=7&order=up");
  expect(hook.result.current.state).toMatchObject({ q: "", sort: null, order: null, page: 1, pageSize: 25, filters: {} });
});

test("search, filters and page size go back to page 1; sorting keeps the page", () => {
  const { hook, search } = setup("/contacts?page=4");
  act(() => hook.result.current.setSort("email", "asc"));
  expect(search()).toBe("?page=4&sort=email&order=asc");
  act(() => hook.result.current.setQ("ada"));
  expect(search()).toBe("?sort=email&order=asc&q=ada");
  act(() => hook.result.current.setPage(2));
  act(() => hook.result.current.setFilter("status", "customer"));
  expect(search()).toBe("?sort=email&order=asc&q=ada&status=customer");
  act(() => hook.result.current.setPage(2));
  act(() => hook.result.current.setPageSize(100));
  expect(search()).toBe("?sort=email&order=asc&q=ada&status=customer&size=100");
  act(() => hook.result.current.setQ(""));
  act(() => hook.result.current.setFilter("status", null));
  expect(search()).toBe("?sort=email&order=asc&size=100");
});

test("clicking a heading", () => {
  expect(nextSort({ sort: null, order: null }, "name", "name", "asc")).toEqual({ sort: "name", order: "desc" });
  expect(nextSort({ sort: "name", order: "desc" }, "name", "name", "asc")).toEqual({ sort: "name", order: "asc" });
  expect(nextSort({ sort: null, order: null }, "name", "value_cents", "desc")).toEqual({ sort: "value_cents", order: "desc" });
});
