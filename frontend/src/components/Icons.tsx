"use client";

import type { IconProps } from "@phosphor-icons/react";
import {
  ArrowCounterClockwise,
  ArrowRight,
  ArrowsDownUp,
  ArrowsLeftRight,
  ChatCircleText,
  Check,
  CircleNotch,
  Code,
  Copy,
  Cpu,
  Database,
  DownloadSimple,
  FilePdf,
  FolderSimple,
  GitFork,
  Globe,
  HardDrives,
  LinkSimple,
  Monitor,
  PaperPlaneTilt,
  Plus,
  Queue,
  ShieldCheck,
  SlidersHorizontal,
  Sparkle,
  Stack,
  Trash,
  UploadSimple,
  Warning,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import type { ComponentType as ReactComponentType } from "react";

import { ComponentType } from "@/types/architecture";

export const CATEGORY_ICONS: Record<
  ComponentType,
  ReactComponentType<IconProps>
> = {
  frontend: Monitor,
  backend: HardDrives,
  database: Database,
  cache: Stack,
  message_queue: Queue,
  external_service: Globe,
  authentication_service: ShieldCheck,
  api_gateway: GitFork,
  storage: FolderSimple,
  worker: Cpu,
};

export {
  ArrowCounterClockwise,
  ArrowRight,
  ArrowsDownUp,
  ArrowsLeftRight,
  ChatCircleText,
  Check,
  CircleNotch,
  Code,
  Copy,
  DownloadSimple,
  FilePdf,
  LinkSimple,
  PaperPlaneTilt,
  Plus,
  SlidersHorizontal,
  Sparkle,
  Trash,
  UploadSimple,
  Warning,
  WarningCircle,
  X,
};
