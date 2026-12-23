import {
  Award,
  BookOpen,
  Boxes,
  Brain,
  ClipboardList,
  Coffee,
  FileText,
  GraduationCap,
  HeartPulse,
  Layers,
  Lightbulb,
  ListChecks,
  Microscope,
  Palette,
  Rocket,
  RotateCcwClock,
  Sparkles,
  Stethoscope,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  Users,
  Video,
} from "lucide-react";

/** The lucide icons an admin can pick for website content (ICONS in backend/src/lib/siteSections.js). */
export const SITE_ICONS = {
  ListChecks,
  RotateCcwClock,
  Timer,
  Trophy,
  Boxes,
  Palette,
  Brain,
  TrendingUp,
  ClipboardList,
  GraduationCap,
  Stethoscope,
  Coffee,
  BookOpen,
  Sparkles,
  Target,
  Video,
  FileText,
  Layers,
  HeartPulse,
  Microscope,
  Lightbulb,
  Rocket,
  Award,
  Users,
};

/** Renders a website-content icon by name; unknown names fall back to Sparkles. */
export function SiteIcon({ name, ...props }) {
  const Icon = SITE_ICONS[name] ?? Sparkles;
  return <Icon {...props} />;
}
