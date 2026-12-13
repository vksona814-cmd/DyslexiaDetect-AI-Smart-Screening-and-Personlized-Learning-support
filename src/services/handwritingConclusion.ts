import { HandwritingAnalysisRecord } from '../types/app';

export interface HandwritingConclusion {
  overall: string;
  strengths: string[];
  improvements: string[];
  recommendations: string[];
  sampleCount: number;
  completedCount: number;
  latestDate: string | null;
  status: 'No Analysis' | 'Pending or Processing' | 'Analysis Available';
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function firstNumericFeature(
  record: HandwritingAnalysisRecord,
  names: string[]
): number | null {
  const sources: Array<Record<string, unknown>> = [
    record.extractedFeatures ?? {},
    record.opencvFeatures?.measurements as Record<string, unknown> ?? {},
  ];
  for (const source of sources) {
    for (const name of names) {
      const value = source[name];
      if (typeof value === 'number' && Number.isFinite(value)) return value;
    }
  }
  for (const name of names) {
    const direct = (record.opencvFeatures as unknown as Record<string, unknown>)[name];
    if (typeof direct === 'number' && Number.isFinite(direct)) return direct;
  }
  return null;
}

export function deriveHandwritingConclusion(
  records: HandwritingAnalysisRecord[]
): HandwritingConclusion {
  const completed = records.filter(
    (record) => record.analysisStatus === 'completed' || record.processingStatus === 'completed'
  );
  const completedCount = completed.length;

  if (records.length === 0) {
    return {
      overall: 'No handwriting analysis is currently available for this student.',
      strengths: ['No completed handwriting evidence is available yet.'],
      improvements: ['Upload or complete a handwriting sample so an educational conclusion can be prepared.'],
      recommendations: ['Complete one or more clear handwriting tracing or upload activities.'],
      sampleCount: 0,
      completedCount: 0,
      latestDate: null,
      status: 'No Analysis',
    };
  }

  if (completedCount === 0) {
    return {
      overall: 'Handwriting samples have been saved, but a completed educational analysis is not yet available.',
      strengths: ['The student has saved handwriting samples for future analysis.'],
      improvements: ['A reliable handwriting conclusion requires completed analysis results.'],
      recommendations: ['Finish the existing handwriting analysis and try one short, clear tracing activity.'],
      sampleCount: records.length,
      completedCount: 0,
      latestDate: null,
      status: 'Pending or Processing',
    };
  }

  const latest = [...records].sort((a, b) =>
    (b.analysisDate || b.createdAtIso).localeCompare(a.analysisDate || a.createdAtIso)
  )[0];

  const smoothnessValues = completed
    .map((record) => record.smoothnessPct)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  const smoothness = average(smoothnessValues);

  const reversalCount = completed.filter((record) => record.reversalDetected === true).length;
  const reversalSamples = completed.filter((record) => record.reversalDetected !== null).length;

  const letterShapeValues = completed
    .map((record) => firstNumericFeature(record, ['letterShapeScorePct', 'letter_shape_score_pct', 'letter_shape']))
    .filter((value): value is number => value !== null);
  const spacingValues = completed
    .map((record) => firstNumericFeature(record, ['spacingScorePct', 'spacing_score_pct', 'spacing_score']))
    .filter((value): value is number => value !== null);
  const alignmentValues = completed
    .map((record) => firstNumericFeature(record, ['alignmentScorePct', 'alignment_score_pct', 'alignment_score', 'baselineDriftPct']))
    .filter((value): value is number => value !== null);
  const sizeValues = completed
    .map((record) => firstNumericFeature(record, ['sizeConsistencyPct', 'size_consistency_pct', 'size_consistency']))
    .filter((value): value is number => value !== null);

  const letterShape = average(letterShapeValues);
  const spacing = average(spacingValues);
  const alignment = average(alignmentValues);
  const sizeConsistency = average(sizeValues);

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (smoothness !== null) {
    if (smoothness >= 80) strengths.push(`Writing stroke consistency is a notable strength at approximately ${smoothness}% smoothness.`);
    else improvements.push(`Writing stroke consistency appears variable across the analyzed samples (approximately ${smoothness}% smoothness).`);
  }
  if (letterShape !== null) {
    if (letterShape >= 80) strengths.push(`Letter formation appears consistent in the available measurements (approximately ${letterShape}%).`);
    else improvements.push(`Letter formation and recognition may benefit from slower, guided tracing practice (approximately ${letterShape}%).`);
  }
  if (spacing !== null) {
    if (spacing >= 80) strengths.push(`Letter and word spacing appear consistent across the available samples (approximately ${spacing}%).`);
    else improvements.push(`Structured spacing practice may help improve the separation of letters and words (approximately ${spacing}%).`);
  }
  if (alignment !== null) {
    if (alignment >= 80) strengths.push(`Writing alignment appears relatively stable in the saved measurements.`);
    else improvements.push(`Writing alignment and baseline control may need additional guided practice.`);
  }
  if (sizeConsistency !== null) {
    if (sizeConsistency >= 80) strengths.push(`Letter size appears reasonably consistent across the analyzed samples.`);
    else improvements.push(`Practice may help make letter size and height more consistent.`);
  }
  if (reversalSamples > 0) {
    if (reversalCount === 0) strengths.push('No consistent reversal indicator was noted in the completed samples.');
    else improvements.push(`A reversal indicator was noted in ${reversalCount} of ${reversalSamples} analyzed sample(s).`);
  }

  if (strengths.length === 0) strengths.push('Some handwriting work is available, but the measurements do not provide a clear established strength.');
  if (improvements.length === 0) {
    improvements.push('Continue regular handwriting practice and monitor consistency across new samples.');
  }

  const observations: string[] = [];
  observations.push(`${completedCount} of ${records.length} saved sample(s) has completed analysis.`);
  if (smoothness !== null) observations.push(`average stroke smoothness is approximately ${smoothness}%`);
  if (spacing !== null) observations.push(`spacing measurements indicate an approximate score of ${spacing}%`);
  if (letterShape !== null) observations.push(`letter formation measurements indicate an approximate score of ${letterShape}%`);
  if (alignment !== null) observations.push('writing alignment was available in the saved measurements');
  const overall = `${observations.join('; ')}. ${reversalCount > 0
    ? `A reversal indicator was noted in ${reversalCount} sample(s).`
    : 'No completed sample indicated a consistent reversal finding.'} These are educational observations, not a medical diagnosis.`;

  const recommendations: string[] = [];
  if (letterShape !== null && letterShape < 80) recommendations.push('Use slow letter-formation tracing with verbal cues for starting point and direction.');
  if (spacing !== null && spacing < 80) recommendations.push('Practice one-finger letter spacing and a small gap between words.');
  if (alignment !== null && alignment < 80) recommendations.push('Use lined paper or raised baseline guides for alignment practice.');
  if (smoothness !== null && smoothness < 80) recommendations.push('Complete short repeated-stroke activities to build control and consistency.');
  if (reversalCount > 0) recommendations.push('Practice letter orientation matching and point out the correct starting direction.');
  if (recommendations.length === 0) {
    recommendations.push('Continue varied handwriting practice: short copying, tracing, and neatly spaced word-writing activities.');
  }

  return {
    overall,
    strengths,
    improvements,
    recommendations,
    sampleCount: records.length,
    completedCount,
    latestDate: latest.analysisDate || latest.createdAtIso || null,
    status: 'Analysis Available',
  };
}
