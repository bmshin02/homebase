import { describe, expect, it } from "vitest";
import { bookingThreadReply, supportReply, supportThreadId, supportTopic } from "./support";

describe("supportTopic", () => {
  it.each([
    ["Can I get a refund?", "refund"],
    ["I need to CANCEL my booking", "refund"],
    ["One of my boxes is missing", "box"],
    ["My lamp arrived broken", "box"],
    ["When is my payout?", "payout"],
    ["Was my payment charged twice?", "payout"],
    ["How do I get access to the garage?", "access"],
    ["What time is drop-off?", "access"],
    ["Can we move the pickup to Friday?", "access"],
    ["Hello there", "default"],
    ["", "default"],
  ] as const)("%s → %s", (body, topic) => {
    expect(supportTopic(body)).toBe(topic);
  });

  it("picks the first matching topic (refund beats box)", () => {
    expect(supportTopic("Refund for a missing box please")).toBe("refund");
  });

  it("matches whole words only", () => {
    expect(supportTopic("I'm unboxing tomorrow")).toBe("default");
  });
});

describe("supportReply", () => {
  it("answers each role with role-specific copy", () => {
    expect(supportReply("student", "where is my payment")).toMatch(/Payments/);
    expect(supportReply("homeowner", "where is my payout")).toMatch(/40% after your midpoint check-in and 60%.*48-hour.*Earnings/);
    expect(supportReply("student", "box missing")).toMatch(/My Boxes/);
    expect(supportReply("homeowner", "box missing")).toMatch(/Inventory & Check-ins/);
    expect(supportReply("student", "hi")).toMatch(/^Thanks for reaching out!/);
  });

  it("is deterministic", () => {
    expect(supportReply("student", "refund?")).toBe(supportReply("student", "refund?"));
  });
});

describe("bookingThreadReply", () => {
  it("is a short line addressed to the sender", () => {
    expect(bookingThreadReply("homeowner", "Alex")).toMatch(/^Thanks, Alex!/);
    expect(bookingThreadReply("student", "Maria")).toBe("Thanks, Maria! Sounds good, see you then.");
  });
});

describe("supportThreadId", () => {
  it("matches the seed thread ids", () => {
    expect(supportThreadId("student")).toBe("support-student");
    expect(supportThreadId("homeowner")).toBe("support-homeowner");
  });
});
