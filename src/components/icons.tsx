import {
  ArrowsClockwise,
  Bicycle,
  BookOpen,
  Brain,
  Broom,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Check,
  Coffee,
  Cube,
  DeviceMobile,
  FlowerLotus,
  GearSix,
  Headphones,
  Heart,
  Image as ImageIcon,
  Lightbulb,
  List,
  Moon,
  MusicNotes,
  PaintBrush,
  Palette,
  PaperPlaneTilt,
  PencilLine,
  PersonSimpleRun,
  PersonSimpleWalk,
  Plant,
  Plus,
  PuzzlePiece,
  Sparkle,
  Sun,
  Translate,
  Trash,
  type IconProps,
} from 'phosphor-react-native';
import type { ComponentType } from 'react';

const ICONS = {
  ArrowsClockwise,
  Bicycle,
  BookOpen,
  Brain,
  Broom,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Check,
  Coffee,
  Cube,
  DeviceMobile,
  FlowerLotus,
  GearSix,
  Headphones,
  Heart,
  Image: ImageIcon,
  Lightbulb,
  List,
  Moon,
  MusicNotes,
  PaintBrush,
  Palette,
  PaperPlaneTilt,
  PencilLine,
  PersonSimpleRun,
  PersonSimpleWalk,
  Plant,
  Plus,
  PuzzlePiece,
  Sparkle,
  Sun,
  Translate,
  Trash,
} as const;

export type ActivityIconName = keyof typeof ICONS;

export const ACTIVITY_ICON_NAMES = Object.keys(ICONS) as ActivityIconName[];

export function ActivityIcon({
  name,
  color,
  size = 22,
  weight = 'regular',
}: {
  name: string | null;
  color: string;
  size?: number;
  weight?: IconProps['weight'];
}) {
  const Icon = (name && name in ICONS ? ICONS[name as ActivityIconName] : Sparkle) as ComponentType<IconProps>;
  return <Icon color={color} size={size} weight={weight} />;
}
