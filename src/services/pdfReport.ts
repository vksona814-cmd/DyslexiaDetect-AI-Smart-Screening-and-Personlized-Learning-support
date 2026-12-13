import {
  ActivityProgressRecord,
  AssessmentSessionRecord,
  ChildProfile,
  HandwritingAnalysisRecord,
  QuestAssignment,
} from '../types/app';
import { deriveScreeningObservations } from './screeningObservations';

const W = 595.28;
const H = 841.89;
const M = 28;
const CM: [number, number, number] = [0.12, 0.18, 0.27];
const MUTED: [number, number, number] = [0.42, 0.48, 0.56];
const INDIGO: [number, number, number] = [0.30, 0.31, 0.67];
const LINE: [number, number, number] = [0.86, 0.89, 0.93];
const WHITE: [number, number, number] = [1, 1, 1];
const PALE_INDIGO: [number, number, number] = [0.94, 0.95, 1];
const PALE_TEAL: [number, number, number] = [0.92, 0.98, 0.96];
const PALE_AMBER: [number, number, number] = [1, 0.97, 0.87];
const PALE_ROSE: [number, number, number] = [1, 0.93, 0.94];

type Color = [number, number, number];

function safe(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/([\\()])/g, '\\$1')
    .replace(/\r?\n/g, ' ');
}

function wrap(value: string, limit: number): string[] {
  const words = value.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (word.length > limit) {
      if (line) {
        lines.push(line);
        line = '';
      }
      for (let i = 0; i < word.length; i += limit) lines.push(word.slice(i, i + limit));
    } else {
      const next = line ? `${line} ${word}` : word;
      if (next.length > limit && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
    }
  }
  }
  if (line) lines.push(line);
  return lines;
}

function rect(cmds: string[], x: number, y: number, w: number, h: number, fill: Color, stroke?: Color) {
  cmds.push(`${fill[0]} ${fill[1]} ${fill[2]} rg ${x} ${y} ${w} ${h} re f`);
  if (stroke) {
    cmds.push(`${stroke[0]} ${stroke[1]} ${stroke[2]} RG 0.7 w ${x} ${y} ${w} ${h} re S`);
  }
}

function text(
  cmds: string[],
  value: unknown,
  x: number,
  y: number,
  size: number,
  color: Color = CM,
  bold = false
) {
  cmds.push('BT');
  cmds.push(`${color[0]} ${color[1]} ${color[2]} rg`);
  cmds.push(`/F${bold ? 2 : 1} ${size} Tf ${x} ${y} Td (${safe(value)}) Tj`);
  cmds.push('ET');
}

function wrapped(
  cmds: string[],
  value: string,
  x: number,
  y: number,
  chars: number,
  size: number,
  leading: number,
  color: Color = CM,
  bold = false,
  maxLines = 99
): number {
  let cursor = y;
  const lines = wrap(value, chars).slice(0, maxLines);
  for (const line of lines) {
    text(cmds, line, x, cursor, size, color, bold);
    cursor -= leading;
  }
  return cursor;
}

function rule(cmds: string[], x1: number, y: number, x2: number, color: Color = LINE) {
  cmds.push(`${color[0]} ${color[1]} ${color[2]} RG 0.6 w ${x1} ${y} m ${x2} ${y} l S`);
}

function sectionHeading(cmds: string[], title: string, x: number, y: number, width?: number) {
  text(cmds, title, x, y, 10.5, INDIGO, true);
  rule(cmds, x, y - 7, x + (width ?? (W - M - x)), LINE);
}

function bar(cmds: string[], x: number, y: number, width: number, score: number | null, color: Color) {
  rect(cmds, x, y, width, 7, [0.94, 0.95, 0.97]);
  if (score !== null) {
    const fillWidth = Math.max(0, Math.min(width, width * score / 100));
    if (fillWidth > 0) rect(cmds, x, y, fillWidth, 7, color);
  }
}

