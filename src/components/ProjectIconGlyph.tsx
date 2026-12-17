import {
  Box,
  Code2,
  Cpu,
  ExternalLink,
  FolderCode,
  Globe,
  Layers,
  Play,
  Terminal,
  Zap,
} from 'lucide-react';
import { LaunchType, ProjectIcon } from '../types/project';

export function ProjectIconGlyph({
  icon,
  className = 'w-5 h-5',
}: {
  icon: ProjectIcon;
  className?: string;
}) {
  switch (icon) {
    case 'terminal':
      return <Terminal className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'cpu':
      return <Cpu className={className} aria-hidden="true" />;
    case 'code':
      return <Code2 className={className} aria-hidden="true" />;
    case 'layers':
      return <Layers className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'folder':
      return <FolderCode className={className} aria-hidden="true" />;
    case 'box':
    default:
      return <Box className={className} aria-hidden="true" />;
  }
}

export function LaunchTypeGlyph({
  launchType,
  className = 'w-4 h-4',
}: {
  launchType: LaunchType;
  className?: string;
}) {
  switch (launchType) {
    case 'terminal':
      return <Terminal className={className} aria-hidden="true" />;
    case 'link':
      return <ExternalLink className={className} aria-hidden="true" />;
    case 'exe':
      return <Play className={className} aria-hidden="true" />;
  }
}

export function getLaunchTypeLabel(launchType: LaunchType): string {
  switch (launchType) {
    case 'terminal':
      return 'Terminal';
    case 'link':
      return 'Open Link';
    case 'exe':
      return 'Chạy EXE';
  }
}
