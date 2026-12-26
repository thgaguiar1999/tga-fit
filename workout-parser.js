"use strict";
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TGAWorkoutParser = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  const LETTERS = ["A", "B", "C", "D", "E", "F"];
  const TECHNIQUE_RE = /(drop\s*set|drop|bi-?set|tri-?set|quadri-?set|rest\s*pause|pico de contra[cç][aã]o|progress[aã]o de carga|strip\s*set|falha|cluster|myo-?reps?|isometria|cad[eê]ncia|parciais|supers[eé]rie|pr[eé]-exaust[aã]o)/i;
  const IGNORE_RE = /^(exerc[ií]cio|exercicios|s[eé]ries?|repeti[cç][oõ]es?|reps?|descanso|intervalo|t[eé]cnica|carga|observa[cç][oõ]es?|p[aá]gina|conte[uú]do licenciado|aluno|professor|personal|data|validade|objetivo|nome|treino de|ficha de treino|programa de treino)\b/i;
  const EXERCISE_HINT_RE = /(supino|remada|puxada|pulley|agachamento|leg press|hack|cadeira|mesa flexora|flexor|extensor|rosca|tr[ií]ceps|b[ií]ceps|eleva[cç][aã]o|desenvolvimento|crucifixo|voador|peck deck|panturrilha|abdominal|prancha|terra|stiff|afundo|avan[cç]o|b[uú]lgaro|gl[uú]teo|abdutor|adutor|serrote|barra fixa|paralelas|mergulho|encolhimento|face pull|hip thrust|ponte|step|hack|smith|cross|voador|pulldown|pullover|kickback|franc[eê]s|testa|martelo|scott|concentrada|unilateral|inclinado|declinado|reto|curvada|baixa|alta|frontal|lateral|posterior)/i;

  function clean(value) {
    return String(value || "")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/^[\s•·▪◦\-–—|]+|[\s|]+$/g, "")
      .trim();
  }
  function normalized(value) {
    return clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  function slug(value) {
    return normalized(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
  }
  function titleCaseFocus(value) {
    const v = clean(value).replace(/^(treino|workout|dia)\s+/i, "");
    return v ? v.charAt(0).toUpperCase() + v.slice(1) : "";
  }
  function workoutHeading(line) {
    const text = clean(line).replace(/^#{1,6}\s*/, "");
    let m = text.match(/^(?:treino|workout|dia)\s*([A-F])(?:\s*(?:[-–—:|.)]\s*)?(.*))?$/i);
    if (m) return { letter: m[1].toUpperCase(), focus: titleCaseFocus(m[2] || "") };
    m = text.match(/^([A-F])\s*[-–—:|.)]\s*(.{2,70})$/);
    if (m && !/\d+\s*x\s*\d+/i.test(text) && !EXERCISE_HINT_RE.test(m[2])) {
      return { letter: m[1].toUpperCase(), focus: titleCaseFocus(m[2]) };
    }
    return null;
  }
  function extractSets(text) {
    let m = text.match(/\b(\d{1,2})\s*(?:s[eé]ries?|sets?)\s*(?:de|x|por)?\s*(\d{1,3}(?:\s*(?:[-–—/]|\ba\b)\s*\d{1,3})?)\s*(?:reps?|repeti[cç][oõ]es?)?/i);
    if (m) return { value: `${m[1]}x${m[2].replace(/\s+/g, "").replace(/a/i,"-")}`, match: m[0] };
    m = text.match(/\b(\d{1,2})\s*x\s*(\d{1,3}(?:\s*[-–—/]\s*\d{1,3})?|RM|m[aá]x(?:imo)?|falha)\b/i);
    if (m) return { value: `${m[1]}x${m[2].replace(/\s+/g, "")}`, match: m[0] };
    m = text.match(/\b(\d{1,2})\s+(\d{1,3}\s*[-–—]\s*\d{1,3})\b/) || text.match(/\s(\d{1,2})\s+(\d{1,3})\s+(?:\d{2,3}\s*s|\d+(?:[.,]\d+)?\s*min)\s*$/i);
    if (m) return { value: `${m[1]}x${m[2].replace(/\s+/g, "")}`, match: m[0] };
    m = text.match(/\b(\d{1,3}(?:\s*[-–—]\s*\d{1,3})?)\s*(?:reps?|repeti[cç][oõ]es)\b/i);
    if (m) return { value: m[1].replace(/\s+/g, "") + " reps", match: m[0] };
    return null;
  }
  function extractRest(text) {
    let m = text.match(/(?:descanso|intervalo|rest)\s*(?:de|:)?\s*(\d+(?:[.,]\d+)?\s*(?:s|seg(?:undos)?|min(?:utos)?)(?:\s*[-–—]\s*\d+(?:[.,]\d+)?\s*(?:s|seg|min)?)?)/i);
    if (m) return { value: clean(m[1]), match: m[0] };
    m = text.match(/(?:^|[|;,\s])(\d{2,3}\s*s|\d+(?:[.,]\d+)?\s*min)\s*(?=$|[|;,])/i);
    if (m) return { value: clean(m[1]), match: m[1] };
    return null;
  }
  function extractTechnique(text) {
    const parts = text.split(/\s*(?:\||;|—|–)\s*/).map(clean).filter(Boolean);
    const found = parts.find(p => TECHNIQUE_RE.test(p) && p.length <= 90);
    if (found) return clean(found.replace(/^(t[eé]cnica|m[eé]todo)\s*:\s*/i, ""));
    const m = text.match(TECHNIQUE_RE);
    return m ? clean(m[0]) : "";
  }
  function isDetailOnly(line) {
    const text = clean(line);
    return !!extractSets(text) && text.replace(extractSets(text).match, "").replace(/[\d\sx×\-–—/.,:;|()]/g, "").length < 8;
  }
  function parseExerciseLine(rawLine) {
    let line = clean(rawLine)
      .replace(/^#{1,6}\s*/, "")
      .replace(/^\d{1,2}\s*[.)-]\s*/, "")
      .replace(/^[-*•]\s*/, "");
    if (!line || IGNORE_RE.test(line) || workoutHeading(line)) return null;

    const sets = extractSets(line);
    const rest = extractRest(line);
    const technique = extractTechnique(line);
    const fields = line.split(/\s*(?:\||\t|;)\s*/).map(clean).filter(Boolean);
    let name = fields[0] || line;

    if (fields.length === 1) {
      name = line
        .replace(sets ? sets.match : "", " ")
        .replace(rest ? rest.match : "", " ")
        .replace(/\b(descanso|intervalo|s[eé]ries?|reps?|repeti[cç][oõ]es?)\b\s*:?/gi, " ")
        .split(/\s+[-–—:]\s+/)[0];
    }
    name = clean(name)
      .replace(/^(exerc[ií]cio|nome)\s*:\s*/i, "")
      .replace(/\s+\d{1,2}\s*x\s*.*$/i, "")
      .replace(/[\s\-–—:;,]+$/g, "");

    if (!name || name.length < 3 || name.length > 110) return null;
    if (/^(segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)$/i.test(name)) return null;
    const hasStructure = fields.length > 1 || !!sets || !!rest || !!technique;
    if (!hasStructure && !EXERCISE_HINT_RE.test(name)) return null;
    if (!hasStructure && name.split(/\s+/).length > 9) return null;

    return {
      name,
      key: slug(name),
      sets_reps: sets ? sets.value : "",
      technique,
      rest: rest ? rest.value : "",
      plan_load: "",
      video_url: "",
      video_author: ""
    };
  }
  function meaningfulTextStats(text) {
    const raw = String(text || "");
    const withoutWatermark = raw.replace(/conte[uú]do licenciado para[^\n]*/gi, " ");
    const letters = (withoutWatermark.match(/[A-Za-zÀ-ÿ]/g) || []).length;
    const words = (withoutWatermark.match(/[A-Za-zÀ-ÿ]{2,}/g) || []).length;
    return { chars: raw.length, letters, words, meaningful: letters >= 60 && words >= 10 };
  }
  function parseWorkoutText(text) {
    const lines = String(text || "")
      .replace(/\r/g, "\n")
      .replace(/[×✕]/g, "x")
      .split("\n")
      .flatMap(line => line.split(/\s{3,}/))
      .map(clean)
      .filter(Boolean);
    const byLetter = new Map();
    let current = null;
    let pendingName = "";

    function ensure(letter, focus) {
      if (!byLetter.has(letter)) byLetter.set(letter, { letter, day: "", focus: focus || "", exercises: [] });
      const workout = byLetter.get(letter);
      if (focus && !workout.focus) workout.focus = focus;
      return workout;
    }
    function addExercise(exercise) {
      if (!exercise) return;
      if (!current) current = ensure("A", "");
      const exists = current.exercises.some(e => normalized(e.name) === normalized(exercise.name));
      if (!exists && current.exercises.length < 40) current.exercises.push(exercise);
    }

    for (const line of lines) {
      const heading = workoutHeading(line);
      if (heading) {
        current = ensure(heading.letter, heading.focus);
        pendingName = "";
        continue;
      }
      if (IGNORE_RE.test(line)) continue;
      if (pendingName && isDetailOnly(line)) {
        addExercise(parseExerciseLine(`${pendingName} | ${line}`));
        pendingName = "";
        continue;
      }
      const exercise = parseExerciseLine(line);
      if (exercise) {
        if (!exercise.sets_reps && !exercise.rest && !exercise.technique && EXERCISE_HINT_RE.test(exercise.name)) {
          pendingName = exercise.name;
        } else {
          addExercise(exercise);
          pendingName = "";
        }
      }
    }
    if (pendingName) addExercise(parseExerciseLine(pendingName));

    const workouts = LETTERS
      .filter(letter => byLetter.has(letter) && byLetter.get(letter).exercises.length)
      .map(letter => {
        const workout = byLetter.get(letter);
        workout.exercises = workout.exercises.map((exercise, index) => ({ ...exercise, workout: letter, position: index + 1 }));
        return workout;
      });
    const exerciseCount = workouts.reduce((sum, workout) => sum + workout.exercises.length, 0);
    const stats = meaningfulTextStats(text);
    const warnings = [];
    if (!stats.meaningful) warnings.push("Pouco texto legível foi encontrado; o arquivo pode ser imagem/foto sem OCR.");
    if (!exerciseCount) warnings.push("Nenhum exercício foi reconhecido com segurança.");
    return { workouts, exerciseCount, stats, warnings };
  }

  const AI_PROMPT = `Organize meu treino para importar no TGA Fit.

Responda SOMENTE neste formato, sem tabela e sem explicação:

Treino A - foco do treino
Nome do exercício | séries x repetições | descanso | técnica
Nome do exercício | séries x repetições | descanso | técnica

Treino B - foco do treino
Nome do exercício | séries x repetições | descanso | técnica

Regras:
- Use Treino A, Treino B, Treino C etc., até no máximo Treino F.
- Um exercício por linha.
- Se não souber descanso ou técnica, deixe o campo vazio, mas mantenha as barras.
- Não invente exercício, série ou repetição que não esteja no meu treino.
- Não coloque carga, numeração, emoji nem comentários.

Meu treino é:
[cole ou descreva seu treino aqui]`;

  return { parseWorkoutText, parseExerciseLine, meaningfulTextStats, slug, AI_PROMPT };
});
