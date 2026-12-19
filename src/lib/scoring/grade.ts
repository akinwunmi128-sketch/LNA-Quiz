export type GradeInput = {
  questionType: 'multiple_choice' | 'fill_in_blank' | 'true_false';
  correctAnswer: string;
  acceptedAliases?: string[] | null;
  answer: string;
  points: number;
  negativeMarkingEnabled?: boolean;
  negativeMarkValue?: number;
};

export function normalizeText(v: string) {
  return v.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function gradeAnswer(input: GradeInput) {
  const ans = input.answer ?? '';
  let isCorrect = false;
  if (input.questionType === 'multiple_choice') {
    isCorrect = ans.trim().toUpperCase() === input.correctAnswer.trim().toUpperCase();
  } else if (input.questionType === 'true_false') {
    const n = normalizeText(ans);
    isCorrect = n === normalizeText(input.correctAnswer) || (['yes','y','true','t'].includes(n) && ['yes','true'].includes(normalizeText(input.correctAnswer))) || (['no','n','false','f'].includes(n) && ['no','false'].includes(normalizeText(input.correctAnswer)));
  } else {
    const n = normalizeText(ans);
    const accepted = [input.correctAnswer, ...(input.acceptedAliases || [])].map(normalizeText).filter(Boolean);
    isCorrect = accepted.includes(n);
  }
  const pointsAwarded = isCorrect ? Number(input.points) : (input.negativeMarkingEnabled ? -Math.abs(Number(input.negativeMarkValue || 0)) : 0);
  return { isCorrect, pointsAwarded, normalizedAnswer: input.questionType === 'fill_in_blank' ? normalizeText(ans) : ans.trim() };
}