const DOMAINS: { key: string; label: string; color: Color }[] = [
  { key: 'reading', label: 'Reading', color: [0.20, 0.62, 0.46] },
  { key: 'phonological', label: 'Phonological Awareness', color: [0.93, 0.53, 0.10] },
  { key: 'surface_word', label: 'Surface Word', color: [0.18, 0.52, 0.72] },
  { key: 'rapid_naming', label: 'Rapid Naming', color: [0.47, 0.32, 0.70] },
  { key: 'visual_processing', label: 'Visual Processing', color: [0.87, 0.28, 0.41] },
  { key: 'reading_comprehension', label: 'Reading Comprehension', color: [0.08, 0.57, 0.53] },
  { key: 'combined_phonological_ran', label: 'Combined Phonological RAN', color: [0.36, 0.45, 0.70] },
];

function aggregatedActivities(activities: ActivityProgressRecord[]) {
  const map = new Map<string, { title: string; attempted: number; correct: number; attempts: number }>();
  for (const activity of activities) {
    const key = activity.activityType || activity.activityTitle;
    const prior = map.get(key);
    const attempted = Math.max(0, activity.questionsAttempted);
    const correct = Math.min(attempted, Math.max(0, activity.correctAnswers));
    const attempts = Math.max(0, activity.attempts ?? activity.questionsAttempted);
    if (prior) {
      prior.attempted += attempted;
      prior.correct += correct;
      prior.attempts += attempts;
    } else {
      map.set(key, { title: activity.activityTitle, attempted, correct, attempts });
    }
  }
  return Array.from(map.values()).map((item) => ({
    ...item,
    score: item.attempted > 0 ? Math.round(item.correct * 100 / item.attempted) : null,
  }));
}

