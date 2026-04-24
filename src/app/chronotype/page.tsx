"use client";

import { useState, useEffect, useCallback } from "react";
import {
  calculateChronotype,
  CHRONOTYPE_QUESTIONS,
  type ChronotypeQuestionnaireAnswers,
  type ChronotypeProfile,
} from "@/lib/chronotype-model";
import { getProfile, getDefaultProfile, saveProfile } from "@/lib/store";

function formatHour(h: number): string {
  const norm = ((h % 24) + 24) % 24;
  const hours = Math.floor(norm);
  const mins = Math.round((norm - hours) * 60);
  return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
}

export default function ChronotypePage() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<ChronotypeQuestionnaireAnswers>>({
    workdaySleepTime: 23,
    workdayWakeTime: 7,
    freedaySleepTime: 0,
    freedayWakeTime: 9,
    alarmUse: true,
    naturalPreference: "neither",
    alertnessAfterWaking: 3,
    eveningEnergy: 3,
    idealFreeScheduleWake: 8,
  });
  const [result, setResult] = useState<ChronotypeProfile | null>(null);
  const [existingResult, setExistingResult] = useState<ChronotypeProfile | null>(null);

  useEffect(() => {
    getProfile().then((p) => {
      if (p?.questionnaireAnswers) {
        const profile = calculateChronotype(p.questionnaireAnswers);
        setExistingResult(profile);
        setAnswers(p.questionnaireAnswers);
      }
    });
  }, []);

  const handleComplete = useCallback(async () => {
    const fullAnswers = answers as ChronotypeQuestionnaireAnswers;
    const profile = calculateChronotype(fullAnswers);
    setResult(profile);

    const existing = (await getProfile()) ?? getDefaultProfile();
    await saveProfile({
      ...existing,
      chronotype: profile.msfsc - 4,
      questionnaireAnswers: fullAnswers,
      updatedAt: Date.now(),
    });
  }, [answers]);

  const currentQuestion = CHRONOTYPE_QUESTIONS[step];
  const displayResult = result ?? existingResult;

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Chronotype Discovery</h1>
        <p className="text-sm text-muted">
          Determine your biological chronotype using the Munich Chronotype
          Questionnaire (MCTQ) methodology by Roenneberg et al. (2003).
        </p>
      </header>

      {displayResult && step === 0 && !result && (
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted uppercase tracking-wider">Your Chronotype</p>
              <p className="text-3xl font-bold text-accent mt-1">{displayResult.label}</p>
            </div>
            <button
              onClick={() => { setExistingResult(null); setResult(null); setStep(0); }}
              className="text-xs text-muted hover:text-foreground border border-border rounded-lg px-3 py-1.5"
            >
              Retake Assessment
            </button>
          </div>
          <p className="text-sm text-foreground/80">{displayResult.description}</p>
          <ChronotypeResultCards profile={displayResult} />
        </div>
      )}

      {(!displayResult || (step > 0 || result)) && !result && (
        <div className="max-w-xl mx-auto">
          <div className="glass-card p-8 animate-fade-in-up">
            {/* Progress */}
            <div className="flex items-center gap-2 mb-6">
              {CHRONOTYPE_QUESTIONS.map((_, i) => (
                <div
                  key={i}
                  className={`flex-1 h-1 rounded-full transition-colors ${
                    i <= step ? "bg-accent" : "bg-border"
                  }`}
                />
              ))}
            </div>

            <p className="text-xs text-muted mb-2">
              Question {step + 1} of {CHRONOTYPE_QUESTIONS.length}
            </p>
            <h3 className="text-lg font-semibold mb-6">{currentQuestion.question}</h3>

            <div className="space-y-4">
              {currentQuestion.type === "time" && (
                <input
                  type="time"
                  value={formatHour(
                    (answers[currentQuestion.id as keyof ChronotypeQuestionnaireAnswers] as number) ?? 0
                  )}
                  onChange={(e) => {
                    const [h, m] = e.target.value.split(":").map(Number);
                    setAnswers((prev) => ({
                      ...prev,
                      [currentQuestion.id]: h + m / 60,
                    }));
                  }}
                  className="w-full bg-surface-2 border border-border rounded-xl px-4 py-3 text-lg text-foreground"
                />
              )}

              {currentQuestion.type === "boolean" && (
                <div className="flex gap-3">
                  {[true, false].map((val) => (
                    <button
                      key={String(val)}
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: val }))
                      }
                      className={`flex-1 py-3 rounded-xl border text-sm font-medium transition-colors ${
                        answers[currentQuestion.id as keyof ChronotypeQuestionnaireAnswers] === val
                          ? "bg-accent/15 border-accent/30 text-accent"
                          : "border-border text-muted hover:text-foreground"
                      }`}
                    >
                      {val ? "Yes" : "No"}
                    </button>
                  ))}
                </div>
              )}

              {currentQuestion.type === "select" && (
                <div className="space-y-2">
                  {(currentQuestion as typeof currentQuestion & { options: { value: string; label: string }[] }).options?.map(
                    (opt: { value: string; label: string }) => (
                      <button
                        key={opt.value}
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [currentQuestion.id]: opt.value,
                          }))
                        }
                        className={`w-full text-left py-3 px-4 rounded-xl border text-sm transition-colors ${
                          answers[currentQuestion.id as keyof ChronotypeQuestionnaireAnswers] ===
                          opt.value
                            ? "bg-accent/15 border-accent/30 text-accent"
                            : "border-border text-muted hover:text-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  )}
                </div>
              )}

              {currentQuestion.type === "scale" && (
                <div>
                  <input
                    type="range"
                    min={(currentQuestion as typeof currentQuestion & { min: number }).min}
                    max={(currentQuestion as typeof currentQuestion & { max: number }).max}
                    value={
                      (answers[currentQuestion.id as keyof ChronotypeQuestionnaireAnswers] as number) ?? 3
                    }
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: parseInt(e.target.value),
                      }))
                    }
                    className="w-full accent-accent"
                  />
                  <div className="flex justify-between text-[10px] text-muted mt-1">
                    {(currentQuestion as typeof currentQuestion & { labels: string[] }).labels?.map(
                      (label: string, i: number) => (
                        <span key={i}>{label}</span>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-8">
              {step > 0 && (
                <button
                  onClick={() => setStep((s) => s - 1)}
                  className="flex-1 border border-border text-muted hover:text-foreground py-2.5 rounded-xl transition-colors"
                >
                  Back
                </button>
              )}
              {step < CHRONOTYPE_QUESTIONS.length - 1 ? (
                <button
                  onClick={() => setStep((s) => s + 1)}
                  className="flex-1 bg-accent hover:bg-accent-dim text-white font-semibold py-2.5 rounded-xl transition-colors"
                >
                  Next
                </button>
              ) : (
                <button
                  onClick={handleComplete}
                  className="flex-1 bg-accent hover:bg-accent-dim text-white font-semibold py-2.5 rounded-xl transition-colors"
                >
                  Calculate Chronotype
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {result && (
        <div className="animate-fade-in-up space-y-4">
          <div className="glass-card p-6 text-center">
            <p className="text-xs text-muted uppercase tracking-wider mb-2">
              Your Chronotype
            </p>
            <p className="text-4xl font-bold text-accent">{result.label}</p>
            <p className="text-sm text-foreground/80 mt-3 max-w-lg mx-auto">
              {result.description}
            </p>
          </div>
          <ChronotypeResultCards profile={result} />
        </div>
      )}
    </div>
  );
}

function ChronotypeResultCards({ profile }: { profile: ChronotypeProfile }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="glass-card p-4">
        <p className="text-xs text-muted uppercase tracking-wider">Optimal Wake Window</p>
        <p className="text-lg font-bold mt-1">
          {formatHour(profile.optimalWakeTime[0])} — {formatHour(profile.optimalWakeTime[1])}
        </p>
      </div>
      <div className="glass-card p-4">
        <p className="text-xs text-muted uppercase tracking-wider">Optimal Sleep Window</p>
        <p className="text-lg font-bold mt-1">
          {formatHour(profile.optimalSleepTime[0])} — {formatHour(profile.optimalSleepTime[1])}
        </p>
      </div>
      <div className="glass-card p-4">
        <p className="text-xs text-muted uppercase tracking-wider">Peak Cognitive Window</p>
        <p className="text-lg font-bold text-success mt-1">
          {formatHour(profile.peakCognitiveWindow[0])} — {formatHour(profile.peakCognitiveWindow[1])}
        </p>
      </div>
      <div className="glass-card p-4">
        <p className="text-xs text-muted uppercase tracking-wider">Est. Melatonin Onset (DLMO)</p>
        <p className="text-lg font-bold text-[#8b5cf6] mt-1">
          {formatHour(profile.estimatedDLMO)}
        </p>
      </div>
      <div className="glass-card p-4">
        <p className="text-xs text-muted uppercase tracking-wider">Core Body Temp Min</p>
        <p className="text-lg font-bold text-info mt-1">
          {formatHour(profile.estimatedCBTmin)}
        </p>
      </div>
      <div className="glass-card p-4">
        <p className="text-xs text-muted uppercase tracking-wider">Social Jet Lag</p>
        <p className={`text-lg font-bold mt-1 ${
          profile.socialJetLag > 2 ? "text-danger" :
          profile.socialJetLag > 1 ? "text-warning" :
          "text-success"
        }`}>
          {profile.socialJetLag.toFixed(1)}h
        </p>
        <p className="text-[10px] text-muted mt-0.5">
          {profile.socialJetLag > 2 ? "Significant misalignment" :
           profile.socialJetLag > 1 ? "Moderate misalignment" :
           "Well aligned"}
        </p>
      </div>
      <div className="col-span-2 glass-card p-4">
        <p className="text-xs text-muted uppercase tracking-wider mb-2">MSF (Corrected)</p>
        <p className="text-sm text-foreground/80">
          Your midpoint of sleep on free days (corrected for sleep debt) is{" "}
          <span className="font-bold text-accent">{formatHour(profile.msfsc)}</span>.
          This is the primary marker used in the MCTQ to determine chronotype.
          The MSF_sc of {profile.msfsc.toFixed(1)} places you in the{" "}
          <span className="font-bold">{profile.label}</span> category.
        </p>
      </div>
    </div>
  );
}
