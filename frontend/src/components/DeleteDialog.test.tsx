import { impactMessage } from "./DeleteDialog";

test("organization wording for zero, one and many", () => {
  expect(impactMessage("organizations", { name: "Acme Ltd", contacts: 4, deals: 3 })).toBe(
    "Acme Ltd has 4 contacts and 3 deals. They will be kept, with no organization.",
  );
  expect(impactMessage("organizations", { name: "Acme Ltd", contacts: 1, deals: 0 })).toBe(
    "Acme Ltd has 1 contact. It will be kept, with no organization.",
  );
  expect(impactMessage("organizations", { name: "Acme Ltd", contacts: 0, deals: 1 })).toBe(
    "Acme Ltd has 1 deal. It will be kept, with no organization.",
  );
  expect(impactMessage("organizations", { name: "Acme Ltd", contacts: 0, deals: 0 })).toBe("Acme Ltd has no contacts or deals.");
});

test("contact wording", () => {
  expect(impactMessage("contacts", { name: "Ada", deals: 2, activities: 5 })).toBe(
    "Ada is the main contact on 2 deals and has 5 activities. They will be kept, with no contact.",
  );
  expect(impactMessage("contacts", { name: "Ada", deals: 0, activities: 1 })).toBe("Ada has 1 activity. It will be kept, with no contact.");
  expect(impactMessage("contacts", { name: "Ada", deals: 0, activities: 0 })).toBe("Ada has no deals or activities.");
});

test("deal wording", () => {
  expect(impactMessage("deals", { name: "Big one", activities: 3 })).toBe("Big one has 3 activities. They will be kept, with no deal.");
  expect(impactMessage("deals", { name: "Big one", activities: 1 })).toBe("Big one has 1 activity. It will be kept, with no deal.");
  expect(impactMessage("deals", { name: "Big one", activities: 0 })).toBe("Big one has no activities.");
});
