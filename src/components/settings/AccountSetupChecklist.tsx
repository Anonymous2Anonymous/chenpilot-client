import { CheckCircle2, Circle } from "lucide-react";
import { Card } from "@/components/ui/Card";

interface AccountSetupChecklistProps {
  emailVerified: boolean;
  accountFunded: boolean;
  accountDeployed: boolean;
}

export function AccountSetupChecklist({
  emailVerified,
  accountFunded,
  accountDeployed,
}: AccountSetupChecklistProps) {
  const steps = [
    { label: "Verify your email", complete: emailVerified },
    { label: "Fund your account", complete: accountFunded },
    { label: "Deploy your account", complete: accountDeployed },
  ];
  const completed = steps.filter((step) => step.complete).length;

  return (
    <Card>
      <section aria-labelledby="account-setup-title" className="p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 id="account-setup-title" className="text-lg font-medium text-white">
            Account setup
          </h3>
          <span className="text-xs text-gray-400">
            {completed} of {steps.length} complete
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Account setup progress"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={completed}
          className="mb-4 h-1.5 overflow-hidden rounded-full bg-gray-800"
        >
          <div
            className="h-full rounded-full bg-emerald-500 transition-[width]"
            style={{ width: `${(completed / steps.length) * 100}%` }}
          />
        </div>
        <ol className="space-y-3">
          {steps.map((step) => (
            <li key={step.label} className="flex items-center gap-3">
              {step.complete ? (
                <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <Circle aria-hidden="true" className="h-4 w-4 shrink-0 text-gray-500" />
              )}
              <span className={step.complete ? "text-sm text-gray-400" : "text-sm text-white"}>
                {step.label}
              </span>
              <span className="ml-auto text-xs text-gray-500">
                {step.complete ? "Complete" : "Incomplete"}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </Card>
  );
}
