import {
  Users,
  GraduationCap,
  Award,
  CheckCircle2,
  AlertTriangle,
  FileCheck,
  TrendingUp,
  FileText,
} from "lucide-react";

interface KpiCardsProps {
  metrics: {
    totalCandidates: number;
    activeCandidates: number;
    trainingCompletionRate: number;
    overallPassRate: number;
    averageScore: number;
    averageAttemptsToPass: number;
    atRiskCandidatesCount: number;
    pendingDocumentsCount: number;
    offerIssuedCount?: number;
  };
}

export default function KpiCards({ metrics }: KpiCardsProps) {
  const cards = [
    {
      title: "Total Candidates",
      value: metrics.totalCandidates,
      subValue: `${metrics.activeCandidates} Active Enrolled`,
      icon: Users,
      color: "text-ink",
      borderColor: "border-border",
      bgBadge: "bg-surface-subtle",
    },
    {
      title: "Training Completion",
      value: `${metrics.trainingCompletionRate}%`,
      subValue: "Curriculum Completed",
      icon: GraduationCap,
      color: "text-brand",
      borderColor: "border-brand/30",
      bgBadge: "bg-brand/10 text-brand",
    },
    {
      title: "Assessment Pass Rate",
      value: `${metrics.overallPassRate}%`,
      subValue: `Avg ${metrics.averageAttemptsToPass} attempts to pass`,
      icon: Award,
      color: "text-status-success",
      borderColor: "border-status-success-border",
      bgBadge: "bg-status-success-bg text-status-success",
    },
    {
      title: "Average Score",
      value: `${metrics.averageScore}%`,
      subValue: "Across best attempts",
      icon: TrendingUp,
      color: "text-ink",
      borderColor: "border-border",
      bgBadge: "bg-surface-subtle",
    },
    {
      title: "At-Risk Candidates",
      value: metrics.atRiskCandidatesCount,
      subValue: "Attempts exhausted or stalled",
      icon: AlertTriangle,
      color: metrics.atRiskCandidatesCount > 0 ? "text-status-danger" : "text-ink-muted",
      borderColor: metrics.atRiskCandidatesCount > 0 ? "border-status-danger-border" : "border-border",
      bgBadge: metrics.atRiskCandidatesCount > 0 ? "bg-status-danger-bg text-status-danger" : "bg-surface-subtle",
      highlight: metrics.atRiskCandidatesCount > 0,
    },
    {
      title: "Pending Doc Reviews",
      value: metrics.pendingDocumentsCount,
      subValue: "Awaiting manager verification",
      icon: FileCheck,
      color: metrics.pendingDocumentsCount > 0 ? "text-accent" : "text-ink-muted",
      borderColor: metrics.pendingDocumentsCount > 0 ? "border-accent/40" : "border-border",
      bgBadge: metrics.pendingDocumentsCount > 0 ? "bg-accent/10 text-accent" : "bg-surface-subtle",
      highlight: metrics.pendingDocumentsCount > 0,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.title}
            className={`card-paper p-3.5 sm:p-4 flex flex-col justify-between transition-all hover:shadow-xs ${c.borderColor} ${
              c.highlight ? "ring-1 ring-offset-0 ring-current/20" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted line-clamp-1">
                {c.title}
              </span>
              <div className={`p-1.5 rounded-md ${c.bgBadge}`}>
                <Icon className={`w-3.5 h-3.5 ${c.color}`} />
              </div>
            </div>

            <div className="mt-3">
              <div className={`text-2xl sm:text-3xl font-mono font-bold tracking-tight ${c.color}`}>
                {c.value}
              </div>
              <p className="mt-1 text-[11px] text-ink-muted truncate">
                {c.subValue}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