export function createScreeningReportPdf(input: {
  child: ChildProfile;
  assessments: AssessmentSessionRecord[];
  handwriting: HandwritingAnalysisRecord[];
  activities: ActivityProgressRecord[];
  assignments?: QuestAssignment[];
}): ArrayBuffer {
  const { child, assessments, handwriting, activities, assignments = [] } = input;
  const observations = deriveScreeningObservations(assessments, child.age);
  const observationMap = new Map(observations.map((item) => [String(item.domain), item]));
  const reportDate = new Date();
  const dateText = reportDate.toLocaleDateString();

  const sessionScores = assessments.map((session) => {
    const responses = session.questionResponses ?? [];
    if (responses.length) {
      return Math.round(responses.filter((item) => item.isCorrect).length * 100 / responses.length);
    }
    return session.questionsAttempted > 0
      ? Math.round(session.correctAnswers * 100 / session.questionsAttempted)
      : null;
  }).filter((score): score is number => score !== null);
  const average = sessionScores.length
    ? Math.round(sessionScores.reduce((sum, score) => sum + score, 0) / sessionScores.length)
    : null;

  const completedHandwriting = handwriting.filter((item) => item.analysisStatus === 'completed');
  const latestHandwriting = completedHandwriting.at(-1) ?? handwriting.at(-1);
  const strongest = [...observations].sort((a, b) => b.scorePct - a.scorePct)[0] ?? null;
  const weakest = [...observations].sort((a, b) => a.scorePct - b.scorePct)[0] ?? null;
  let status = 'Pending Screening';
  if (child.screening?.overallSupportLevel) status = child.screening.overallSupportLevel;
  else if (average !== null) {
    status = average >= 80
      ? 'Progressing Well'
      : average >= 60
        ? 'Additional Practice Recommended'
        : 'Targeted Support Recommended';
  }

  const activityRows = aggregatedActivities(activities);
  const cmds: string[] = [];
  const right = W - M;

  // Header
  rect(cmds, M, H - 82, W - M * 2, 54, PALE_INDIGO, LINE);
  rect(cmds, M + 12, H - 70, 34, 34, [0.82, 0.20, 0.26], [0.82, 0.20, 0.26]);
  text(cmds, 'DA', M + 20, H - 57, 11.5, WHITE, true);
  text(cmds, 'Dyslexia Detect AI', M + 54, H - 46, 17.5, INDIGO, true);
  text(cmds, 'Smart Screening & Learning Support - Preliminary Educational Report', M + 54, H - 61, 8.2, MUTED);
  text(cmds, `Report Date: ${dateText}`, right - 112, H - 46, 7.8, CM, true);
  text(cmds, 'Preliminary Educational Screening', right - 112, H - 57, 6.3, MUTED);
  rect(cmds, M, H - 112, W - M * 2, 22, WHITE, LINE);
  text(cmds, `Child: ${child.name}`, M + 8, H - 104, 7.8, CM, true);
  text(cmds, `Student ID: ${child.studentCode || 'Not recorded'}`, M + 195, H - 104, 7.8, CM);
  text(cmds, `Age: ${child.age}`, M + 300, H - 104, 7.8, CM);
  text(cmds, 'Class: Not recorded', M + 342, H - 104, 7.8, CM);
  text(cmds, `School: ${child.schoolName || 'Not recorded'}`, M + 420, H - 104, 7.8, CM);

  // Section 1
  let y = H - 132;
  sectionHeading(cmds, 'Overall Screening Summary', M, y);
  y -= 14;
  rect(cmds, M, y - 43, W - M * 2, 43, WHITE, LINE);
  const metrics = [
    { label: 'Average Accuracy', value: average === null ? 'Insufficient Data' : `${average}%`, color: INDIGO },
    { label: 'Screenings Completed', value: String(assessments.length), color: [0.08, 0.52, 0.43] as Color },
    { label: 'Handwriting Samples', value: String(handwriting.length), color: [0.82, 0.47, 0.06] as Color },
    { label: 'Learning Activities', value: String(activities.length), color: [0.77, 0.25, 0.40] as Color },
  ];
  const metricWidth = (W - M * 2 - 12) / 4;
  metrics.forEach((metric, index) => {
    const x = M + 6 + index * (metricWidth + 3);
    text(cmds, metric.value, x, y - 17, 10.5, metric.color, true);
    text(cmds, metric.label, x, y - 30, 6.7, MUTED);
  });
  const statusColor: Color = status === 'Progressing Well'
    ? [0.08, 0.52, 0.43]
    : status === 'Targeted Support Recommended'
      ? [0.77, 0.25, 0.40]
      : [0.82, 0.47, 0.06];
  const statusWidth = Math.min(150, 72 + status.length * 3.1);
  rect(
    cmds,
    right - statusWidth - 7,
    y - 40,
    statusWidth,
    14,
    statusColor,
    statusColor
  );
  text(cmds, status, right - statusWidth - 1, y - 35.5, 6.2, WHITE, true);
  y -= 54;
  rect(cmds, M, y - 16, W - M * 2, 16, PALE_AMBER, [0.95, 0.76, 0.36]);
  text(
    cmds,
    'These indicators reflect saved educational screening activities only and are not a medical diagnosis.',
    M + 7,
    y - 10,
    6.8,
    [0.56, 0.36, 0.07],
    true
  );

  // Middle row
  const middleTop = y - 27;
  const chartX = M;
  const chartW = 291;
  const obsX = M + 302;
  const obsW = W - M - obsX;

  sectionHeading(
    cmds,
    `Assessment Domain Scores (${assessments.length} sessions)`,
    chartX,
    middleTop,
    chartW
  );
  let domainY = middleTop - 20;
  for (const [index, domain] of DOMAINS.entries()) {
    let score: number | null = null;
    let detail = 'Not Assessed';
    if (domain.key === 'reading' && typeof child.screening?.domains.reading === 'number') {
      score = child.screening.domains.reading;
      detail = 'Saved score';
    }
    const observation = observationMap.get(domain.key);
    if (observation) {
      score = observation.scorePct;
      detail = `${observation.correctAnswers}/${observation.questionsAnswered} correct`;
    }
    text(cmds, `${index + 1}.`, chartX, domainY, 7.0, MUTED, true);
    text(cmds, domain.label, chartX + 12, domainY, 7.1, CM, true);
    bar(cmds, chartX + 12, domainY - 13, 205, score, domain.color);
    text(cmds, score === null ? 'N/A' : `${score}%`, chartX + 224, domainY - 14, 7.4, domain.color, true);
    text(cmds, detail, chartX + 258, domainY - 14, 5.7, MUTED);
    domainY -= 24;
  }

  sectionHeading(cmds, 'Screening Observations', obsX, middleTop, obsW);
  const cardGap = 8;
  const cardW = (obsW - cardGap) / 2;
  const cardY = middleTop - 122;
  rect(cmds, obsX, cardY, cardW, 103, PALE_TEAL, [0.70, 0.86, 0.79]);
  rect(cmds, obsX + cardW + cardGap, cardY, cardW, 103, PALE_ROSE, [0.94, 0.76, 0.80]);

  text(cmds, 'Strongest Skill', obsX + 7, middleTop - 37, 8.2, [0.08, 0.52, 0.43], true);
  if (strongest) {
    wrapped(cmds, `${strongest.label} - ${strongest.scorePct}%`, obsX + 7, middleTop - 52, 16, 7.2, 8.5, CM, true, 2);
    wrapped(cmds, strongest.explanation, obsX + 7, middleTop - 72, 16, 6.3, 7.2, MUTED, false, 4);
  } else {
    wrapped(cmds, 'Insufficient assessment data.', obsX + 7, middleTop - 52, 16, 6.8, 8, MUTED, false, 2);
  }

  const weakX = obsX + cardW + cardGap;
  text(cmds, 'Needs Most Support', weakX + 7, middleTop - 37, 8.2, [0.77, 0.25, 0.40], true);
  if (weakest) {
    wrapped(cmds, `${weakest.label} - ${weakest.scorePct}%`, weakX + 7, middleTop - 52, 16, 7.2, 8.5, CM, true, 2);
    const supportText = weakest.activities.length
      ? `Suggested: ${weakest.activities.map((item) => item.title).join(', ')}`
      : weakest.explanation;
    wrapped(cmds, supportText, weakX + 7, middleTop - 72, 16, 6.3, 7.2, MUTED, false, 4);
  } else {
    wrapped(cmds, 'No saved screening domain is available.', weakX + 7, middleTop - 52, 16, 6.8, 8, MUTED, false, 2);
  }

  // Bottom cards
  const bottomTop = cardY - 70;
  const hwW = 250;
  const activityX = M + hwW + 12;
  const activityW = right - activityX;

  sectionHeading(cmds, 'Handwriting Analysis Summary', M, bottomTop, hwW);
  const hwY = bottomTop - 14;
  rect(cmds, M, hwY - 96, hwW, 96, PALE_TEAL, [0.70, 0.86, 0.79]);
  text(cmds, `Analyzed samples: ${completedHandwriting.length}`, M + 8, hwY - 14, 7.2, [0.08, 0.52, 0.43], true);
  text(cmds, `Saved samples: ${handwriting.length}`, M + 132, hwY - 14, 7.2, CM);
  const letters = Array.from(new Set(handwriting.map((item) => item.targetLetter).filter(Boolean))).slice(0, 6).join(', ');
  text(cmds, `Letter/word: ${letters || 'No saved sample'}`, M + 8, hwY - 29, 6.8, CM);
  if (handwriting.length > 0) {
    let handwritingY = hwY - 43;
    for (const record of handwriting.slice(-2).reverse()) {
      const smooth = typeof record.smoothnessPct === 'number'
        ? `${record.smoothnessPct}% smoothness`
        : 'smoothness unavailable';
      text(cmds, `Target: "${record.targetLetter}"`, M + 8, handwritingY, 6.4, CM, true);
      text(cmds, `Status: ${record.analysisStatus}`, M + 132, handwritingY, 6.4, CM);
      text(cmds, smooth, M + 8, handwritingY - 10, 6.2, MUTED);
      const pattern = record.reversalDetected === true
        ? 'Possible reversal noted'
        : record.reversalDetected === false
          ? 'No reversal noted'
          : 'Reversal not available';
      text(cmds, pattern, M + 132, handwritingY - 10, 6.2, MUTED);
      handwritingY -= 22;
    }
  } else {
    wrapped(cmds, 'Insufficient evidence: no handwriting analysis record is available.', M + 8, hwY - 43, 39, 6.8, 8, MUTED, false, 3);
  }

  sectionHeading(cmds, 'Learning Activity Performance', activityX, bottomTop, activityW);
  const activityTop = bottomTop - 14;
  rect(cmds, activityX, activityTop - 96, activityW, 96, WHITE, LINE);
  text(cmds, `Completed activity records: ${activities.length}`, activityX + 8, activityTop - 14, 7.2, CM, true);
  if (!activityRows.length) {
    text(cmds, 'No completed learning activity records.', activityX + 8, activityTop - 34, 6.8, MUTED);
  } else {
    let rowY = activityTop - 29;
    for (const activity of activityRows.slice(0, 5)) {
      text(cmds, activity.title, activityX + 8, rowY, 6.5, CM, true);
      bar(cmds, activityX + 112, rowY - 3, 75, activity.score, INDIGO);
      text(cmds, activity.score === null ? 'N/A' : `${activity.score}%`, activityX + 194, rowY - 4, 6.5, INDIGO, true);
      text(cmds, `(${activity.correct}/${activity.attempted})`, activityX + 224, rowY - 4, 5.8, MUTED);
      rowY -= 12.5;
    }
    if (activityRows.length > 5) {
      text(cmds, `+${activityRows.length - 5} additional activity types`, activityX + 8, rowY - 2, 6, MUTED);
    }
  }

  // Recommendations
  const recTop = hwY - 112;
  sectionHeading(cmds, 'Personalized Learning Recommendations', M, recTop);
  rect(cmds, M, recTop - 57, W - M * 2, 57, PALE_ROSE, [0.94, 0.76, 0.80]);

  const recommendations: string[] = [];
  if (weakest) {
    recommendations.push(`Focus on ${weakest.label} with short, guided practice and immediate feedback.`);
  }
  if (strongest) {
    recommendations.push(`Extend ${strongest.label} through a short challenge while maintaining accuracy.`);
  }
  if (latestHandwriting?.analysisStatus === 'completed') {
    if (latestHandwriting.reversalDetected) {
      recommendations.push('Practice letter orientation and slow tracing for the observed reversal pattern.');
    } else if (typeof latestHandwriting.smoothnessPct === 'number') {
      recommendations.push(`Continue guided handwriting formation practice; smoothness is ${latestHandwriting.smoothnessPct}%.`);
    }
  }
  for (const assignment of assignments.filter((item) => item.completed || item.status === 'completed').slice(0, 1)) {
    recommendations.push(`Continue assignment practice in ${assignment.domain.replace(/_/g, ' ')}.`);
  }
  if (!recommendations.length) {
    recommendations.push('Complete more saved screenings and learning activities before creating skill-specific recommendations.');
  }

  let recY = recTop - 25;
  recommendations.slice(0, 3).forEach((recommendation, index) => {
    text(cmds, `${index + 1}.`, M + 10, recY, 7, INDIGO, true);
    wrapped(cmds, recommendation, M + 24, recY, 87, 7, 8, CM, false, 2);
    recY -= 16;
  });

  // Footer
  const footerY = 28;
  rule(cmds, M, footerY + 10, right, LINE);
  text(cmds, 'Preliminary Educational Screening Indicators Only - Not a Medical Diagnosis.', M, footerY, 6.5, MUTED);
  text(cmds, `${dateText}  |  Page 1 of 1`, right - 112, footerY, 6.5, MUTED);

  const stream = cmds.join('\n');
  const encoder = new TextEncoder();
  const objects: string[] = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  objects[3] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`;
  objects[4] = `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`;
  objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[6] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = encoder.encode(pdf).length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const bytes = encoder.encode(pdf);
  const buffer = new ArrayBuffer(bytes.length);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}
