import { AssessmentSessionRecord, LearningActivityType } from '../types/app';
import { deriveScreeningObservations } from '../services/screeningObservations';

interface ScreeningObservationsProps {
  assessments: AssessmentSessionRecord[];
  age: number;
  onStartActivity?: (type: LearningActivityType) => void;
}

export function ScreeningObservations({
  assessments,
  age,
  onStartActivity,
}: ScreeningObservationsProps) {
  const observations = deriveScreeningObservations(assessments, age);

  if (observations.length === 0) {
    return (
      <p className="rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] p-5 text-sm font-semibold text-[#64748B]">
        No saved answers are available for skill observations yet. Complete a screening to see results here.
      </p>
    );
  }

  return (
    <ol className="space-y-3">
      {observations.map((observation) => (
        <li
          key={observation.domain}
          className={`rounded-2xl border-2 p-4 space-y-3 ${
            observation.needsMostSupport
              ? 'bg-[#FFF7ED] border-[#FDBA74]'
              : 'bg-white border-[#E2E8F0]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm text-[#1E293B]">
                {observation.label}
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                {observation.correctAnswers}/{observation.questionsAnswered} correct
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {observation.needsMostSupport && (
                <span className="rounded-lg bg-[#C2410C] px-2.5 py-1 text-[11px] font-bold text-white">
                  Needs Most Support
                </span>
              )}
              <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-bold text-[#334155]">
                {observation.difficulty}
              </span>
              <span className="font-display font-bold text-base text-[#1E293B]">
                {observation.scorePct}%
              </span>
            </div>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#E2E8F0]">
            <div className="h-full rounded-full bg-[#6366F1]" style={{ width: `${observation.scorePct}%` }} />
          </div>
          <p className="text-xs leading-relaxed text-[#475569]">{observation.explanation}</p>
          {observation.activities.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {observation.activities.map((activity) =>
                onStartActivity ? (
                  <button
                    type="button"
                    key={activity.type}
                    onClick={() => onStartActivity(activity.type)}
                    className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-2 text-xs font-bold text-[#3730A3] cursor-pointer"
                  >
                    {activity.emoji} {activity.title}
                  </button>
                ) : (
                  <span key={activity.type} className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-2 text-xs font-bold text-[#3730A3]">
                    {activity.emoji} {activity.title}
                  </span>
                )
              )}
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">
              Add a valid age (5–12) to see age-adapted activity suggestions.
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
