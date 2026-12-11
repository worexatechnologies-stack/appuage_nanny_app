import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CalendarCheck,
  Camera,
  CheckCircle,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CircleX,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileText,
  House,
  IndianRupee,
  Info,
  Lock,
  LockOpen,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Pencil,
  Phone,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserRound,
  Wallet,
  X,
} from 'lucide-react-native';

export const GLOBAL_ICON_MAP = {
  House,
  UserRound,
  Bell,
  Settings,
  FileText,
  Camera,
  Upload,
  ShieldCheck,
  Clock,
  CircleCheck,
  CircleX,
  CalendarCheck,
  ClipboardList,
  Wallet,
  IndianRupee,
  MapPin,
  Phone,
  Mail,
  Search,
  SlidersHorizontal,
  Pencil,
  Trash2,
  Download,
  Eye,
  Lock,
  LockOpen,
  Info,
  AlertTriangle,
  CircleAlert,
  CheckCircle,
  CircleHelp,
  LogOut,
  Menu,
  ArrowLeft,
  X,
} as const;

export type GlobalIconName = keyof typeof GLOBAL_ICON_MAP;

interface GlobalIconProps {
  name: GlobalIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  disabled?: boolean;
}

export const GlobalIcon: React.FC<GlobalIconProps> = ({
  name,
  size = 20,
  color = '#B52E46',
  strokeWidth = 1.9,
  disabled = false,
}) => {
  const IconComponent = GLOBAL_ICON_MAP[name];
  return (
    <IconComponent
      size={size}
      color={disabled ? '#C4BEC0' : color}
      strokeWidth={strokeWidth}
    />
  );
};
