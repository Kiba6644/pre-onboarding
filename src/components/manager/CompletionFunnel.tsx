import { CompletionFunnelStep } from "@/lib/dal/analytics";
import { ArrowDown, Check, Users, GraduationCap, Award, FileCheck2, FileCheck } from "lucide-react";

interface CompletionFunnelProps {
  funnel: CompletionFunnelStep[];
}

export default function CompletionFunnel({ funnel }: CompletionFunnelProps) {
  const stageIcons = [Users, GraduationCap, Award, FileCheck2, FileCheck];

  return (
    <div className="card-paper p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-border">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-ink">
            Onboarding Progression Funnel
          </h2>
          <p className="text-xs text-ink-muted">
            End-to-end candidate conversion from portal enrollment to offer letter issuance.
          </p>
        </div>
        <div className="text-xs text-ink-faint flex items-center gap-1.5 self-start sm:self-auto font-mono">
          <span>Overall Conversion:</span>
          <span className="font-bold text-ink">
            {funnel[0]?.count > 0
              ? `${Math.round(((funnel[funnel.length - 1]?.count || 0) / funnel[0].count) * 100)}%`
              : "0%"}
          </span>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {funnel.map((step, idx) => {
          const Icon = stageIcons[idx] || Users;
          const isFirst = idx === 0;
          const isLast = idx === funnel.length - 1;

          return (
            <div key={step.id} className="relative">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-md bg-surface-subtle border border-border flex items-center justify-center text-ink-muted">
                    <Icon className="w-3.5 h-3.5 text-brand" />
                  </div>
                  <div>
                    <span className="text-xs sm:text-sm font-semibold text-ink">
                      {idx + 1}. {step.name}
                    </span>
                    {!isFirst && (
                      <span className="ml-2 text-[11px] text-ink-muted">
                        ({step.pctOfPrevious}% from prev stage)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-right">
                  {!isFirst && step.dropOffCount > 0 && !isLast && (
                    <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap">
                      -{step.dropOffCount} dropped off ({step.dropOffPct}%)
                    </span>
                  )}
                  <span className="font-mono text-sm sm:text-base font-bold text-ink">
                    {step.count}{" "}
                    <span className="text-xs font-normal text-ink-muted">
                      ({step.pctOfTotal}%)
                    </span>
                  </span>
                </div>
              </div>

              {/* Progress Track */}
              <div className="h-2.5 w-full bg-surface-subtle rounded-full overflow-hidden border border-border-subtle flex">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: step.pctOfTotal > 0 ? `${step.pctOfTotal}%` : "0%",
                    backgroundColor:
                      idx === 0
                        ? "var(--color-primary)"
                        : idx === 1
                        ? "color-mix(in srgb, var(--color-primary) 85%, #000)"
                        : idx === 2
                        ? "#15803D"
                        : idx === 3
                        ? "#0284C7"
                        : "#7C3AED",
                  }}
                />
              </div>

              {/* Connecting Drop Arrow indicator */}
              {!isLast && (
                <div className="flex items-center justify-center my-1 text-ink-faint">
                  <ArrowDown className="w-3 h-3" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
