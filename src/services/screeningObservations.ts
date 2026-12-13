import { ALL_20_ACTIVITIES } from '../data/assessmentBank';
import {
  AssessmentDomain,
  AssessmentSessionRecord,
  LearningActivityType,
} from '../types/app';
import { getAgeGroupFromAge } from './mlScreeningService';

const DOMAIN_LABELS: Partial<Record<AssessmentDomain, string>> = {
  phonological: 'Phonological awareness',
  surface_word: 'Surface word recognition',
  rapid_naming: 'Rapid naming',
  visual_processing: 'Visual processing indicators',
  reading_comprehension: 'Reading comprehension',
  combined_phonological_ran: 'Combined sound awareness and rapid naming',
  reading: 'Reading',
  recognition: 'Word recognition',
  spelling: 'Spelling',
  handwriting: 'Handwriting',
};

const DOMAIN_EXPLANATIONS: Partial<Record<AssessmentDomain, string>> = {
  phonological: 'Some sound and rhyme questions were missed; sound-matching practice may help.',
  surface_word: 'Some familiar-word or spelling-pattern questions were missed; word-recognition practice may help.',
  rapid_naming: 'Some quick naming questions were missed; short, untimed naming practice may help.',
  visual_processing: 'Some letter or visual-pattern questions were missed; matching and sequencing practice may help.',
  reading_comprehension: 'Some meaning or story questions were missed; short reading and story-ordering practice may help.',
  combined_phonological_ran: 'Some combined sound and quick-naming questions were missed; practise these skills separately and together.',
  reading: 'Some reading questions were missed; supported reading practice may help.',
  recognition: 'Some word-recognition questions were missed; whole-word practice may help.',
  spelling: 'Some spelling questions were missed; letter-pattern practice may help.',
  handwriting: 'Some handwriting activity questions were missed; guided tracing practice may help.',
};

export interface SkillObservation {
  domain: AssessmentDomain;
  label: string;
  scorePct: number;
  correctAnswers: number;
  questionsAnswered: number;
  observedSkills: string[];
  explanation: string;
  difficulty: 'Needs practice' | 'Building' | 'Strong';
  needsMostSupport: boolean;
  activities: { type: LearningActivityType; title: string; emoji: string }[];
  completedAtIso: string;
}

const QUEST_ACTIVITY_TYPES: Record<AssessmentDomain, LearningActivityType> = {
  phonological: 'letter-sound',
  surface_word: 'word-recognition',
  rapid_naming: 'rapid-naming',
  visual_processing: 'find-different-letter',
  reading_comprehension: 'reading-comprehension',
  combined_phonological_ran: 'phonics',
  reading: 'reading-comprehension',
  recognition: 'word-recognition',
  spelling: 'word-building',
  handwriting: 'handwriting-tracing',
};

export function getQuestActivityType(domain: AssessmentDomain): LearningActivityType {
  return QUEST_ACTIVITY_TYPES[domain];
}

export function deriveScreeningObservations(
  assessments: AssessmentSessionRecord[],
  age: number
): SkillObservation[] {
  const latestByDomain = new Map<AssessmentDomain, AssessmentSessionRecord>();

  for (const session of assessments) {
    if (!DOMAIN_LABELS[session.domain]) continue;
    const previous = latestByDomain.get(session.domain);
    if (!previous || session.completedAtIso > previous.completedAtIso) {
      latestByDomain.set(session.domain, session);
    }
  }

  const ageGroup = getAgeGroupFromAge(age);
  const observations: SkillObservation[] = [];

  for (const [domain, session] of latestByDomain) {
    const responses = session.questionResponses ?? [];
    const hasSavedResponses = responses.length > 0;
    const questionsAnswered = hasSavedResponses
      ? responses.length
      : Math.max(0, session.questionsAttempted);
    if (questionsAnswered === 0) continue;

    const correctAnswers = hasSavedResponses
      ? responses.filter((response) => response.isCorrect).length
      : Math.min(questionsAnswered, Math.max(0, session.correctAnswers));
    const scorePct = Math.round((correctAnswers / questionsAnswered) * 100);
    const weakTags = hasSavedResponses
      ? Array.from(
          new Set(
            responses
              .filter((response) => !response.isCorrect)
              .map((response) => response.skillTag.trim())
              .filter(Boolean)
          )
        )
      : [];
    const matchedActivities = ageGroup
      ? ALL_20_ACTIVITIES.filter((activity) => activity.targetDomains.includes(domain))
          .slice(0, 3)
          .map(({ type, title, emoji }) => ({ type, title, emoji }))
      : [];
    const explanation =
      scorePct < 80
        ? `${DOMAIN_EXPLANATIONS[domain] ?? 'Some questions were missed; focused practice may help.'}${
            weakTags.length > 0 ? ` Missed question skills: ${weakTags.join(', ')}.` : ''
          }`
        : weakTags.length > 0
          ? `Most answers were correct. Keep building this skill; review ${weakTags.join(', ')}.`
          : `Most answers were correct in this saved session (${correctAnswers} of ${questionsAnswered}).`;

    observations.push({
      domain,
      label: DOMAIN_LABELS[domain] ?? domain.replace(/_/g, ' '),
      scorePct,
      correctAnswers,
      questionsAnswered,
      observedSkills: Array.from(
        new Set(
          [
            ...(session.skillsAssessed ?? []),
            ...responses.map((response) => response.skillTag),
          ].filter(Boolean)
        )
      ),
      explanation,
      difficulty: scorePct < 60 ? 'Needs practice' : scorePct < 80 ? 'Building' : 'Strong',
      needsMostSupport: false,
      activities: matchedActivities,
      completedAtIso: session.completedAtIso,
    });
  }

  observations.sort((a, b) => a.scorePct - b.scorePct);
  if (observations.length > 0) {
    const weakestScore = observations[0].scorePct;
    for (const observation of observations) {
      observation.needsMostSupport = observation.scorePct === weakestScore;
    }
  }
  return observations;
}
