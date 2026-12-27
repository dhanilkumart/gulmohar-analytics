import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("dashboard components preserve active tab state across loading transitions", () => {
  const cases = [
    {
      file: "src/components/dashboard/purchases-consumption-dashboard.tsx",
      defaultTab: "purchases",
    },
    {
      file: "src/components/dashboard/operating-expenses-dashboard.tsx",
      defaultTab: "entries",
    },
    {
      file: "src/components/dashboard/menu-cost-dashboard.tsx",
      defaultTab: "overview",
    },
  ];

  for (const { file, defaultTab } of cases) {
    const content = readFileSync(file, "utf8");
    assert.equal(
      content.includes(`const [activeTab, setActiveTab] = useState("${defaultTab}");`),
      true,
      `${file} should initialize activeTab to "${defaultTab}"`,
    );
    assert.equal(
      content.includes("<Tabs value={activeTab} onValueChange={setActiveTab}"),
      true,
      `${file} should use controlled Tabs with value={activeTab} and onValueChange={setActiveTab}`,
    );
    assert.equal(
      content.includes(`<Tabs defaultValue="${defaultTab}"`),
      false,
      `${file} should not use uncontrolled defaultValue="${defaultTab}"`,
    );
  }
});
