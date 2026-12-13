import type { InteractiveSlide, Lesson, Question } from '../types.js';

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;

/**
 * Normalizes Arabic & numeric strings for reliable semantic comparison:
 * - Converts Eastern Arabic numerals (٠-٩) to Western (0-9)
 * - Strips tashkeel/diacritics and tatweel
 * - Normalizes Alef/Hamza/Taa-Marbuta/Yaa variants
 * - Collapses whitespace & punctuation
 */
export function normalizeArabicForMatch(input: string): string {
  return String(input || '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[«»"'`،,.;:؟?!()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function convertEasternDigits(input: string): string {
  return String(input || '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Deterministic Arithmetic Solver:
 * Detects explicit single-operation or chained arithmetic expressions in a question prompt
 * (e.g., "ما هو الناتج الصحيح لعملية الجمع: 5 + 4 ؟" or "7 × 8 = ___" or "٢٠ ÷ ٤")
 * and computes the exact mathematical result!
 */
export function solveExplicitMathInText(text: string): number | null {
  const normalized = convertEasternDigits(text)
    .replace(/×|✕|✖|\*/g, '*')
    .replace(/÷|\//g, '/')
    .replace(/−|–|—/g, '-');

  // Match clean binary arithmetic expressions: A op B (with optional = ? or end)
  // Avoid matching ranges like "من 2 إلى 5" by requiring explicit math operators (+, *, /, or spaced -)
  const exprRegex = /(?<![0-9.])(\d+(?:\.\d+)?)\s*([+*/]|-\s*(?=\d))\s*(\d+(?:\.\d+)?)(?:\s*([+*/-])\s*(\d+(?:\.\d+)?))?(?![0-9.])/g;

  const matches = Array.from(normalized.matchAll(exprRegex));
  if (matches.length !== 1) {
    // Only auto-solve when there is one unambiguous arithmetic expression in the question!
    return null;
  }

  const m = matches[0];
  const a = Number(m[1]);
  const op1 = m[2].trim();
  const b = Number(m[3]);
  const op2 = m[4]?.trim();
  const c = m[5] !== undefined ? Number(m[5]) : null;

  const applyOp = (x: number, op: string, y: number): number | null => {
    if (op === '+') return x + y;
    if (op === '-') return x - y;
    if (op === '*') return x * y;
    if (op === '/') return y !== 0 ? x / y : null;
    return null;
  };

  if (op2 && c !== null) {
    // Respect operator precedence (* and / before + and -)
    if ((op2 === '*' || op2 === '/') && (op1 === '+' || op1 === '-')) {
      const right = applyOp(b, op2, c);
      if (right === null) return null;
      return applyOp(a, op1, right);
    }
    const left = applyOp(a, op1, b);
    if (left === null) return null;
    return applyOp(left, op2, c);
  }

  return applyOp(a, op1, b);
}

/**
 * Checks whether an option string represents a specific numeric value
 * (e.g. "9", "٩", "9 تفاحات" when other options have different numbers).
 */
function parseOptionPrimaryNumber(opt: string): number | null {
  const clean = convertEasternDigits(opt).trim();
  if (/^-?\d+(?:\.\d+)?$/.test(clean)) {
    return Number(clean);
  }
  const numMatches = clean.match(/-?\d+(?:\.\d+)?/g);
  if (numMatches && numMatches.length === 1) {
    return Number(numMatches[0]);
  }
  return null;
}

/**
 * Finds the best matching option index given an explicit `correctAnswerText` and/or `explanation`.
 */
export function resolveVerifiedCorrectIndex(params: {
  prompt: string;
  storyContext?: string;
  options: string[];
  claimedIndex: number;
  correctAnswerText?: string;
  explanation?: string;
}): { correctIndex: number; options: string[] } {
  const opts = [...params.options];
  const safeClaimed = Math.min(Math.max(0, Math.trunc(params.claimedIndex || 0)), opts.length - 1);

  // 1. DETERMINISTIC MATH CHECK FIRST (Highest authority for math questions!)
  const mathVal =
    solveExplicitMathInText(params.prompt) ??
    (params.storyContext ? null : null);

  if (mathVal !== null && Number.isFinite(mathVal)) {
    const roundedMath = Math.round(mathVal * 10000) / 10000;
    const numericOptionIndices = opts
      .map((o, idx) => ({ idx, val: parseOptionPrimaryNumber(o) }))
      .filter((item) => item.val !== null);

    // If options are numeric, enforce the exact mathematical answer!
    if (numericOptionIndices.length >= 2) {
      const exactMatch = numericOptionIndices.find(
        (item) => Math.abs((item.val as number) - roundedMath) < 1e-6,
      );
      if (exactMatch) {
        return { correctIndex: exactMatch.idx, options: opts };
      }
      // If the LLM didn't even include the right number in options, inject it at safeClaimed!
      opts[safeClaimed] = String(roundedMath);
      return { correctIndex: safeClaimed, options: opts };
    }
  }

  // 2. EXPLICIT `correctAnswerText` EXACT / NORMALIZED MATCH
  if (params.correctAnswerText && params.correctAnswerText.trim()) {
    const targetRaw = params.correctAnswerText.trim();
    const targetNorm = normalizeArabicForMatch(targetRaw);

    // Strips leading choice letters if LLM wrote "ب) 9" or "أ - الجذور"
    const strippedTargetNorm = targetNorm.replace(/^[ابجدabcd1234]\s*[-.):]\s*/, '').trim();

    const exactIdx = opts.findIndex((o) => {
      const oNorm = normalizeArabicForMatch(o);
      return oNorm === targetNorm || oNorm === strippedTargetNorm;
    });
    if (exactIdx !== -1) {
      return { correctIndex: exactIdx, options: opts };
    }

    // Substring match if unambiguous (exactly 1 option matches)
    const partialMatches = opts
      .map((o, idx) => ({ idx, oNorm: normalizeArabicForMatch(o) }))
      .filter(
        ({ oNorm }) =>
          oNorm.length >= 2 &&
          strippedTargetNorm.length >= 2 &&
          (oNorm.includes(strippedTargetNorm) || strippedTargetNorm.includes(oNorm)),
      );
    if (partialMatches.length === 1) {
      return { correctIndex: partialMatches[0].idx, options: opts };
    }
  }

  // 3. EXPLANATION CROSS-VERIFICATION (Catches the exact bug in screenshot:
  //    options=["8","9","10","7"], claimedIndex=0 ("8"), explanation="5 + 4 يساوي 9 دائماً!")
  if (params.explanation && params.explanation.trim()) {
    const expClean = convertEasternDigits(params.explanation);
    const expNorm = normalizeArabicForMatch(params.explanation);

    // 3a. Check explicit conclusion patterns in explanation like "يساوي 9" / "الإجابة الصحيحة هي X" / "هو X"
    const equalsMatch = expClean.match(/(?:يساوي|تساوي|الناتج هو|الناتج|الإجابة هي|الجواب هو|=)\s*(-?\d+(?:\.\d+)?)/);
    if (equalsMatch) {
      const concludedNum = Number(equalsMatch[1]);
      const matchingOptIdx = opts.findIndex((o) => {
        const v = parseOptionPrimaryNumber(o);
        return v !== null && Math.abs(v - concludedNum) < 1e-6;
      });
      if (matchingOptIdx !== -1) {
        return { correctIndex: matchingOptIdx, options: opts };
      }
    }

    // 3b. For text options: check if explanation mentions ONLY ONE of the options!
    // (Skip single-digit numbers in general prose unless matched by equalsMatch above, because "4 + 5 = 9" mentions 4, 5, and 9)
    const allPureNumbers = opts.every((o) => parseOptionPrimaryNumber(o) !== null);
    if (!allPureNumbers) {
      const mentionedIndices: number[] = [];
      opts.forEach((opt, idx) => {
        const oNorm = normalizeArabicForMatch(opt);
        if (!oNorm || oNorm.length < 2) return;
        // Check word-boundary presence in explanation
        const paddedExp = ` ${expNorm} `;
        if (paddedExp.includes(` ${oNorm} `)) {
          mentionedIndices.push(idx);
        }
      });

      // If explanation mentions exactly ONE option and it differs from claimedIndex (and isn't negated right before it)
      if (mentionedIndices.length === 1 && mentionedIndices[0] !== safeClaimed) {
        const candidateNorm = normalizeArabicForMatch(opts[mentionedIndices[0]]);
        const negated =
          expNorm.includes(`ليس ${candidateNorm}`) ||
          expNorm.includes(`ليست ${candidateNorm}`) ||
          expNorm.includes(`وليس ${candidateNorm}`);
        if (!negated) {
          return { correctIndex: mentionedIndices[0], options: opts };
        }
      }
    }
  }

  return { correctIndex: safeClaimed, options: opts };
}

/**
 * Audits and self-heals a single Question so its answer key is logically & mathematically consistent.
 */
export function auditAndFixQuestion(q: Question, rawCorrectAnswer?: string): Question {
  // 1. Clean praise-only prefix from explanation so when a child answers WRONG,
  //    we don't awkwardly say "رائع جداً! ..." right under "لا بأس، لنتعلمها معاً"
  //    (We also format feedback cleanly in QuizEngine, and keep explanations factual & clear).
  const explanation = String(q.explanation || '').trim();

  if ((q.type === 'mcq' || q.type === 'story') && Array.isArray(q.options) && q.options.length >= 2) {
    // Deduplicate identical options if LLM accidentally repeated an option
    const uniqueOpts: string[] = [];
    for (const opt of q.options) {
      const trimmed = String(opt).trim();
      if (trimmed && !uniqueOpts.includes(trimmed)) {
        uniqueOpts.push(trimmed);
      }
    }
    if (uniqueOpts.length >= 2) {
      const prevClaimedText = q.options[q.correctIndex ?? 0];
      const remappedClaimed = Math.max(0, uniqueOpts.indexOf(prevClaimedText));

      const verified = resolveVerifiedCorrectIndex({
        prompt: q.prompt,
        storyContext: q.storyContext,
        options: uniqueOpts,
        claimedIndex: remappedClaimed,
        correctAnswerText: rawCorrectAnswer,
        explanation,
      });

      return {
        ...q,
        options: verified.options,
        correctIndex: verified.correctIndex,
      };
    }
  }

  if (q.type === 'fill_blank') {
    let correctWord = String(rawCorrectAnswer || q.correctWord || '').trim();
    let wordBank = Array.isArray(q.wordBank) ? q.wordBank.map((w) => String(w).trim()).filter(Boolean) : [];
    const sentence = String(q.sentenceWithBlank || q.prompt || '');

    // Check deterministic math in fill_blank (e.g., "5 + 4 = ___")
    const mathVal = solveExplicitMathInText(sentence.replace('___', '')) ?? solveExplicitMathInText(q.prompt);
    if (mathVal !== null && Number.isFinite(mathVal) && parseOptionPrimaryNumber(correctWord) !== null) {
      const exactStr = String(Math.round(mathVal * 10000) / 10000);
      const existingMatch = wordBank.find((w) => parseOptionPrimaryNumber(w) === mathVal);
      correctWord = existingMatch || exactStr;
    } else if (wordBank.length > 0) {
      // Ensure correctWord matches the exact spelling/diacritics of its entry in wordBank!
      const exactInBank = wordBank.find((w) => w === correctWord);
      if (!exactInBank) {
        const normTarget = normalizeArabicForMatch(correctWord);
        const normMatch = wordBank.find((w) => normalizeArabicForMatch(w) === normTarget);
        if (normMatch) {
          correctWord = normMatch;
        }
      }
    }

    // Deduplicate wordBank and guarantee correctWord is included
    const dedupBank: string[] = [];
    for (const w of wordBank) {
      if (!dedupBank.some((existing) => normalizeArabicForMatch(existing) === normalizeArabicForMatch(w))) {
        dedupBank.push(w);
      }
    }
    if (correctWord && !dedupBank.some((w) => normalizeArabicForMatch(w) === normalizeArabicForMatch(correctWord))) {
      dedupBank.unshift(correctWord);
    } else if (correctWord) {
      const bankMatch = dedupBank.find((w) => normalizeArabicForMatch(w) === normalizeArabicForMatch(correctWord));
      if (bankMatch) correctWord = bankMatch;
    }

    wordBank = dedupBank.slice(0, 4);
    if (wordBank.length > 0 && !wordBank.includes(correctWord)) {
      wordBank[0] = correctWord;
    }

    return {
      ...q,
      correctWord,
      wordBank,
    };
  }

  if (q.type === 'true_false_fix') {
    let isTrue = Boolean(q.isTrue);
    const expNorm = normalizeArabicForMatch(explanation);
    const corrNorm = normalizeArabicForMatch(q.correctedStatement || '');

    // Check arithmetic equation inside true/false prompt! e.g. "5 + 4 = 9" or "5 + 4 = 8"
    const cleanPrompt = convertEasternDigits(q.prompt);
    const eqParts = cleanPrompt.split('=');
    if (eqParts.length === 2) {
      const lhsVal = solveExplicitMathInText(eqParts[0]);
      const rhsVal = parseOptionPrimaryNumber(eqParts[1]);
      if (lhsVal !== null && rhsVal !== null) {
        isTrue = Math.abs(lhsVal - rhsVal) < 1e-6;
      }
    } else {
      // Detect blatant contradiction where LLM sets isTrue: true while explanation explicitly begins with "خطأ" or "العبارة خاطئة"
      if (
        isTrue &&
        (expNorm.startsWith('خطا') ||
          expNorm.startsWith('عبارة خاطية') ||
          expNorm.startsWith('العبارة خاطية') ||
          expNorm.startsWith('غير صحيح'))
      ) {
        isTrue = false;
      } else if (
        !isTrue &&
        (expNorm.startsWith('صحيح') ||
          expNorm.startsWith('نعم ') ||
          expNorm.startsWith('العبارة صحيحة')) &&
        corrNorm === normalizeArabicForMatch(q.prompt)
      ) {
        isTrue = true;
      }
    }

    return {
      ...q,
      isTrue,
    };
  }

  if (q.type === 'matching' && Array.isArray(q.pairs)) {
    // Ensure no duplicate left or right labels that would make 1-to-1 matching impossible!
    const seenLeft = new Set<string>();
    const seenRight = new Set<string>();
    const cleanPairs = q.pairs.filter((p) => {
      const lNorm = normalizeArabicForMatch(p.left);
      const rNorm = normalizeArabicForMatch(p.right);
      if (!lNorm || !rNorm || seenLeft.has(lNorm) || seenRight.has(rNorm)) {
        return false;
      }
      seenLeft.add(lNorm);
      seenRight.add(rNorm);
      return true;
    });
    if (cleanPairs.length >= 2) {
      return { ...q, pairs: cleanPairs };
    }
  }

  return q;
}

export function auditAndFixSlide(slide: InteractiveSlide, rawCheckAnswer?: string): InteractiveSlide {
  if (!Array.isArray(slide.checkOptions) || slide.checkOptions.length < 2) {
    return slide;
  }
  const verified = resolveVerifiedCorrectIndex({
    prompt: slide.checkQuestion,
    options: slide.checkOptions,
    claimedIndex: slide.checkCorrectIndex,
    correctAnswerText: rawCheckAnswer,
    explanation: `${slide.storyExplanation} ${slide.memoryTrick}`,
  });
  return {
    ...slide,
    checkOptions: verified.options,
    checkCorrectIndex: verified.correctIndex,
  };
}

/**
 * Retroactively audits and repairs an entire Lesson (used both at generation time
 * AND when loading existing lessons from localStorage / server sync!).
 */
export function auditAndFixLesson(lesson: Lesson): Lesson {
  return {
    ...lesson,
    interactiveSlides: lesson.interactiveSlides?.map((sl) => auditAndFixSlide(sl)),
    stages: lesson.stages.map((st) => ({
      ...st,
      questions: st.questions.map((q) => auditAndFixQuestion(q)),
    })),
  };
}

/**
 * Strips leading celebratory praise words (e.g., "رائع جداً!", "أحسنت!", "ممتاز!")
 * when displaying an explanation after an INCORRECT attempt, so the child never sees
 * contradictory feedback like "لا بأس... رائع جداً!"
 */
export function formatExplanationForAttempt(explanation: string, isCorrect: boolean): string {
  const raw = String(explanation || '').trim();
  if (isCorrect || !raw) return raw;

  return raw
    .replace(
      /^(?:رائع(?:\s+جداً|\s+جدا)?|رائعة(?:\s+جداً|\s+جدا)?|أحسنتِ?|احسنتِ?|ممتازة?|ممتاز|بطل(?:ة)?(?:\s+\S+)?|إجابة\s+(?:ذكية|صحيحة|رائعة|دقيقة)|بارك\s+الله\s+فيكِ?|صحيح(?:\s+تماماً)?|مذهل|عمل\s+رائع|تصويب\s+رائع|إتقان\s+100%)\s*[!！.،,:—–-]*\s*/i,
      '',
    )
    .trim() || raw;
}
