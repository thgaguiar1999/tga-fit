"use strict";
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TGAWorkoutParser = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  const LETTERS = ["A", "B", "C", "D", "E", "F"];
  const TECHNIQUE_RE = /(drop\s*set|drop|bi-?set|tri-?set|quadri-?set|rest\s*pause|pico de contra[cç][aã]o|progress[aã]o de carga|strip\s*set|falha|cluster|myo-?reps?|isometria|cad[eê]ncia|parciais|supers[eé]rie|pr[eé]-exaust[aã]o|m[aá]ximo de repeti[cç][oõ]es)/i;
  const IGNORE_RE = /^(exerc[ií]cio|exercicios|s[eé]ries?|repeti[cç][oõ]es?|reps?|descanso|intervalo|t[eé]cnica|carga|observa[cç][oõ]es?|p[aá]gina|conte[uú]do licenciado|aluno|professor|personal|data|validade|objetivo|nome|treino de|ficha de treino|programa de treino)\b/i;
  const EXERCISE_HINT_RE = /(supino|remada|puxada|pulley|agachamento|leg press|hack|cadeira|mesa flexora|flexor|extensor|rosca|tr[ií]ceps|b[ií]ceps|eleva[cç][aã]o|desenvolvimento|crucifixo|voador|peck deck|panturrilha|abdominal|prancha|terra|stiff|afundo|avan[cç]o|b[uú]lgaro|gl[uú]teo|abdutor|adutor|serrote|barra fixa|paralelas|mergulho|encolhimento|face pull|hip thrust|ponte|step|hack|smith|cross|voador|pulldown|pullover|kickback|franc[eê]s|testa|martelo|scott|concentrada|unilateral|inclinado|declinado|reto|curvada|baixa|alta|frontal|lateral|posterior)|\b(bench press|incline press|decline press|chest press|chest fly|cable fly|cable crossover|pec deck|lat pulldown|seated row|bent[- ]over row|barbell row|dumbbell row|cable row|t-bar row|deadlift|squat|leg extension|leg curl|calf raise|biceps? curl|hammer curl|preacher curl|concentration curl|triceps? extension|triceps? pushdown|skull crusher|shoulder press|overhead press|military press|lateral raise|front raise|rear delt|shrug|pull[- ]?up|chin[- ]?up|dips?|lunge|glute bridge|abductor|adductor|crunch|plank|leg raise|russian twist|good morning|hyperextension|back extension|step[- ]up)\b/i;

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
  // Cabeçalho fora de A-F (ex.: "Treino Z"): a seção é ignorada com aviso,
  // nunca cai silenciosamente no treino atual nem no A.
  function unsupportedHeading(line) {
    const text = clean(line).replace(/^#{1,6}\s*/, "");
    let m = text.match(/^(?:treino|workout|dia)\s*([G-Z])(?:\s*(?:[-–—:|.)]\s*)?.*)?$/i);
    if (m) return m[1].toUpperCase();
    m = text.match(/^([G-Z])\s*[-–—:|.)]\s*(.{2,70})$/);
    if (m && !/\d+\s*x\s*\d+/i.test(text) && !EXERCISE_HINT_RE.test(m[2])) return m[1].toUpperCase();
    return null;
  }
  function extractSets(text) {
    let inv = text.match(/\b(\d{1,3}\s*[-–—/]\s*\d{1,3})\s*x\s*(\d{1,2})\b/i);
    if (inv && Number(inv[2]) <= 20) return { value: `${inv[2]}x${inv[1].replace(/\s+/g, "").replace("/", "-")}`, match: inv[0] };
    let m = text.match(/\b(\d{1,2})\s*(?:s[eé]ries?|sets?)\s*(?:de|x|por)?\s*(\d{1,3}(?:\s*(?:[-–—/]|\ba\b)\s*\d{1,3})?)\s*(?:reps?|repeti[cç][oõ]es?)?/i);
    if (m) return { value: `${m[1]}x${m[2].replace(/\s+/g, "").replace(/a/i,"-")}`, match: m[0] };
    // Progressão completa: 4x15-20, 10-15, 8-12, 6-10 + 2 drops
    m = text.match(/\b(\d{1,2})\s*x\s*(\d{1,3}(?:\s*[-–—/]\s*\d{1,3})?(?:\s*,\s*(?:\d{1,2}\s*x\s*)?\d{1,3}(?:\s*[-–—/]\s*\d{1,3})?)+)(\s*\+\s*\d*\s*(?:drops?(?:\s*sets?)?|rest\s*pause))?/i);
    if (m) return { value: `${m[1]}x${m[2].replace(/\s+/g, "").replace(/,/g, ", ")}${m[3] ? " " + clean(m[3]) : ""}`, match: m[0] };
    m = text.match(/\b(\d{1,2})\s*x\s*(\d{1,3}(?:\s*[-–—/]\s*\d{1,3})?|RM|m[aá]x(?:imo)?|falha)(\s*\+\s*\d*\s*drops?(?:\s*sets?)?)?\b/i);
    if (m) return { value: `${m[1]}x${m[2].replace(/\s+/g, "").replace("/", "-")}${m[3] ? " " + clean(m[3]) : ""}`, match: m[0] };
    m = text.match(/\b(\d{1,2})\s+(\d{1,3}\s*[-–—]\s*\d{1,3})\b/) || text.match(/\s(\d{1,2})\s+(\d{1,3})\s+(?:\d{2,3}\s*s|\d+(?:[.,]\d+)?\s*min)\s*$/i);
    if (m) return { value: `${m[1]}x${m[2].replace(/\s+/g, "")}`, match: m[0] };
    m = text.match(/\b(\d{1,3}(?:\s*[-–—]\s*\d{1,3})?)\s*(?:reps?|repeti[cç][oõ]es)\b/i);
    if (m) return { value: m[1].replace(/\s+/g, "") + " reps", match: m[0] };
    return null;
  }
  function extractRest(text) {
    // Descanso composto: "30 segundos nas 2 primeiras séries, 90 segundos nas seguintes"
    let m = text.match(/(\d+\s*(?:s|seg(?:undos)?|min(?:utos)?)\s+nas?\s+[^|,;]+,\s*\d+\s*(?:s|seg(?:undos)?|min(?:utos)?)\s+nas?\s+[^|,;]+)/i);
    if (m) return { value: clean(m[1]), match: m[0] };
    m = text.match(/(?:descanso|intervalo|rest)\s*(?:de|:)?\s*(\d+(?:[.,]\d+)?\s*(?:s|seg(?:undos)?|min(?:utos)?)(?:\s*[-–—]\s*\d+(?:[.,]\d+)?\s*(?:s|seg|min)?)?)/i);
    if (m) return { value: clean(m[1]), match: m[0] };
    m = text.match(/(?:^|[|;,\s])(\d+(?:[.,]\d+)?\s*[-–—]\s*\d+(?:[.,]\d+)?\s*(?:s|seg(?:undos)?|min(?:utos)?)|\d{2,3}\s*(?:s|seg(?:undos)?)|\d+(?:[.,]\d+)?\s*min(?:utos)?)\s*(?=$|[|;,])/i);
    if (m) return { value: clean(m[1]), match: m[1] };
    return null;
  }
  function extractTechnique(text) {
    const parts = text.split(/\s*(?:\||;|—|–)\s*/).map(clean).filter(Boolean);
    const found = parts.find(p => TECHNIQUE_RE.test(p) && p.length <= 90 && !/^\d+\s*x\s*\d/i.test(p) && !/^\d+\s*(?:s|seg|min)\b/i.test(p));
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
      .replace(/[\s\-–—:;,/]+$/g, "");

    if (!name || name.length < 3 || name.length > 110) return null;
    if (/[<>]/.test(name)) return null; // nome de exercício não tem HTML/XSS
    if (!/[A-Za-zÀ-ÿ]{3,}/.test(name)) return null; // nome só de número não é exercício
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
  // --- Segmentação de texto colado sem quebras de linha ---
  const STARTER_RE = /\b(supino|remada|puxada|pulley|agachamento|leg\s*press|leg\s*45|hack|cadeira|mesa\s+flexora|flexor|extensora|rosca|eleva[cç][aã]o|desenvolvimento|crucifixo|voador|peck\s*deck|panturrilha|abdominal|prancha|meio\s+terra|terra|stiff|afundo|b[uú]lgaro|abdutor|adutor|serrote|barra\s+fixa|paralelas|mergulho|encolhimento|face\s+pull|hip\s+thrust|ponte|step|smith|cross|pulldown|pullover|kickback|tr[ií]ceps\s+(?:corda|testa|franc[eê]s|pulley|banco|barra|halteres|unilateral|coice)|b[ií]ceps\s+(?:direta|alternada|concentrada|scott|martelo)|gl[uú]teo\s+(?:m[aá]ximo|m[eé]dio|na|no|com)|lombar|bench\s+press|lat\s+pulldown|seated\s+row|deadlift|squat|leg\s+extension|leg\s+curl|calf\s+raise|biceps?\s+curl|hammer\s+curl|shoulder\s+press|lateral\s+raise|pull[- ]?up|chin[- ]?up|lunge|crunch|plank)\b/gi;
  function findExerciseStart(text) {
    STARTER_RE.lastIndex = 0;
    let m;
    while ((m = STARTER_RE.exec(text))) {
      if (m.index === 0) continue;
      const suffix = clean(text.slice(m.index));
      const prefix = clean(text.slice(0, m.index));
      if (prefix.length < 3) continue;
      if (suffix.split(/\s+/).length > 10) continue;
      return m.index;
    }
    return -1;
  }
  function isSetsField(field) {
    const f = clean(field);
    if (!/^\d/.test(f)) return false;
    const sets = extractSets(f);
    if (!sets) return false;
    const rest = f.replace(sets.match, "").replace(/[\s,+\d\-–—/x]/gi, "").replace(/drops?|rest\s*pause|sets?/gi, "");
    return rest.length <= 4;
  }
  function isRestField(field) {
    const f = clean(field);
    if (!/^\d/.test(f) || isSetsField(f)) return false;
    return /(?:\d+\s*(?:s|seg(?:undos)?|min(?:utos)?)\b)/i.test(f) && !EXERCISE_HINT_RE.test(f.replace(/s[eé]ries?/gi, ""));
  }
  function expandPipeSequence(line) {
    const fields = line.split("|").map(f => clean(f.replace(/\*\*/g, ""))).filter(Boolean);
    const setsCount = fields.filter(isSetsField).length;
    if (fields.length <= 5 && setsCount <= 1) return [line];
    const out = [];
    let cur = null;
    const flush = () => {
      if (cur && cur.name) out.push([cur.name, cur.sets, cur.rest, cur.technique].filter(Boolean).join(" | "));
      cur = null;
    };
    const start = (name) => { flush(); cur = { name: clean(name), sets: "", rest: "", technique: "" }; };
    for (const field of fields) {
      // Cabeçalho colado no primeiro exercício: "Treino A - Peito... Supino..."
      const head = field.match(/^(treino|workout|dia)\s*([A-Z])\b\s*[-–—:|.)]?\s*(.*)$/i);
      if (head) {
        flush();
        const restText = head[3] || "";
        const idx = findExerciseStart(restText);
        if (idx > 0) {
          out.push(`Treino ${head[2].toUpperCase()} - ${clean(restText.slice(0, idx))}`);
          start(restText.slice(idx));
        } else {
          out.push(`Treino ${head[2].toUpperCase()}${restText ? " - " + restText : ""}`);
        }
        continue;
      }
      // Cabeçalho colado no fim do campo anterior (tudo numa linha): "Bi-set Treino B - ..."
      const headInline = field.match(/^(.*?)\s+\b(treino|workout|dia)\s*([A-Z])\b\s*[-–—:|.)]?\s*(.*)$/i);
      if (headInline && headInline[1].length >= 2 && !isSetsField(field)) {
        if (cur && TECHNIQUE_RE.test(headInline[1])) cur.technique = clean(headInline[1]);
        flush();
        const restText = headInline[4] || "";
        const idx = findExerciseStart(restText);
        if (idx > 0) {
          out.push(`Treino ${headInline[3].toUpperCase()} - ${clean(restText.slice(0, idx))}`);
          start(restText.slice(idx));
        } else {
          out.push(`Treino ${headInline[3].toUpperCase()}${restText ? " - " + restText : ""}`);
        }
        continue;
      }
      if (isSetsField(field)) {
        if (!cur) continue;
        cur.sets = clean(field);
        continue;
      }
      if (isRestField(field)) {
        if (cur) cur.rest = clean(field);
        continue;
      }
      // Técnica colada no próximo exercício: "Pico de contração... Elevação lateral..."
      if (TECHNIQUE_RE.test(field) || /^m[aá]ximo de repeti/i.test(field)) {
        const idx = findExerciseStart(field);
        if (idx > 0 && cur) {
          cur.technique = clean(field.slice(0, idx));
          start(field.slice(idx));
          continue;
        }
        if (cur && field.length <= 90) { cur.technique = clean(field); continue; }
      }
      // Nome de exercício (ou texto livre): novo exercício
      start(field);
    }
    flush();
    return out.length ? out : [line];
  }
  // Erros de digitação e espaços não inseridos: descola e corrige o óbvio, sem inventar
  function fixTyposAndGlue(text) {
    let t = String(text || "");
    t = t.replace(/\b(treino|workout|dia)([A-Z])\b/gi, "$1 $2");
    t = t.replace(/\b(supino|remada|cadeira|eleva[cç][aã]o|elevacao|agachamento|flexor|rosca|abdominal|tr[ií]ceps|b[ií]ceps|panturrilha|desenvolvimento|crucifixo)(inclinado|inclinada|reto|reta|declinado|curvada|baixa|extensora|flexora|lateral|frontal|livre|deitado|deitada|direta|supra|infra|sentado|sentada|corda|testa|martelo|scott)\b/gi, "$1 $2");
    const typos = [
      [/\bsuppino\b/gi, "supino"], [/\bagachameto\b/gi, "agachamento"], [/\bremadda\b/gi, "remada"],
      [/\bcadera\b/gi, "cadeira"], [/\babdomnal\b/gi, "abdominal"], [/\bvoadorr+\b/gi, "voador"],
      [/\belevacao\b/gi, "elevação"], [/\btriceps\b/gi, "tríceps"], [/\bbiceps\b/gi, "bíceps"],
      [/\bextenssora\b/gi, "extensora"], [/\bpanturilha\b/gi, "panturrilha"], [/\bhaltere\b/gi, "halteres"]
    ];
    for (const [re, fix] of typos) {
      t = t.replace(re, (m) => m[0] === m[0].toUpperCase() ? fix.charAt(0).toUpperCase() + fix.slice(1) : fix);
    }
    return t;
  }
  function expandInline(text) {
    // Quebra de linha no meio da palavra/exercício: junta fragmentos
    const joined = fixTyposAndGlue(text).replace(/\r/g, "\n")
      .replace(/(\d)\s*-\s*\n\s*(\d)/g, "$1-$2")
      .replace(/\b(supino|remada|agachamento|cadeira|elevação|rosca|abdominal|flexor|panturrilha|desenvolvimento|crucifixo)\s*\n\s*(inclinado|reto|declinado|curvada|baixa|extensora|lateral|frontal|livre|deitado|direta|supra|infra|sentado)/gi, "$1 $2");
    const rawLines = joined.split("\n");
    const out = [];
    for (let line of rawLines) {
      line = line.replace(/^\s*\|/, "").replace(/\|\s*$/, "");
      if (/^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes("-")) continue; // separador markdown
      if ((line.match(/\|/g) || []).length >= 2) out.push(...expandPipeSequence(line));
      else if ((line.match(/;/g) || []).length >= 2 && (line.match(/\d+\s*x\s*\d+/gi) || []).length >= 2) {
        out.push(...line.split(";").map(clean).filter(Boolean));
      } else out.push(line);
    }
    return out.join("\n");
  }
  function meaningfulTextStats(text) {
    const raw = String(text || "");
    const withoutWatermark = raw.replace(/conte[uú]do licenciado para[^\n]*/gi, " ");
    const letters = (withoutWatermark.match(/[A-Za-zÀ-ÿ]/g) || []).length;
    const words = (withoutWatermark.match(/[A-Za-zÀ-ÿ]{2,}/g) || []).length;
    // PDF curto válido (2 exercícios) tem ~30 letras; scan vazio/só cabeçalho
    // fica abaixo disso. Exercício reconhecido também conta no gate do app.
    return { chars: raw.length, letters, words, meaningful: letters >= 30 && words >= 5 };
  }
  function parseWorkoutText(text) {
    const lines = expandInline(text)
      .replace(/\r/g, "\n")
      .replace(/[×✕]/g, "x")
      .split("\n")
      .flatMap(line => line.split(/\s{3,}/))
      .map(clean)
      .filter(Boolean);
    const byLetter = new Map();
    const ignoredLetters = new Set();
    let current = null;
    let pendingName = "";
    let suppressed = false; // dentro de seção fora de A-F (ex.: Treino Z)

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

    // Nome conhecido sem séries vira exercício mesmo assim: o pendente é
    // gravado antes do próximo nome/cabeçalho, nunca sobrescrito (lista só
    // de nomes, um por linha, perdia todos menos o último).
    function flushPending() {
      if (pendingName && !suppressed) addExercise(parseExerciseLine(pendingName));
      pendingName = "";
    }

    for (const line of lines) {
      const heading = workoutHeading(line);
      if (heading) {
        flushPending();
        suppressed = false;
        current = ensure(heading.letter, heading.focus);
        continue;
      }
      const unsupported = unsupportedHeading(line);
      if (unsupported) {
        flushPending();
        suppressed = true;
        current = null;
        ignoredLetters.add(unsupported);
        continue;
      }
      if (suppressed) continue;
      if (IGNORE_RE.test(line)) continue;
      if (pendingName && isDetailOnly(line)) {
        addExercise(parseExerciseLine(`${pendingName} | ${line}`));
        pendingName = "";
        continue;
      }
      // Descanso/técnica soltos na linha seguinte pertencem ao pendente.
      if (pendingName && !EXERCISE_HINT_RE.test(line) && line.split(/\s+/).length <= 6 &&
          (extractRest(line) || TECHNIQUE_RE.test(line))) {
        addExercise(parseExerciseLine(`${pendingName} | ${line}`));
        pendingName = "";
        continue;
      }
      const exercise = parseExerciseLine(line);
      if (exercise) {
        flushPending();
        if (!exercise.sets_reps && !exercise.rest && !exercise.technique && EXERCISE_HINT_RE.test(exercise.name)) {
          pendingName = exercise.name;
        } else {
          addExercise(exercise);
        }
      } else {
        flushPending();
      }
    }
    flushPending();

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
    for (const letter of ignoredLetters)
      warnings.push(`Treino ${letter} ignorado: use letras de A a F.`);
    if (!stats.meaningful && !exerciseCount) warnings.push("Pouco texto legível foi encontrado; o arquivo pode ser imagem/foto sem OCR.");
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
