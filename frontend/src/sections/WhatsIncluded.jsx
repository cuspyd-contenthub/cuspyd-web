import { useState } from "react";
import { FlashcardDemo } from "@/components/demos/FlashcardDemo";
import { LeaderboardDemo } from "@/components/demos/LeaderboardDemo";
import { McqDemo } from "@/components/demos/McqDemo";
import { NotesFlipDemo } from "@/components/demos/NotesFlipDemo";
import { VideoPlayerDemo } from "@/components/demos/VideoPlayerDemo";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";

export function IncludedStep({
  id,
  number,
  action,
  title,
  desc,
  hint,
  children,
}) {
  return (
    <div
      className="relative grid gap-6 lg:grid-cols-12 lg:gap-10"
      data-testid={`included-step-${id}`}
    >
      <div className="relative lg:col-span-4">
        <div className="lg:sticky lg:top-28">
          <Reveal>
            <div className="flex items-center gap-4">
              <span className="relative z-10 grid size-14 shrink-0 place-items-center rounded-2xl bg-brand font-heading text-xl font-extrabold text-white shadow-lg shadow-blue-600/30">
                {number}
              </span>
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-pop">
                {action}
              </span>
            </div>
            <h3 className="mt-5 font-heading text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              {title}
            </h3>
            <p className="mt-3 max-w-sm text-base leading-relaxed text-slate-600">
              {desc}
            </p>
            <p className="mt-4 text-xs italic text-muted-foreground">{hint}</p>
          </Reveal>
        </div>
      </div>
      <Reveal delay={0.1} className="lg:col-span-8">
        <div className="rounded-[2rem] border border-blue-100 bg-white p-5 shadow-[0_30px_70px_-35px_rgba(25,124,214,0.45)] sm:p-8">
          {children}
        </div>
      </Reveal>
    </div>
  );
}

export function WhatsIncluded() {
  // Running MCQ score, fed from the MCQ demo into the leaderboard demo.
  const [progress, setProgress] = useState(null);
  return (
    <section
      id="whats-included"
      className="relative scroll-mt-20 bg-gradient-to-b from-white via-sky to-white py-20 sm:py-24 lg:py-28"
      data-testid="whats-included-section"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          overline="What's included"
          title="Everything you need,"
          accent="step by step."
          sub="Watch, read, practise, revise, then test yourself. Every step below is live, so try it."
        />
        <div className="mt-16 flex flex-col gap-16 lg:gap-24">
          <IncludedStep
            id="videos"
            number="01"
            action="Watch"
            title="Video lectures"
            desc="Clear, visual 3D lessons from experienced faculty, with chapters and playback speed."
            hint="(press play to try it)"
          >
            <VideoPlayerDemo />
          </IncludedStep>
          <IncludedStep
            id="notes"
            number="02"
            action="Read"
            title="Notes"
            desc="Structured, colour-coded notes with the high-yield points examiners actually ask."
            hint="(flip through the sample notes)"
          >
            <NotesFlipDemo />
          </IncludedStep>
          <IncludedStep
            id="mcqs"
            number="03"
            action="Practice"
            title="Topic-wise MCQs"
            desc="Pick an answer, submit, and read the explanation right away."
            hint="(tap an option, then submit)"
          >
            <McqDemo
              onAnswer={(isCorrect) => {
                setProgress((prev) => ({
                  correct: (prev?.correct ?? 0) + (isCorrect ? 1 : 0),
                  answered: (prev?.answered ?? 0) + 1,
                }));
              }}
              onRestart={() => setProgress(null)}
            />
          </IncludedStep>
          <IncludedStep
            id="flashcards"
            number="04"
            action="Revise"
            title="Flashcards"
            desc="Subject banner, question, then the answer with key points. Tap the card to flip it."
            hint="(tap the card to flip)"
          >
            <FlashcardDemo />
          </IncludedStep>
          <IncludedStep
            id="tests"
            number="05"
            action="Test yourself"
            title="Tests and leaderboard"
            desc="Take a test, then see where you rank. Answer the MCQs above and your score shows up here."
            hint="the same ranking students see after every grand test"
          >
            <LeaderboardDemo progress={progress} />
          </IncludedStep>
        </div>
      </div>
    </section>
  );
}
