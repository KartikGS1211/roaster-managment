"use client";

import { Card, CardContent } from "@/components/ui/card";
import { saveSettings } from "@/lib/admin/actions/settings";
import { settingsFormSchema } from "@/lib/admin/schemas";
import { EntityForm } from "../entity-form";
import type { Values } from "../form-field";

// Settings are a fixed set of keys the generator needs, so this is one form instead of a table:
// there is nothing to add, and deleting a key would stop roster generation.
export function SettingsScreen({ initial }: { initial: Values }) {
  return (
    <Card className="max-w-lg">
      <CardContent>
        <EntityForm
          fields={[
            {
              name: "weeklyOffsPerWeek",
              label: "Weekly offs per week",
              type: "number",
              min: 0,
              max: 7,
              hint: "Starting value for new employees. Each employee's own value is what the roster uses.",
            },
            {
              name: "maxConsecutiveWorkDays",
              label: "Max consecutive work days",
              type: "number",
              min: 1,
              max: 31,
              hint: "Longest run of working days before a day off is required.",
            },
            {
              name: "compOffOnHolidayWork",
              label: "Give a comp-off for working on a Sunday or holiday",
              type: "checkbox",
            },
          ]}
          schema={settingsFormSchema}
          initialValues={initial}
          submitLabel="Save settings"
          onSubmit={saveSettings}
        />
      </CardContent>
    </Card>
  );
}
