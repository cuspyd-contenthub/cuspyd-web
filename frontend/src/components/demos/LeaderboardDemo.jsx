import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const SAMPLE_LEADERBOARD = [
  {
    rank: 1,
    name: "Student A",
    score: 100,
  },
  {
    rank: 2,
    name: "Student B",
    score: 67,
  },
  {
    rank: 3,
    name: "Student C",
    score: 33,
  },
  {
    rank: 4,
    name: "Student D",
    score: 0,
  },
];

// Sample leaderboard; once the quiz has been answered the visitor's score is
// inserted and the table re-ranked.
export function LeaderboardDemo({ progress }) {
  const yourScore =
    progress && progress.answered > 0
      ? Math.round((progress.correct / 3) * 100)
      : null;
  const rows = SAMPLE_LEADERBOARD.map((row) => ({
    ...row,
  }));
  let yourRank = null;

  if (yourScore !== null) {
    rows.push({
      rank: rows.length + 1,
      name: "You",
      score: yourScore,
    });
    rows.sort((a, b) => b.score - a.score);
    yourRank = rows.findIndex((row) => row.name === "You") + 1;
    rows.forEach((row, index) => {
      row.rank = index + 1;
    });
  }

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className="rounded-2xl border border-slate-200 bg-slate-50 p-5"
          data-testid="leaderboard-your-score"
        >
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Your score
          </p>
          <p className="mt-1 font-mono text-3xl font-bold tracking-tight text-ink">
            {progress && progress.answered > 0 ? `${progress.correct}/3` : "–"}
          </p>
        </div>
        <div
          className="rounded-2xl border border-blue-200 bg-blue-50 p-5"
          data-testid="leaderboard-your-rank"
        >
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">
            Your rank
          </p>
          <p className="mt-1 font-mono text-3xl font-bold tracking-tight text-brand">
            {yourRank ? `#${yourRank}` : "–"}
          </p>
        </div>
      </div>
      <div className="mt-5">
        <Table data-testid="leaderboard-table">
          <TableHeader>
            <TableRow>
              <TableHead className="font-mono text-[11px] uppercase tracking-widest">
                Rank
              </TableHead>
              <TableHead className="font-mono text-[11px] uppercase tracking-widest">
                Student
              </TableHead>
              <TableHead className="text-right font-mono text-[11px] uppercase tracking-widest">
                Score
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                className={cn(row.name === "You" && "bg-blue-100 font-bold")}
                data-testid={`leaderboard-row-${row.name.toLowerCase().replace(/\s+/g, "-")}`}
                key={row.name}
              >
                <TableCell className="font-mono text-sm">#{row.rank}</TableCell>
                <TableCell className="text-sm">{row.name}</TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {row.score}%
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="mt-4 text-xs italic text-muted-foreground">
        Sample leaderboard. Names and scores are placeholders — finish the quiz
        above and your score joins the ranking.
      </p>
    </div>
  );
}
